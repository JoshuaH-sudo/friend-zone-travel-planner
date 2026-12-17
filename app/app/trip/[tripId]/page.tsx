"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useDatabase } from "@/lib/DatabaseProvider";
import { useTripData } from "@/components/hooks/useTripData";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EditableText } from "./components/shared/EditableText";
import { TripStartDateEditor } from "./components/trip-header/TripStartDateEditor";
import { TripStartLocationEditor } from "./components/trip-header/TripStartLocationEditor";
import { OverviewTab } from "./components/tabs/OverviewTab";
import { ItineraryTab } from "./components/tabs/ItineraryTab";
import { TripRoutes } from "@/components/routes/TripRoutes";
import { BudgetTab } from "./components/tabs/BudgetTab";
import { ResearchTab } from "./components/research/ResearchTab";
import { useSavedItems } from "./components/research/useSavedItems";
import { TripStats } from "./components/trip-header/TripStats";
import { copyShareLink, exportTripJson } from "@/lib/share";
import { exportTripToIcal } from "@/lib/ical-export";
import { useSettings } from "@/lib/SettingsProvider";
import {
  convert,
  daysBetween,
  formatMoney,
} from "@/lib/format";
import { useExchangeRates } from "@/lib/useExchangeRates";
import {
  TooltipProvider,
  TooltipRoot,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip";
import { generateId } from "@/lib/rxdb-database";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import Link from "next/link";
import {
  ArrowLeft,
  Bed,
  CalendarDays,
  Info,
  MapPin,
  MoreHorizontal,
  Plane,
  Wallet,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import posthog from "posthog-js";
import { shiftDateTimeByDays } from "./components/utils/tripDateUtils";
import { BannerColorPicker } from "@/components/BannerColorPicker";
import { paths } from "@/lib/paths";

const TAB_IDS = ["overview", "research", "itinerary", "routes", "budget"] as const;
type TabId = (typeof TAB_IDS)[number];

export default function TripPage() {
  const params = useParams();
  const router = useRouter();
  const db = useDatabase();
  const tStats = useTranslations("tripStats");
  const t = useTranslations("tripPage");
  const { timezone, defaultCurrency } = useSettings();
  const { rates } = useExchangeRates();
  const tripId = params.tripId as string;
  const searchParams = useSearchParams();
  const [tab, setTab] = useState<TabId>(() => {
    // The Routes tab replaced the Map tab; old ?tab=map links open it.
    const param = searchParams.get("tab");
    const requested = param === "map" ? "routes" : param;
    return TAB_IDS.includes(requested as TabId)
      ? (requested as TabId)
      : "overview";
  });
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const {
    trip,
    stops,
    accommodationsByStop,
    transportsByStop,
    expenses,
    loading,
  } = useTripData(tripId, { database: db });
  const savedItems = useSavedItems(db, tripId);

  useEffect(() => {
    if (!loading && trip) {
      posthog.capture("trip_viewed", {
        trip_id: tripId,
        stop_count: stops.length,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading]);

  const expensesByStop = useMemo(() => {
    const result: Record<string, typeof expenses> = {};
    for (const expense of expenses) {
      if (!result[expense.stopId]) {
        result[expense.stopId] = [];
      }
      result[expense.stopId].push(expense);
    }
    return result;
  }, [expenses]);

  const totals = useMemo(() => {
    const accommodationCost = Object.values(accommodationsByStop)
      .flat()
      .reduce(
        (sum, item) =>
          sum + convert(item.price, item.currency, defaultCurrency, rates),
        0,
      );
    const transportCost = Object.values(transportsByStop)
      .flat()
      .reduce(
        (sum, item) =>
          sum + convert(item.price, item.currency, defaultCurrency, rates),
        0,
      );
    const expenseCost = expenses.reduce(
      (sum, item) =>
        sum + convert(item.price, item.currency, defaultCurrency, rates),
      0,
    );
    const totalStays = Object.values(accommodationsByStop).flat().length;
    const totalJourneys = Object.values(transportsByStop).flat().length;
    return {
      accommodationCost,
      transportCost,
      expenseCost,
      grandCost: accommodationCost + transportCost + expenseCost,
      totalStays,
      totalJourneys,
    };
  }, [
    accommodationsByStop,
    defaultCurrency,
    expenses,
    transportsByStop,
    rates,
  ]);

  /** Date range derived from all item dates (accommodations + transports). */
  const range = useMemo(() => {
    const allDates: string[] = [
      ...Object.values(accommodationsByStop)
        .flat()
        .flatMap((a) => [a.checkIn.slice(0, 10), a.checkOut.slice(0, 10)]),
      ...Object.values(transportsByStop)
        .flat()
        .map((t) => t.departureDateTime.slice(0, 10)),
    ].filter(Boolean);

    if (allDates.length === 0) {
      return { start: null as string | null, end: null as string | null };
    }
    const sorted = [...allDates].sort();
    return { start: sorted[0], end: sorted[sorted.length - 1] };
  }, [accommodationsByStop, transportsByStop]);

  const totalDays =
    range.start && range.end ? daysBetween(range.start, range.end) + 1 : 0;

  /** Shift all item dates so that the trip begins on `newStartDate`. */
  const shiftAllItems = async (newStartDate: string) => {
    const currentStart = trip?.startDate ?? (range.start || null);

    if (!currentStart) {
      // No existing reference point — just update startDate.
      await trip?.patch({ startDate: newStartDate, updatedAt: Date.now() });
      return;
    }

    const [cy, cm, cd] = currentStart.split("-").map(Number);
    const [ny, nm, nd] = newStartDate.split("-").map(Number);
    const currentMs = new Date(cy, cm - 1, cd).getTime();
    const newMs = new Date(ny, nm - 1, nd).getTime();
    const deltaDays = Math.round((newMs - currentMs) / (1000 * 60 * 60 * 24));

    if (deltaDays === 0) {
      await trip?.patch({ startDate: newStartDate, updatedAt: Date.now() });
      return;
    }

    const allAccommodations = Object.values(accommodationsByStop).flat();
    const allTransports = Object.values(transportsByStop).flat();
    const expensesWithDate = expenses.filter((e) => e.date);

    await Promise.all([
      trip?.patch({ startDate: newStartDate, updatedAt: Date.now() }),
      ...allAccommodations.map((acc) =>
        acc.patch({
          checkIn: shiftDateTimeByDays(acc.checkIn, deltaDays),
          checkOut: shiftDateTimeByDays(acc.checkOut, deltaDays),
          updatedAt: Date.now(),
        }),
      ),
      ...allTransports.map((trans) =>
        trans.patch({
          departureDateTime: shiftDateTimeByDays(
            trans.departureDateTime,
            deltaDays,
          ),
          arrivalDateTime: trans.arrivalDateTime
            ? shiftDateTimeByDays(trans.arrivalDateTime, deltaDays)
            : undefined,
          updatedAt: Date.now(),
        }),
      ),
      ...expensesWithDate.map((exp) =>
        exp.patch({
          date: exp.date ? shiftDateTimeByDays(exp.date, deltaDays) : undefined,
          updatedAt: Date.now(),
        }),
      ),
    ]);
  };

  const setTripStartDateOnly = async (newStartDate: string) => {
    await trip?.patch({ startDate: newStartDate, updatedAt: Date.now() });
  };

  const commitStartDateChange = async (
    newStartDate: string,
    adjustAllDates: boolean,
  ) => {
    if (adjustAllDates) {
      await shiftAllItems(newStartDate);
    } else {
      await setTripStartDateOnly(newStartDate);
    }

    posthog.capture("trip_start_date_set", {
      trip_id: tripId,
      adjust_all_dates: adjustAllDates,
    });
  };

  const commitStartLocationChange = async (newStartLocation: string | null) => {
    await trip?.patch({
      startLocation: newStartLocation ?? undefined,
      updatedAt: Date.now(),
    });
    posthog.capture("trip_start_location_set", {
      trip_id: tripId,
      has_location: Boolean(newStartLocation),
    });
  };

  const addStop = async (name: string) => {
    await db.stops.insert({
      id: generateId(),
      name,
      tripId,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    posthog.capture("stop_added", { trip_id: tripId });
  };

  const onAddAccommodation = async (
    stopId: string,
    payload: {
      name: string;
      price: number;
      currency: string;
      checkIn: string;
      checkOut: string;
      timezone?: string;
    },
  ) => {
    await db.accommodations.insert({
      id: generateId(),
      stopId,
      name: payload.name,
      checkIn: payload.checkIn,
      checkOut: payload.checkOut,
      price: payload.price,
      currency: payload.currency || defaultCurrency,
      timezone: payload.timezone,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    posthog.capture("accommodation_added", {
      trip_id: tripId,
      currency: payload.currency || defaultCurrency,
    });
  };

  const onAddTransport = async (
    stopId: string,
    payload: {
      name: string;
      price: number;
      currency: string;
      departureDateTime: string;
      arrivalDateTime: string;
      timezone?: string;
    },
  ) => {
    await db.transports.insert({
      id: generateId(),
      stopId,
      name: payload.name,
      type: "flight",
      departureDateTime: payload.departureDateTime,
      arrivalDateTime: payload.arrivalDateTime,
      price: payload.price,
      currency: payload.currency || defaultCurrency,
      timezone: payload.timezone,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    posthog.capture("transport_added", {
      trip_id: tripId,
      currency: payload.currency || defaultCurrency,
    });
  };

  if (loading) {
    return <p className="text-muted-foreground">{t("loading")}</p>;
  }

  if (!trip) {
    return <p className="text-muted-foreground">{t("notFound")}</p>;
  }

  const displayStartDate = trip.startDate ?? range.start;
  const hasShiftableItems =
    Object.values(accommodationsByStop).flat().length > 0 ||
    Object.values(transportsByStop).flat().length > 0 ||
    expenses.some((e) => Boolean(e.date));

  return (
    <div>
      <section
        className="text-primary-foreground"
        style={{
          background: trip.bannerColor ?? "var(--gradient-hero)",
        }}
      >
        <div className="container py-8 sm:py-12">
          <Link
            href={paths.app}
            className="text-foreground/80 hover:text-primary-foreground mb-6 inline-flex items-center gap-1.5 text-sm"
          >
            <ArrowLeft className="h-4 w-4" /> {t("allTrips")}
          </Link>
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <p className="text-foreground/60 mb-2 text-xs tracking-widest uppercase">
                {t("tripEyebrow")}
              </p>
              <EditableText
                value={trip.name}
                onSave={async (nextName) => {
                  await trip.patch({ name: nextName, updatedAt: Date.now() });
                }}
                className="text-foreground font-heading text-4xl leading-tight font-semibold sm:text-6xl"
              />
              <div className="text-foreground/85 mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
                <TripStartDateEditor
                  currentStartDate={trip.startDate ?? range.start}
                  displayStartDate={displayStartDate}
                  rangeEndDate={range.end}
                  canAdjustAllDates={hasShiftableItems}
                  onSaveStartDate={commitStartDateChange}
                />
                <TripStartLocationEditor
                  currentStartLocation={trip.startLocation ?? null}
                  onSaveStartLocation={commitStartLocationChange}
                />
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4" /> {t("stopsCount", { count: stops.length })}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Bed className="h-4 w-4" /> {t("staysCount", { count: totals.totalStays })}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Plane className="h-4 w-4" /> {t("journeysCount", { count: totals.totalJourneys })}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Wallet className="h-4 w-4" />~
                  {formatMoney(totals.grandCost, defaultCurrency)}
                  <TooltipProvider>
                    <TooltipRoot>
                      <TooltipTrigger
                        className="cursor-default opacity-70 hover:opacity-100"
                        aria-label={tStats("estimationTooltip")}
                      >
                        <Info className="h-3.5 w-3.5" />
                      </TooltipTrigger>
                      <TooltipContent>
                        {tStats("estimationTooltip")}
                      </TooltipContent>
                    </TooltipRoot>
                  </TooltipProvider>
                </span>
                {totalDays > 0 && (
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className="h-4 w-4" />
                    {t("daysCount", { count: totalDays })}
                  </span>
                )}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <BannerColorPicker
                value={trip.bannerColor ?? "#2d6a4f"}
                onChange={async (color) => {
                  await trip.patch({ bannerColor: color, updatedAt: Date.now() });
                }}
                triggerClassName="bg-background/15 hover:bg-background/25 border-white/30"
              />
              <DropdownMenu data-cy="trip-actions">
                <DropdownMenuTrigger
                  render={
                    <Button
                      variant="secondary"
                      size="icon"
                      data-cy="trip-actions-trigger"
                      className="bg-background/15 hover:bg-background/25 text-primary-foreground border-0"
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  }
                ></DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuGroup>
                    <DropdownMenuItem
                      onClick={async () => {
                        await exportTripJson(db, trip.id);
                        posthog.capture("trip_exported_json", {
                          trip_id: trip.id,
                        });
                      }}
                    >
                      {t("exportJson")}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={async () => {
                        await copyShareLink(db, trip.id);
                        posthog.capture("share_link_copied", {
                          trip_id: trip.id,
                        });
                        toast.success(t("shareLinkCopied"));
                      }}
                    >
                      {t("copyShareLink")}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={async () => {
                        await exportTripToIcal(db, trip.id, timezone);
                      }}
                    >
                      {t("exportIcal")}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      variant="destructive"
                      onClick={() => setDeleteDialogOpen(true)}
                    >
                      {t("deleteTrip")}
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>
      </section>

      <div className="container py-8">
        <Tabs value={tab} onValueChange={setTab} className="w-full">
          <TabsList className="mb-6 flex w-full justify-start overflow-x-auto *:min-w-fit sm:inline-flex sm:w-auto">
            <TabsTrigger value="overview">{t("tabOverview")}</TabsTrigger>
            <TabsTrigger value="research" data-cy="research-tab-trigger">
              {t("tabResearch")}
              {savedItems.length > 0 && (
                <span
                  className="bg-muted text-muted-foreground rounded-full px-1.5 text-xs tabular-nums"
                  data-cy="research-tab-count"
                >
                  {savedItems.length}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="itinerary">{t("tabItinerary")}</TabsTrigger>
            <TabsTrigger value="routes" data-cy="routes-tab-trigger">
              {t("tabRoutes")}
            </TabsTrigger>
            <TabsTrigger value="budget">{t("tabBudget")}</TabsTrigger>
          </TabsList>

          <TabsContent value="overview">
            <OverviewTab
              stops={stops}
              accommodationsByStop={accommodationsByStop}
              transportsByStop={transportsByStop}
              expensesByStop={expensesByStop}
              onAddStop={addStop}
              onAddAccommodation={onAddAccommodation}
              onAddTransport={onAddTransport}
            />
          </TabsContent>
          <TabsContent value="research">
            <ResearchTab
              tripId={tripId}
              items={savedItems}
              stops={stops}
              accommodationsByStop={accommodationsByStop}
              transportsByStop={transportsByStop}
            />
          </TabsContent>
          <TabsContent value="itinerary">
            <ItineraryTab
              stops={stops}
              accommodationsByStop={accommodationsByStop}
              transportsByStop={transportsByStop}
              expenses={expenses}
            />
          </TabsContent>
          <TabsContent value="routes">
            {stops.length === 0 && savedItems.length === 0 ? (
              <p className="text-muted-foreground rounded-2xl border border-dashed p-8 text-center">
                {t("routesEmpty")}
              </p>
            ) : (
              <TripRoutes
                trip={trip}
                stops={stops}
                accommodationsByStop={accommodationsByStop}
                transportsByStop={transportsByStop}
                savedItems={savedItems}
              />
            )}
          </TabsContent>
          <TabsContent value="budget">
            <div className="flex flex-col gap-4">
              <TripStats
                tripId={tripId}
                tripData={{
                  trip,
                  stops,
                  accommodationsByStop,
                  transportsByStop,
                  expenses,
                  loading,
                }}
              />
              <BudgetTab
                trip={trip}
                stops={stops}
                accommodationsByStop={accommodationsByStop}
                transportsByStop={transportsByStop}
                expenses={expenses}
              />
            </div>
          </TabsContent>
        </Tabs>
      </div>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteTripTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("deleteTripDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("deleteTripCancel")}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={async () => {
                posthog.capture("trip_deleted", {
                  trip_id: trip.id,
                  stop_count: stops.length,
                });
                await db.savedItems.find({ selector: { tripId } }).remove();
                await trip.remove();
                router.push(paths.app);
              }}
            >
              {t("deleteTripConfirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
