"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  Inbox,
  LayoutGrid,
  Library,
  PanelLeftClose,
  PanelLeftOpen,
  Plane,
  Plus,
  Search,
  Settings,
  type LucideIcon,
} from "lucide-react";
import { Toaster } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useMediaQuery } from "@/components/hooks/useMediaQuery";
import { BoardForm } from "@/components/boards/BoardForm";
import { useAllItems, useBoards } from "@/components/research/hooks";
import { useDatabase } from "@/lib/DatabaseProvider";

const SIDEBAR_COLLAPSED_KEY = "sidebar-collapsed";

function Logo({ compact = false }: { compact?: boolean }) {
  const t = useTranslations("header");
  return (
    <Link href="/" className="flex items-center gap-2.5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/favicon.png"
        alt={t("logoAlt")}
        className="size-9 shrink-0 antialiased"
      />
      {!compact && (
        <span className="text-foreground font-semibold">
          Friend Zone <em className="font-serif font-medium">travel</em>
        </span>
      )}
    </Link>
  );
}

/** Counts for the navigation: all items, Inbox items and items per board. */
function useCounts() {
  const db = useDatabase();
  const items = useAllItems(db);
  const perBoard = new Map<string, number>();
  let inbox = 0;
  for (const item of items) {
    if (item.boardId) {
      perBoard.set(item.boardId, (perBoard.get(item.boardId) ?? 0) + 1);
    } else {
      inbox++;
    }
  }
  return { all: items.length, inbox, perBoard };
}

const isActive = (pathname: string, href: string) =>
  href === "/" ? pathname === "/" : pathname.startsWith(href);

/**
 * Wide screens: a sidebar with Library, Inbox, Trips, Research, the boards and
 * Settings. Phones: a top bar and a bottom bar with Boards, Inbox, Research and
 * Trips. Only one of the two is rendered.
 */
export function AppLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const t = useTranslations("header");
  const tLayout = useTranslations("layout");
  const db = useDatabase();
  const boards = useBoards(db);
  const counts = useCounts();
  const wide = useMediaQuery("(min-width: 1024px)");
  const [creating, setCreating] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  // Read the saved choice after mount, so the server render and the first
  // client render match.
  useEffect(() => {
    setCollapsed(localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "true");
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(!prev));
      return !prev;
    });
  };

  const footer = (
    <footer className="mt-12 border-t">
      <div className="text-muted-foreground container py-6 text-center text-xs">
        {tLayout("dataPrivacy")}
      </div>
    </footer>
  );

  const inboxCount = counts.inbox > 0 && (
    <span
      className="bg-accent/15 text-accent ml-auto rounded-full px-2 text-xs font-medium tabular-nums"
      data-cy="nav-inbox-count"
    >
      {counts.inbox}
    </span>
  );

  const newBoard = creating && <BoardForm open onOpenChange={setCreating} />;
  // On phones, toasts sit above the bottom bar instead of covering it.
  const toaster = wide ? (
    <Toaster richColors />
  ) : (
    <Toaster
      richColors
      offset={{ bottom: "5.5rem" }}
      mobileOffset={{ bottom: "5.5rem" }}
    />
  );

  if (wide) {
    const navLink = (
      href: string,
      label: string,
      Icon: LucideIcon,
      cy: string,
      extra?: ReactNode,
    ) => (
      <Link
        href={href}
        aria-current={isActive(pathname, href) ? "page" : undefined}
        aria-label={collapsed ? label : undefined}
        title={collapsed ? label : undefined}
        className={cn(
          "relative flex items-center gap-2.5 rounded-xl py-2 text-sm",
          collapsed ? "justify-center px-2" : "px-3",
          isActive(pathname, href)
            ? "bg-primary-muted text-primary font-semibold"
            : "text-foreground/80 hover:bg-secondary",
        )}
        data-cy={cy}
      >
        <Icon className="size-4 shrink-0" aria-hidden />
        {!collapsed && label}
        {!collapsed && extra}
      </Link>
    );

    return (
      <div className="bg-background flex min-h-screen">
        <nav
          aria-label={t("mainNav")}
          className={cn(
            "bg-secondary/60 sticky top-0 flex h-screen shrink-0 flex-col gap-0.5 overflow-x-hidden overflow-y-auto border-r py-5 transition-[width] duration-200",
            collapsed ? "w-[68px] px-2.5" : "w-[250px] px-3.5",
          )}
          data-cy="sidebar"
          data-collapsed={collapsed || undefined}
        >
          <div
            className={cn(
              "flex items-center gap-2 pb-4",
              collapsed ? "flex-col px-0" : "justify-between px-2",
            )}
          >
            <Logo compact={collapsed} />
            <Button
              variant="ghost"
              size="icon"
              className="text-muted-foreground shrink-0"
              onClick={toggleCollapsed}
              aria-label={collapsed ? t("expandSidebar") : t("collapseSidebar")}
              aria-expanded={!collapsed}
              title={collapsed ? t("expandSidebar") : t("collapseSidebar")}
              data-cy="sidebar-toggle"
            >
              {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
            </Button>
          </div>
          {collapsed ? (
            <Button
              size="icon"
              className="mx-auto mb-3.5 size-10 rounded-xl"
              onClick={() => setCreating(true)}
              aria-label={t("newBoard")}
              title={t("newBoard")}
              data-cy="nav-new-board"
            >
              <Plus />
            </Button>
          ) : (
            <Button
              className="mx-1 mb-3.5 h-10 rounded-xl"
              onClick={() => setCreating(true)}
              data-cy="nav-new-board"
            >
              <Plus data-icon="inline-start" />
              {t("newBoard")}
            </Button>
          )}
          {navLink(
            "/",
            t("library"),
            Library,
            "nav-library",
            <span className="text-muted-foreground ml-auto text-xs tabular-nums">
              {counts.all}
            </span>,
          )}
          {navLink("/inbox", t("inbox"), Inbox, "nav-inbox", inboxCount)}
          {navLink("/trips", t("trips"), Plane, "nav-trips")}
          {navLink("/research", t("research"), Search, "nav-research-link")}

          {collapsed ? (
            <hr className="mx-2 my-3" />
          ) : (
            <p className="text-muted-foreground px-3 pt-5 pb-1.5 text-[11px] font-semibold tracking-wider uppercase">
              {t("boards")}
            </p>
          )}
          {boards.length === 0 ? (
            !collapsed && (
              <p className="text-muted-foreground px-3 text-sm">
                {t("noBoards")}
              </p>
            )
          ) : (
            <ul className="flex flex-col gap-0.5" data-cy="nav-boards">
              {boards.map((board) => {
                const href = `/board/${board.id}`;
                return (
                  <li key={board.id}>
                    <Link
                      href={href}
                      aria-current={pathname === href ? "page" : undefined}
                      aria-label={collapsed ? board.name : undefined}
                      title={collapsed ? board.name : undefined}
                      className={cn(
                        "flex items-center gap-2.5 rounded-xl py-2 text-sm",
                        collapsed ? "justify-center px-2 py-3" : "px-3",
                        pathname === href
                          ? "bg-primary-muted text-primary font-semibold"
                          : "text-foreground/80 hover:bg-secondary",
                      )}
                      data-cy="nav-board"
                    >
                      <span
                        className="bg-muted-foreground size-2.5 shrink-0 rounded-[3px]"
                        style={
                          board.color ? { background: board.color } : undefined
                        }
                        aria-hidden
                      />
                      {!collapsed && (
                        <>
                          <span className="min-w-0 break-words">
                            {board.name}
                          </span>
                          <span className="text-muted-foreground ml-auto text-xs tabular-nums">
                            {counts.perBoard.get(board.id) ?? 0}
                          </span>
                        </>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="mt-auto pt-4">
            {navLink("/settings", t("settings"), Settings, "nav-settings")}
          </div>
        </nav>
        <div className="flex min-w-0 flex-1 flex-col">
          <main className="w-full flex-1">{children}</main>
          {footer}
        </div>
        {newBoard}
        {toaster}
      </div>
    );
  }

  const tabs = [
    { href: "/", label: t("boards"), icon: LayoutGrid, cy: "nav-library" },
    { href: "/inbox", label: t("inbox"), icon: Inbox, cy: "nav-inbox" },
    {
      href: "/research",
      label: t("research"),
      icon: Search,
      cy: "nav-research-link",
    },
    { href: "/trips", label: t("trips"), icon: Plane, cy: "nav-trips" },
  ];

  return (
    <div className="bg-background min-h-screen pb-20">
      <header className="bg-background/90 sticky top-0 z-40 border-b backdrop-blur">
        <div className="container flex items-center justify-between gap-3 py-3">
          <Logo />
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setCreating(true)}
              aria-label={t("newBoard")}
              data-cy="nav-new-board"
            >
              <Plus />
            </Button>
            <Link
              href="/settings"
              aria-label={t("settings")}
              className="hover:bg-secondary inline-flex size-9 items-center justify-center rounded-4xl"
              data-cy="nav-settings"
            >
              <Settings className="size-5" />
            </Link>
          </div>
        </div>
      </header>
      <main className="w-full">{children}</main>
      {footer}
      <nav
        aria-label={t("mainNav")}
        className="bg-background/95 fixed inset-x-0 bottom-0 z-40 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur"
        data-cy="bottom-nav"
      >
        <ul className="grid grid-cols-4">
          {tabs.map(({ href, label, icon: Icon, cy }) => {
            const active =
              isActive(pathname, href) ||
              (href === "/" && pathname.startsWith("/board/"));
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative flex flex-col items-center gap-1 py-2.5 text-xs",
                    active
                      ? "text-primary font-semibold"
                      : "text-muted-foreground",
                  )}
                  data-cy={cy}
                >
                  <Icon className="size-5" aria-hidden />
                  {label}
                  {href === "/inbox" && counts.inbox > 0 && (
                    <span
                      className="bg-accent text-accent-foreground absolute top-1.5 left-1/2 ml-2 rounded-full px-1.5 text-[10px] font-semibold tabular-nums"
                      data-cy="nav-inbox-count"
                    >
                      {counts.inbox}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      {newBoard}
      {toaster}
    </div>
  );
}
