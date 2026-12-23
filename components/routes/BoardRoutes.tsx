"use client";

import { useMemo } from "react";
import { useDatabase } from "@/lib/DatabaseProvider";
import { useSettings } from "@/lib/SettingsProvider";
import { patchBoard } from "@/lib/boards";
import type { BoardDocument, SavedItemDocument } from "@/lib/rxdb-schema";
import { displayName } from "@/components/research/format";
import { samePlace } from "@/lib/saved-items/place";
import type { ToDefault } from "@/lib/saved-items/sort";
import {
  boardNodes,
  derivedRoutes,
  markCheapest,
  withFavourite,
} from "@/lib/routes/routes";
import { RoutesView } from "./RoutesView";

/**
 * The board's start: its origin, else the home airport from Settings. The
 * home airport's code is used when it is the same place as the origin.
 */
export function boardStart(
  origin: string | undefined,
  homeAirport: { code: string; label: string } | undefined,
) {
  if (origin?.trim()) {
    const code =
      homeAirport && samePlace(origin, homeAirport.label)
        ? homeAirport.code
        : undefined;
    return { name: origin.trim(), airportCode: code };
  }
  return homeAirport
    ? { name: homeAirport.label, airportCode: homeAirport.code }
    : undefined;
}

/** The board's Routes view. */
export function BoardRoutes({
  board,
  items,
  toDefault,
  currency,
  onSelectItem,
}: {
  board: BoardDocument;
  items: SavedItemDocument[];
  toDefault: ToDefault;
  currency: string;
  onSelectItem: (id: string) => void;
}) {
  const db = useDatabase();
  const { homeAirport } = useSettings();
  const nodes = useMemo(
    () => boardNodes(board.places, boardStart(board.origin, homeAirport)),
    [board.places, board.origin, homeAirport],
  );
  const derived = useMemo(
    () =>
      derivedRoutes(items, nodes, {
        toDefault,
        travellers: board.travellers ?? 1,
      }),
    [items, nodes, toDefault, board.travellers],
  );
  const routes = useMemo(
    () => withFavourite(markCheapest(derived.routes), board.favouriteRouteKey),
    [derived.routes, board.favouriteRouteKey],
  );
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);

  return (
    <RoutesView
      storageKey={`fzt-routes-shown:board:${board.id}`}
      nodes={nodes}
      routes={routes}
      total={derived.total}
      capped={derived.capped}
      unrouted={derived.unrouted.map((id) => ({
        id,
        name: byId.get(id) ? displayName(byId.get(id)!) : "",
      }))}
      currency={currency}
      nameOf={(id) => {
        const item = byId.get(id);
        return item ? displayName(item) : undefined;
      }}
      onSelectStep={onSelectItem}
      onFavourite={(key) => {
        void patchBoard(db, board.id, { favouriteRouteKey: key });
      }}
    />
  );
}
