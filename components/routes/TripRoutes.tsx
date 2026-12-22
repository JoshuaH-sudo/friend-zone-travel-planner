"use client";

import { useMemo } from "react";
import { useDatabase } from "@/lib/DatabaseProvider";
import type {
  AccommodationDocumentType,
  SavedItemDocument,
  SavedItemDocumentType,
  StopDocumentType,
  TransportDocumentType,
  TripDocumentType,
} from "@/lib/rxdb-schema";
import { displayName } from "@/components/research/format";
import { useBoards, useConverter } from "@/components/research/hooks";
import { START_NODE_ID, type RouteNode } from "@/lib/routes/parts";
import {
  bookedRoute,
  derivedRoutes,
  markCheapest,
  tripPlaceIdOf,
  withFavourite,
  type BookedJourney,
  type BookedStay,
} from "@/lib/routes/routes";
import { RoutesView } from "./RoutesView";

/** The trip page's Routes tab. */
export function TripRoutes({
  trip,
  stops,
  accommodationsByStop,
  transportsByStop,
  savedItems,
}: {
  trip: TripDocumentType | null;
  stops: StopDocumentType[];
  accommodationsByStop: Record<string, AccommodationDocumentType[]>;
  transportsByStop: Record<string, TransportDocumentType[]>;
  savedItems: SavedItemDocumentType[];
}) {
  const db = useDatabase();
  const boards = useBoards(db);
  const { toDefault, currency } = useConverter();
  const start = trip?.startLocation?.trim();

  const nodes = useMemo<RouteNode[]>(() => {
    const stopNodes = stops.map((stop) => ({ id: stop.id, name: stop.name }));
    return start ? [{ id: START_NODE_ID, name: start }, ...stopNodes] : stopNodes;
  }, [stops, start]);

  const items = useMemo(
    () => savedItems.map((doc) => doc.toJSON() as SavedItemDocument),
    [savedItems],
  );

  // Items saved on a board carry the board's place ids; their names find
  // the trip's stops.
  const placeName = useMemo(() => {
    const names = new Map<string, string>();
    for (const board of boards) {
      for (const place of board.places) names.set(place.id, place.name);
    }
    return (id: string) => names.get(id);
  }, [boards]);

  const derived = useMemo(
    () =>
      derivedRoutes(items, nodes, {
        toDefault,
        placeIdOf: tripPlaceIdOf(nodes, placeName),
      }),
    [items, nodes, toDefault, placeName],
  );

  const booked = useMemo(() => {
    const stays: Record<string, BookedStay[]> = {};
    const journeys: Record<string, BookedJourney[]> = {};
    for (const [stopId, list] of Object.entries(accommodationsByStop)) {
      stays[stopId] = list.map((a) => a.toJSON() as BookedStay);
    }
    for (const [stopId, list] of Object.entries(transportsByStop)) {
      journeys[stopId] = list.map((t) => t.toJSON() as BookedJourney);
    }
    return bookedRoute(nodes, stays, journeys, toDefault);
  }, [nodes, accommodationsByStop, transportsByStop, toDefault]);

  const routes = useMemo(
    () =>
      withFavourite(
        markCheapest([...(booked ? [booked] : []), ...derived.routes]),
        trip?.favouriteRouteKey,
      ),
    [booked, derived.routes, trip?.favouriteRouteKey],
  );
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);

  if (stops.length === 0 && items.length === 0) {
    return null;
  }

  return (
    <RoutesView
      storageKey={`fzt-routes-shown:trip:${trip?.id ?? ""}`}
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
      onFavourite={(key) => {
        void trip?.incrementalModify((data) => {
          const next = { ...data, updatedAt: Date.now() };
          if (key) next.favouriteRouteKey = key;
          else delete next.favouriteRouteKey;
          return next;
        });
      }}
    />
  );
}
