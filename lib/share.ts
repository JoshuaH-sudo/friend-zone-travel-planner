import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from "lz-string";
import { nanoid } from "nanoid";
import { MyDatabase } from "@/lib/rxdb-database";
import {
  AccommodationDocument,
  BoardDocument,
  ExpenseDocument,
  SavedItemDocument,
  StopDocument,
  TransportDocument,
  TripDocument,
} from "@/lib/rxdb-schema";
import { downloadOrShareFile } from "@/lib/file-download";
import { routes } from "@/lib/routes";

type ShareBundle = {
  v: 1;
  /** Trip bundles have none: links made before boards stay trips. */
  kind?: undefined;
  trip: TripDocument;
  stops: StopDocument[];
  accommodations: AccommodationDocument[];
  transports: TransportDocument[];
  expenses: ExpenseDocument[];
  /** Added later; links made before it have none. */
  savedItems?: SavedItemDocument[];
};

async function getShareBundle(db: MyDatabase, tripId: string): Promise<ShareBundle> {
  const trip = await db.trips.findOne(tripId).exec();
  if (!trip) {
    throw new Error("Trip not found.");
  }

  const stops = await db.stops.find({ selector: { tripId } }).exec();
  const stopIds = new Set(stops.map((stop) => stop.id));
  const stopIdList = [...stopIds];
  const [accommodations, transports, expenses, savedItems] = await Promise.all([
    stopIdList.length
      ? db.accommodations
          .find({ selector: { stopId: { $in: stopIdList } } })
          .exec()
      : Promise.resolve([]),
    stopIdList.length
      ? db.transports.find({ selector: { stopId: { $in: stopIdList } } }).exec()
      : Promise.resolve([]),
    db.expenses.find({ selector: { tripId } }).exec(),
    db.savedItems.find({ selector: { tripId } }).exec(),
  ]);

  return {
    v: 1,
    trip: trip.toJSON(),
    stops: stops.map((stop) => stop.toJSON()),
    accommodations: accommodations.map((doc) => doc.toJSON()),
    transports: transports.map((doc) => doc.toJSON()),
    expenses: expenses.map((doc) => doc.toJSON()),
    savedItems: savedItems.map((doc) => doc.toJSON()),
  };
}

export async function exportTripJson(db: MyDatabase, tripId: string) {
  const payload = await getShareBundle(db, tripId);
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  await downloadOrShareFile(blob, `trip-${tripId}.json`);
}

export async function copyShareLink(db: MyDatabase, tripId: string) {
  const payload = await getShareBundle(db, tripId);
  const compressed = compressToEncodedURIComponent(JSON.stringify(payload));
  const link = `${window.location.origin}${routes.app}?import=${compressed}`;
  await navigator.clipboard.writeText(link);
}

export type BoardShareBundle = {
  v: 1;
  kind: "board";
  board: BoardDocument;
  items: SavedItemDocument[];
};

export function decodeShareLink(encoded: string): ShareBundle | BoardShareBundle {
  const decoded = decompressFromEncodedURIComponent(encoded);
  if (!decoded) {
    throw new Error("Invalid share payload.");
  }
  const parsed = JSON.parse(decoded) as ShareBundle | BoardShareBundle;
  if (parsed.v !== 1) {
    throw new Error("Unsupported share payload.");
  }
  return parsed;
}

async function getBoardShareBundle(
  db: MyDatabase,
  boardId: string,
): Promise<BoardShareBundle> {
  const board = await db.boards.findOne(boardId).exec();
  if (!board) {
    throw new Error("Board not found.");
  }
  const items = await db.savedItems.find({ selector: { boardId } }).exec();
  return {
    v: 1,
    kind: "board",
    board: board.toJSON() as BoardDocument,
    items: items.map((doc) => doc.toJSON() as SavedItemDocument),
  };
}

export async function copyBoardShareLink(db: MyDatabase, boardId: string) {
  const payload = await getBoardShareBundle(db, boardId);
  const compressed = compressToEncodedURIComponent(JSON.stringify(payload));
  const link = `${window.location.origin}${routes.app}?import=${compressed}`;
  await navigator.clipboard.writeText(link);
}

/**
 * Import a shared link: a board (as a copy with new ids and no trip link)
 * or, for links without a kind, a trip.
 */
export async function importShared(
  db: MyDatabase,
  encoded: string,
): Promise<{ kind: "board" | "trip"; id: string }> {
  const payload = decodeShareLink(encoded);
  if (payload.kind === "board") {
    return { kind: "board", id: await importBoardBundle(db, payload) };
  }
  return { kind: "trip", id: await importSharedTrip(db, encoded) };
}

async function importBoardBundle(db: MyDatabase, payload: BoardShareBundle) {
  const now = Date.now();
  const boardId = nanoid();
  const source = payload.board;
  // Place ids are local to the board, so they are kept.
  const places = Array.isArray(source.places)
    ? source.places
        .filter((p) => typeof p?.id === "string" && typeof p?.name === "string")
        .slice(0, 12)
        .map((p) => ({ id: p.id, name: p.name }))
    : [];
  const placeIds = new Set(places.map((p) => p.id));
  const { tripId: _tripId, leadingPlaceId, ...board } = source;
  await db.boards.insert({
    ...board,
    name: typeof source.name === "string" && source.name ? source.name : "Board",
    places,
    ...(leadingPlaceId && placeIds.has(leadingPlaceId) ? { leadingPlaceId } : {}),
    id: boardId,
    createdAt: now,
    updatedAt: now,
  });
  for (const item of payload.items ?? []) {
    const { tripId: _t, bookedRef: _b, placeId, ...rest } = item;
    await db.savedItems.insert({
      ...rest,
      // Without its booking record, a booked item is back on the shortlist.
      status: rest.status === "booked" ? "shortlisted" : rest.status,
      ...(placeId && placeIds.has(placeId) ? { placeId } : {}),
      id: nanoid(),
      boardId,
      createdAt: item.createdAt ?? now,
      updatedAt: now,
    });
  }
  return boardId;
}

export async function importSharedTrip(db: MyDatabase, encoded: string) {
  const payload = decodeShareLink(encoded);
  if (payload.kind === "board") {
    throw new Error("Not a trip share payload.");
  }
  const now = Date.now();
  const tripId = nanoid();
  const stopIdMap = new Map<string, string>();

  await db.trips.insert({
    id: tripId,
    name: payload.trip.name || "Imported Trip",
    createdAt: now,
    updatedAt: now,
  });

  for (const stop of payload.stops) {
    const newStopId = nanoid();
    stopIdMap.set(stop.id, newStopId);
    await db.stops.insert({
      id: newStopId,
      name: typeof stop.name === "string" ? stop.name : "Stop",
      tripId,
      createdAt: now,
      updatedAt: now,
    });
  }

  // Old ids to new ones, so booked saved items keep pointing at their record.
  const recordIdMap = new Map<string, string>();

  for (const accommodation of payload.accommodations) {
    const mappedStopId = stopIdMap.get(String(accommodation.stopId));
    if (!mappedStopId) continue;
    const newId = nanoid();
    recordIdMap.set(`accommodations:${accommodation.id}`, newId);
    await db.accommodations.insert({
      ...accommodation,
      id: newId,
      stopId: mappedStopId,
      createdAt: now,
      updatedAt: now,
    });
  }

  for (const transport of payload.transports) {
    const mappedStopId = stopIdMap.get(String(transport.stopId));
    if (!mappedStopId) continue;
    const newId = nanoid();
    recordIdMap.set(`transports:${transport.id}`, newId);
    await db.transports.insert({
      ...transport,
      id: newId,
      stopId: mappedStopId,
      createdAt: now,
      updatedAt: now,
    });
  }

  for (const expense of payload.expenses) {
    await db.expenses.insert({
      ...expense,
      id: nanoid(),
      tripId,
      createdAt: now,
      updatedAt: now,
    });
  }

  for (const item of payload.savedItems ?? []) {
    const { bookedRef, ...rest } = item;
    const mappedRef = bookedRef
      ? recordIdMap.get(`${bookedRef.collection}:${bookedRef.id}`)
      : undefined;
    await db.savedItems.insert({
      ...rest,
      // A booking that didn't come along goes back to the shortlist.
      status:
        rest.status === "booked" && bookedRef && !mappedRef
          ? "shortlisted"
          : rest.status,
      ...(bookedRef && mappedRef
        ? { bookedRef: { collection: bookedRef.collection, id: mappedRef } }
        : {}),
      id: nanoid(),
      tripId,
      createdAt: item.createdAt ?? now,
      updatedAt: now,
    });
  }

  return tripId;
}
