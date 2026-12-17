"use client";

import { useEffect, useMemo, useState } from "react";
import {
  optionForCode,
  resolveAirport,
  type AirportResolution,
} from "@/lib/places/airports";
import { normalise } from "@/lib/places/normalise";
import type { PlaceRef } from "@/lib/places/types";
import type { AirportData } from "@/lib/places/useAirportData";
import { airportCode } from "@/lib/flight-links";

/**
 * Where an airport code came from. Only "auto" codes are replaced when the
 * place changes; "home" and "place" codes are kept while the place is the
 * one they were set for, and "manual" ones until the user clears them.
 */
export type CodeSource = "auto" | "manual" | "home" | "place";

export type CodeState = {
  source: CodeSource;
  /** The place text the code was set for. */
  forPlace: string;
};

const SETTLE_MS = 250;

/** `value`, once it has stopped changing for `ms`. */
function useSettled<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}

/**
 * Fill an airport code from the place typed beside it, and return the
 * matches to suggest. Codes the user typed are never overwritten.
 */
export function useAirportAutofill({
  index,
  place,
  picked,
  code,
  state,
  setCode,
  savedCodeFor,
}: {
  /** The airport data, once loaded (`useAirportData`). */
  index: AirportData | null;
  place: string;
  /** The city picked from the suggestions, with its coordinates. */
  picked?: PlaceRef;
  code: string;
  state: CodeState;
  setCode: (code: string, state: CodeState) => void;
  /** A code the user saved for this place earlier, e.g. on a board. */
  savedCodeFor?: (place: string) => string | undefined;
}): AirportResolution | null {
  const settledPlace = useSettled(place.trim(), SETTLE_MS);

  const result = useMemo<AirportResolution | null>(() => {
    if (!index || !settledPlace) return null;
    // "Lisbon (LIS)" or a bare "LIS" already names the code ("lis" or "Aba"
    // may be a city, so resolveAirport decides).
    const inline = airportCode(settledPlace, "");
    if (inline) {
      const option = optionForCode(index.airports, inline);
      return option ? { pick: option, options: [option] } : { options: [] };
    }
    // Coordinates only describe the text they were picked with.
    const near = picked?.label.trim() === settledPlace ? picked : undefined;
    return resolveAirport(settledPlace, { ...index, place: near });
  }, [index, settledPlace, picked]);

  useEffect(() => {
    if (!index) return;
    // Wait until typing stops, so the code doesn't flicker.
    if (settledPlace !== place.trim()) return;
    const samePlace = normalise(state.forPlace) === normalise(settledPlace);
    // Moving to a place with a saved code brings that code back, even over
    // one typed for the previous place (which is kept with that place).
    if (!samePlace && settledPlace) {
      const saved = savedCodeFor?.(settledPlace);
      if (saved) {
        setCode(saved, { source: "place", forPlace: settledPlace });
        return;
      }
    }
    if (state.source === "manual") return;
    if ((state.source === "home" || state.source === "place") && samePlace) {
      return;
    }
    const inline = airportCode(settledPlace, "");
    const next = inline ?? result?.pick?.code ?? "";
    if (next !== code || state.source !== "auto" || !samePlace) {
      setCode(next, { source: "auto", forPlace: settledPlace });
    }
  }, [index, settledPlace, place, result, code, state, setCode, savedCodeFor]);

  return result;
}
