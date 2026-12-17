"use client";

import { useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import posthog from "posthog-js";
import { generateRandomBannerColor } from "@/lib/banner-color";
import { useDatabase } from "@/lib/DatabaseProvider";
import { newBoard } from "@/lib/boards";
import { routes } from "@/lib/routes";

/**
 * Create a board straight away with default values (a temporary name and one
 * traveller) and open it; the details are edited on the board itself.
 */
export function useCreateBoard() {
  const t = useTranslations("boards.form");
  const db = useDatabase();
  const router = useRouter();
  const busy = useRef(false);

  return useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const created = newBoard({
        name: t("defaultName"),
        travellers: 1,
        color: generateRandomBannerColor(),
      });
      await db.boards.insert(created);
      posthog.capture("board_created", { place_count: 0, from_search: false });
      router.push(routes.board(created.id));
    } catch (error) {
      console.error(error);
      toast.error(t("saveError"));
    } finally {
      busy.current = false;
    }
  }, [db, router, t]);
}
