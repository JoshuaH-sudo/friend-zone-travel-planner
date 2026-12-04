"use client";

import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

/** Check-in/check-out as "YYYY-MM-DD"; each only set when valid. */
export type StayDates = { checkIn?: string; checkOut?: string };

type SearchDatesValue = {
  /** The dates currently chosen in the accommodation search form. */
  dates: StayDates;
  setDates: (dates: StayDates) => void;
};

const SearchDatesContext = createContext<SearchDatesValue>({
  dates: {},
  setDates: () => {},
});

/**
 * Shares the search form's dates with the saved stays panel, so a new
 * saved link starts with the dates being searched for.
 */
export function SearchDatesProvider({ children }: { children: ReactNode }) {
  const [dates, setDates] = useState<StayDates>({});
  const value = useMemo(() => ({ dates, setDates }), [dates]);
  return (
    <SearchDatesContext.Provider value={value}>
      {children}
    </SearchDatesContext.Provider>
  );
}

export const useSearchDates = () => useContext(SearchDatesContext);
