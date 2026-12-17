/**
 * Reading and writing boards and moving saved items between them.
 */
import { generateId, type MyDatabase } from "@/lib/rxdb-database";
import {
  USER_SETTINGS_ID,
  type BoardDocument,
  type BoardPlace,
  type SavedItemDocument,
  type TripDocument,
} from "@/lib/rxdb-schema";
import { parseStayUrl } from "@/lib/saved-stays/extract-url";
import { platformOf } from "@/lib/saved-stays/platform";
import { kindOf } from "@/lib/saved-items/kind";
import { placeOf } from "@/lib/saved-items/place";

/** Where a new item goes. With a board and no place, the place is matched. */
export type SaveTarget = {
  tripId?: string;
  board?: Pick<BoardDocument, "id" | "places">;
  placeId?: string;
};

/**
 * A new saved item from a link, text with a link in it, or a note. Pure
 * apart from the id and time.
 */
export function savedItemFromText(
  text: string,
  target: SaveTarget = {},
): SavedItemDocument {
  const url = parseStayUrl(text);
  const now = Date.now();
  const item: SavedItemDocument = url
    ? {
        id: generateId(),
        kind: kindOf(url),
        status: "idea",
        url,
        platform: platformOf(url),
        createdAt: now,
        updatedAt: now,
      }
    : {
        id: generateId(),
        kind: "note",
        status: "idea",
        notes: text.trim().slice(0, 2000),
        createdAt: now,
        updatedAt: now,
      };
  if (target.tripId) item.tripId = target.tripId;
  if (target.board) {
    item.boardId = target.board.id;
    const placeId = target.placeId ?? placeOf(item, target.board.places);
    if (placeId) item.placeId = placeId;
  }
  return item;
}

/** Apply changes to a saved item; an undefined value removes the field. */
export async function patchSavedItem(
  db: MyDatabase,
  id: string,
  changes: Partial<SavedItemDocument>,
) {
  const doc = await db.savedItems.findOne(id).exec();
  await doc?.incrementalModify((data) => {
    const next = { ...data, ...changes, updatedAt: Date.now() };
    for (const key of Object.keys(changes) as (keyof SavedItemDocument)[]) {
      if (changes[key] === undefined) delete next[key];
    }
    return next;
  });
}

/**
 * Put an item on a board (or in the Inbox with none). Without a place given,
 * the place is matched from the item's link and name.
 */
export async function moveItemToBoard(
  db: MyDatabase,
  item: SavedItemDocument,
  board: Pick<BoardDocument, "id" | "places"> | undefined,
  placeId?: string,
) {
  const nextPlace = board
    ? (placeId ?? placeOf(item, board.places))
    : undefined;
  await patchSavedItem(db, item.id, {
    boardId: board?.id,
    placeId: nextPlace,
    // A matched place isn't a choice: a flight is also filed by its ends.
    placePinned: board && placeId !== undefined ? true : undefined,
  });
}

export function newBoard(
  fields: Partial<BoardDocument> & Pick<BoardDocument, "name">,
): BoardDocument {
  const now = Date.now();
  return { places: [], ...fields, id: generateId(), createdAt: now, updatedAt: now };
}

export function newPlace(name: string): BoardPlace {
  return { id: generateId(), name: name.trim().slice(0, 100) };
}

/** Apply changes to a board; an undefined value removes the field. */
export async function patchBoard(
  db: MyDatabase,
  id: string,
  changes: Partial<BoardDocument>,
) {
  const doc = await db.boards.findOne(id).exec();
  await doc?.incrementalModify((data) => {
    const next = { ...data, ...changes, updatedAt: Date.now() };
    for (const key of Object.keys(changes) as (keyof BoardDocument)[]) {
      if (changes[key] === undefined) delete next[key];
    }
    return next;
  });
}

/** Delete a board. Its items go to the Inbox; trips are left alone. */
export async function deleteBoard(db: MyDatabase, boardId: string) {
  const items = await db.savedItems.find({ selector: { boardId } }).exec();
  for (const item of items) {
    await patchSavedItem(db, item.id, { boardId: undefined, placeId: undefined });
  }
  await (await db.boards.findOne(boardId).exec())?.remove();
}

/** Remove a place. Its items stay on the board with no place. */
export async function removePlace(
  db: MyDatabase,
  board: BoardDocument,
  placeId: string,
) {
  const items = await db.savedItems
    .find({ selector: { boardId: board.id, placeId } })
    .exec();
  for (const item of items) {
    await patchSavedItem(db, item.id, { placeId: undefined });
  }
  await patchBoard(db, board.id, {
    places: board.places.filter((p) => p.id !== placeId),
    leadingPlaceId:
      board.leadingPlaceId === placeId ? undefined : board.leadingPlaceId,
  });
}

function boardFromTrip(trip: TripDocument): BoardDocument {
  return newBoard({
    name: trip.name.slice(0, 200) || "Trip",
    ...(trip.bannerColor ? { color: trip.bannerColor } : {}),
    ...(trip.startLocation ? { origin: trip.startLocation } : {}),
    tripId: trip.id,
  });
}

/**
 * The board linked to a trip, made from the trip when there is none, so
 * items saved on the trip's Research tab are never left in the Inbox.
 */
export async function boardForTrip(
  db: MyDatabase,
  tripId: string,
): Promise<BoardDocument | undefined> {
  const existing = await db.boards.findOne({ selector: { tripId } }).exec();
  if (existing) return existing.toJSON() as BoardDocument;
  const trip = await db.trips.findOne(tripId).exec();
  if (!trip) return undefined;
  const board = boardFromTrip(trip.toJSON() as TripDocument);
  await db.boards.insert(board);
  return board;
}

/**
 * Once after upgrading: every trip with saved items and no linked board gets
 * a board with the trip's name holding those items. Trip links are kept.
 */
export async function ensureTripBoards(db: MyDatabase) {
  const settings = await db.settings.findOne(USER_SETTINGS_ID).exec();
  if (!settings || settings.boardsBackfilled) return;

  const items = await db.savedItems.find().exec();
  const byTrip = new Map<string, string[]>();
  for (const item of items) {
    if (!item.tripId || item.boardId) continue;
    byTrip.set(item.tripId, [...(byTrip.get(item.tripId) ?? []), item.id]);
  }

  for (const [tripId, ids] of byTrip) {
    const board = await boardForTrip(db, tripId);
    if (!board) continue;
    for (const id of ids) {
      await patchSavedItem(db, id, { boardId: board.id });
    }
  }

  await settings.incrementalPatch({ boardsBackfilled: true });
}
