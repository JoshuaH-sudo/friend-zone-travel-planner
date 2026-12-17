"use client";

import { useEffect, useState } from "react";
import type { MyDatabase } from "@/lib/rxdb-database";
import type { SavedItemDocumentType } from "@/lib/rxdb-schema";

/** The trip's saved items, oldest first, kept up to date. */
export function useSavedItems(db: MyDatabase, tripId: string) {
  const [items, setItems] = useState<SavedItemDocumentType[]>([]);

  useEffect(() => {
    const subscription = db.savedItems
      .find({ selector: { tripId } })
      .sort({ createdAt: "asc", id: "asc" })
      .$.subscribe(setItems);
    return () => subscription.unsubscribe();
  }, [db, tripId]);

  return items;
}
