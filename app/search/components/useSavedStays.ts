"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { nanoid } from "nanoid";
import type { LinkPreview } from "@/lib/link-preview/parse";
import { parseStayUrl } from "@/lib/link-preview/extract-url";

export { parseStayUrl };

const STORAGE_KEY = "fzt-saved-stays";

export type SavedStay = {
  id: string;
  /** The link as pasted; the card's name links here. */
  url: string;
  siteName: string;
  name?: string;
  price?: string;
  address?: string;
  /** Open Graph preview from the page; not editable. */
  image?: string;
  description?: string;
  /** loading: being read; ready: has details; error: none could be read. */
  status: "loading" | "ready" | "error";
};

export type StayDetails = Pick<SavedStay, "name" | "price" | "address">;

const hostOf = (url: string) => new URL(url).hostname.replace(/^www\./, "");

const hasDetails = (d: StayDetails) => Boolean(d.name || d.price || d.address);

function load(): SavedStay[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter(
          (s): s is SavedStay =>
            typeof s?.id === "string" &&
            typeof s?.url === "string" &&
            parseStayUrl(s.url) !== null,
        )
      : [];
  } catch {
    return [];
  }
}

async function fetchPreview(url: string): Promise<LinkPreview | null> {
  try {
    const response = await fetch(
      `/api/link-preview?url=${encodeURIComponent(url)}`,
    );
    return response.ok ? ((await response.json()) as LinkPreview) : null;
  } catch {
    return null;
  }
}

/**
 * Saved accommodation links, kept in localStorage. New links are read once
 * through /api/link-preview; restored cards are not fetched again, except
 * ones still loading when the page was closed.
 */
export function useSavedStays() {
  const [stays, setStays] = useState<SavedStay[]>([]);
  const [loaded, setLoaded] = useState(false);
  const fetching = useRef(new Set<string>());

  const update = useCallback((id: string, patch: Partial<SavedStay>) => {
    setStays((current) =>
      current.map((stay) => (stay.id === id ? { ...stay, ...patch } : stay)),
    );
  }, []);

  const readDetails = useCallback(async (stay: SavedStay) => {
    if (fetching.current.has(stay.id)) return;
    fetching.current.add(stay.id);
    const preview = await fetchPreview(stay.url);
    fetching.current.delete(stay.id);
    const details: StayDetails = {
      name: preview?.name,
      price: preview?.price,
      address: preview?.address,
    };
    // Only fill a card still loading: a manual edit made meanwhile wins.
    setStays((current) =>
      current.map((s) =>
        s.id === stay.id && s.status === "loading"
          ? {
              ...s,
              ...details,
              image: preview?.image,
              description: preview?.description,
              siteName: preview?.siteName ?? s.siteName,
              status: hasDetails(details) ? "ready" : "error",
            }
          : s,
      ),
    );
  }, []);

  // Restore once on mount; finish any reads interrupted by a reload.
  useEffect(() => {
    const restored = load();
    setStays(restored);
    setLoaded(true);
    restored
      .filter((stay) => stay.status === "loading")
      .forEach((stay) => void readDetails(stay));
  }, [readDetails]);

  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stays));
    } catch {
      // Storage full or unavailable: the list still works for this visit.
    }
  }, [stays, loaded]);

  /** Add a link; returns "added", "invalid" or "duplicate". */
  const add = useCallback(
    (text: string): "added" | "invalid" | "duplicate" => {
      const url = parseStayUrl(text);
      if (!url) return "invalid";
      if (stays.some((stay) => stay.url === url)) return "duplicate";
      const stay: SavedStay = {
        id: nanoid(),
        url,
        siteName: hostOf(url),
        status: "loading",
      };
      setStays((current) => [stay, ...current]);
      void readDetails(stay);
      return "added";
    },
    [stays, readDetails],
  );

  const edit = useCallback(
    (id: string, details: StayDetails) => {
      const cleaned: StayDetails = {
        name: details.name?.trim() || undefined,
        price: details.price?.trim() || undefined,
        address: details.address?.trim() || undefined,
      };
      update(id, {
        ...cleaned,
        status: hasDetails(cleaned) ? "ready" : "error",
      });
    },
    [update],
  );

  const remove = useCallback((id: string) => {
    setStays((current) => current.filter((stay) => stay.id !== id));
  }, []);

  return { stays, add, edit, remove };
}
