"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { nanoid } from "nanoid";
import { parseLocalDate } from "@/components/ui/date-picker";
import type { SearchPrefill } from "@/lib/saved-items/prefill";

const STORAGE_KEY = "fzt-search-dates";

/** Most date options the search can hold at once. */
export const MAX_DATE_OPTIONS = 4;

/** Check-in/check-out as "YYYY-MM-DD"; each only set when valid. */
export type StayDates = { checkIn?: string; checkOut?: string };

/** One candidate date range; "" while a date is not chosen. */
export type DateOption = { id: string; checkIn: string; checkOut: string };

/** A date option with a valid range that no earlier option already has. */
export type ValidDateOption = DateOption & { nights: number };

type State = { options: DateOption[]; activeId: string };

type SearchDatesValue = {
  /** Every option, in the order added; never empty. */
  options: DateOption[];
  /** The option the dates field shows and edits. */
  active: DateOption;
  /** The active option's dates, only when valid (for new saved links). */
  dates: StayDates;
  /** Options with valid, distinct dates, in order. */
  validOptions: ValidDateOption[];
  /** Why the active option is left out, if it has full dates but is. */
  activeError?: "checkOutAfterCheckIn" | "duplicate";
  setActive: (id: string) => void;
  updateActive: (dates: { from: string; to: string }) => void;
  /** Add an empty option and make it active (up to MAX_DATE_OPTIONS). */
  addOption: () => void;
  removeOption: (id: string) => void;
  /**
   * Bring in dates from elsewhere (a saved link) without losing options:
   * see `withDates`.
   */
  applyDates: (dates: { checkIn: string; checkOut: string }) => void;
};

const newOption = (): DateOption => ({
  id: nanoid(8),
  checkIn: "",
  checkOut: "",
});

function initialState(): State {
  const option = newOption();
  return { options: [option], activeId: option.id };
}

const DAY_MS = 86_400_000;

/** Nights in a range, or 0 when it is not a valid range. */
export function rangeNights(checkIn: string, checkOut: string): number {
  const start = parseLocalDate(checkIn);
  const end = parseLocalDate(checkOut);
  if (!start || !end) return 0;
  const nights = Math.round(
    (Date.UTC(end.getFullYear(), end.getMonth(), end.getDate()) -
      Date.UTC(start.getFullYear(), start.getMonth(), start.getDate())) /
      DAY_MS,
  );
  return nights > 0 ? nights : 0;
}

const dateText = (value: unknown) =>
  typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : "";

function load(storageKey: string): State {
  try {
    const raw = window.localStorage.getItem(storageKey);
    const parsed = raw ? JSON.parse(raw) : null;
    if (!Array.isArray(parsed?.options)) return initialState();
    const options: DateOption[] = parsed.options
      .filter((o: unknown) => typeof (o as DateOption)?.id === "string")
      .slice(0, MAX_DATE_OPTIONS)
      .map((o: DateOption) => ({
        id: o.id,
        checkIn: dateText(o.checkIn),
        checkOut: dateText(o.checkOut),
      }));
    if (options.length === 0) return initialState();
    const activeId = options.some((o) => o.id === parsed.activeId)
      ? parsed.activeId
      : options[0].id;
    return { options, activeId };
  } catch {
    return initialState();
  }
}

/** Options with valid dates, leaving out any that repeat an earlier one. */
export function validDateOptions(options: DateOption[]): ValidDateOption[] {
  const seen = new Set<string>();
  const valid: ValidDateOption[] = [];
  for (const option of options) {
    const nights = rangeNights(option.checkIn, option.checkOut);
    if (!nights) continue;
    const key = `${option.checkIn}|${option.checkOut}`;
    if (seen.has(key)) continue;
    seen.add(key);
    valid.push({ ...option, nights });
  }
  return valid;
}

/**
 * The options with `dates` brought in: an option that already has them
 * becomes active; else they fill the active option when it has no dates;
 * else they are added as a new active option; and with no room left they
 * replace the active option's dates.
 */
export function withDates(
  state: State,
  dates: { checkIn: string; checkOut: string },
): State {
  const same = state.options.find(
    (o) => o.checkIn === dates.checkIn && o.checkOut === dates.checkOut,
  );
  if (same) return { ...state, activeId: same.id };
  const active = state.options.find((o) => o.id === state.activeId);
  const activeEmpty = !active?.checkIn && !active?.checkOut;
  if (!activeEmpty && state.options.length < MAX_DATE_OPTIONS) {
    const option = { ...newOption(), ...dates };
    return { options: [...state.options, option], activeId: option.id };
  }
  return {
    ...state,
    options: state.options.map((o) =>
      o.id === state.activeId ? { ...o, ...dates } : o,
    ),
  };
}

const fallback = initialState();

const SearchDatesContext = createContext<SearchDatesValue>({
  options: fallback.options,
  active: fallback.options[0],
  dates: {},
  validOptions: [],
  setActive: () => {},
  updateActive: () => {},
  addOption: () => {},
  removeOption: () => {},
  applyDates: () => {},
});

/**
 * The candidate date ranges being searched. The search form edits the
 * active one; provider links and the saved stays panel read them all.
 * Kept in localStorage, under `storageKey` (one per board, so each board
 * keeps its own dates).
 */
export function SearchDatesProvider({
  children,
  storageKey = STORAGE_KEY,
}: {
  children: ReactNode;
  storageKey?: string;
}) {
  const [state, setState] = useState<State>(fallback);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setState(load(storageKey));
    setLoaded(true);
  }, [storageKey]);

  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      // Storage full or unavailable: options still work for this visit.
    }
  }, [state, loaded, storageKey]);

  const setActive = useCallback((id: string) => {
    setState((s) =>
      s.options.some((o) => o.id === id) ? { ...s, activeId: id } : s,
    );
  }, []);

  const updateActive = useCallback(
    ({ from, to }: { from: string; to: string }) => {
      setState((s) => ({
        ...s,
        options: s.options.map((o) =>
          o.id === s.activeId ? { ...o, checkIn: from, checkOut: to } : o,
        ),
      }));
    },
    [],
  );

  const addOption = useCallback(() => {
    setState((s) => {
      if (s.options.length >= MAX_DATE_OPTIONS) return s;
      const option = newOption();
      return { options: [...s.options, option], activeId: option.id };
    });
  }, []);

  const removeOption = useCallback((id: string) => {
    setState((s) => {
      const index = s.options.findIndex((o) => o.id === id);
      if (index === -1 || s.options.length === 1) return s;
      const options = s.options.filter((o) => o.id !== id);
      const activeId =
        s.activeId === id ? options[Math.max(index - 1, 0)].id : s.activeId;
      return { options, activeId };
    });
  }, []);

  const applyDates = useCallback(
    (dates: { checkIn: string; checkOut: string }) =>
      setState((s) => withDates(s, dates)),
    [],
  );

  const value = useMemo<SearchDatesValue>(() => {
    const active =
      state.options.find((o) => o.id === state.activeId) ?? state.options[0];
    const validOptions = validDateOptions(state.options);
    const activeValid = validOptions.some((o) => o.id === active.id);
    const start = parseLocalDate(active.checkIn);
    const end = parseLocalDate(active.checkOut);
    let activeError: SearchDatesValue["activeError"];
    if (start && end && !activeValid) {
      activeError = end > start ? "duplicate" : "checkOutAfterCheckIn";
    }
    return {
      options: state.options,
      active,
      dates: {
        checkIn: start ? active.checkIn : undefined,
        checkOut: end && (!start || end > start) ? active.checkOut : undefined,
      },
      validOptions,
      activeError,
      setActive,
      updateActive,
      addOption,
      removeOption,
      applyDates,
    };
  }, [state, setActive, updateActive, addOption, removeOption, applyDates]);

  return (
    <SearchDatesContext.Provider value={value}>
      <SearchPlacesProvider>{children}</SearchPlacesProvider>
    </SearchDatesContext.Provider>
  );
}

export const useSearchDates = () => useContext(SearchDatesContext);

/**
 * Where the search is for, as the search form last had it, for new saved
 * links. Codes are only set when valid. Not kept between visits: the form
 * restores its own fields.
 */
export type SearchPlaces = {
  /** The flights search's From place, e.g. "Potsdam". */
  origin?: string;
  destination?: string;
  originCode?: string;
  destinationCode?: string;
  /** The flights search is for a return trip. */
  roundTrip: boolean;
};

/** A request to fill the form; `id` changes so a repeat still applies. */
export type PrefillRequest = {
  id: number;
  values: SearchPrefill;
  /** What it was filled from, for the status message. */
  from: string;
};

const SearchPlacesContext = createContext<{
  places: SearchPlaces;
  setPlaces: (places: SearchPlaces) => void;
  /** The last request to fill the form, which the form applies once. */
  prefill: PrefillRequest | null;
  requestPrefill: (values: SearchPrefill, from: string) => void;
}>({
  places: { roundTrip: true },
  setPlaces: () => {},
  prefill: null,
  requestPrefill: () => {},
});

function SearchPlacesProvider({ children }: { children: ReactNode }) {
  const [places, setPlaces] = useState<SearchPlaces>({ roundTrip: true });
  const [prefill, setPrefill] = useState<PrefillRequest | null>(null);
  const requestPrefill = useCallback(
    (values: SearchPrefill, from: string) =>
      setPrefill((last) => ({ id: (last?.id ?? 0) + 1, values, from })),
    [],
  );
  const value = useMemo(
    () => ({ places, setPlaces, prefill, requestPrefill }),
    [places, prefill, requestPrefill],
  );
  return (
    <SearchPlacesContext.Provider value={value}>
      {children}
    </SearchPlacesContext.Provider>
  );
}

export const useSearchPlaces = () => useContext(SearchPlacesContext);
