"use client";

import { useTranslations } from "next-intl";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSettings } from "@/lib/SettingsProvider";
import { optionForCode } from "@/lib/places/airports";
import { useAirportData } from "@/lib/places/useAirportData";
import {
  AirportCodeCombobox,
  optionCity,
  useAirportLabel,
} from "@/app/app/research/components/AirportCodeCombobox";

/** The Settings row that picks the airport flight searches start from. */
export function HomeAirportSetting() {
  const t = useTranslations("settings.general.homeAirport");
  const { homeAirport, setHomeAirport } = useSettings();
  const airports = useAirportData()?.airports ?? null;
  const airportLabel = useAirportLabel();

  const current =
    homeAirport && airports ? optionForCode(airports, homeAirport.code) : null;

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div>
        <p className="font-medium" id="home-airport-label">
          {t("label")}
        </p>
        <p className="text-muted-foreground text-sm">{t("description")}</p>
      </div>
      <div className="flex flex-col gap-2 sm:w-64 sm:shrink-0">
        {homeAirport && (
          <div
            className="bg-secondary/60 flex items-center gap-2 rounded-xl py-1 pr-1 pl-3 text-sm"
            data-cy="home-airport-current"
          >
            <span className="min-w-0 flex-1 truncate">
              {current
                ? airportLabel(current)
                : `${homeAirport.label} (${homeAirport.code})`}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t("clear")}
              onClick={() => setHomeAirport(undefined)}
              data-cy="home-airport-clear"
            >
              <X aria-hidden />
            </Button>
          </div>
        )}
        <AirportCodeCombobox
          variant="search"
          id="home-airport"
          index={airports}
          placeholder={t("placeholder")}
          aria-label={t("label")}
          onPick={(option) =>
            setHomeAirport({ code: option.code, label: optionCity(option) })
          }
          data-cy="home-airport-input"
        />
      </div>
    </div>
  );
}
