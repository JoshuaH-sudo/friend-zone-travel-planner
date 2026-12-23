"use client";

import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/input";
import { CurrencySelect } from "@/components/ui/currency-select";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { basesFor } from "@/lib/saved-items/changes";
import type { SavedItemKind, SavedItemPriceBasis } from "@/lib/rxdb-schema";

export type PriceDraft = {
  amount: string;
  currency: string;
  basis: SavedItemPriceBasis;
};

const BASIS_LABEL = {
  night: "form.basisNight",
  person: "form.basisPerson",
  total: "form.basisTotal",
} as const;

/**
 * A saved item's price as typed: amount, currency and what it covers (the
 * bases the kind offers). `dataCy` prefixes the inputs' `-price`,
 * `-currency` and `-basis`.
 */
export function PriceFields({
  id,
  kind,
  value,
  onChange,
  autoFocus,
  dataCy,
}: {
  /** The amount input's id; the currency's name is derived from it. */
  id: string;
  kind: SavedItemKind;
  value: PriceDraft;
  onChange: (value: PriceDraft) => void;
  autoFocus?: boolean;
  dataCy: string;
}) {
  const t = useTranslations("research");
  return (
    <div className="flex flex-wrap gap-2">
      <Input
        id={id}
        autoFocus={autoFocus}
        aria-label={t("form.price")}
        type="number"
        inputMode="decimal"
        min={0}
        step="any"
        value={value.amount}
        onChange={(e) => onChange({ ...value, amount: e.target.value })}
        placeholder={t("form.pricePlaceholder")}
        className="w-28"
        data-cy={`${dataCy}-price`}
      />
      <div className="w-28" data-cy={`${dataCy}-currency`}>
        <CurrencySelect
          name={`${id}-currency`}
          value={value.currency}
          onValueChange={(currency) => currency && onChange({ ...value, currency })}
          placeholder={t("form.currency")}
        />
      </div>
      <NativeSelect
        aria-label={t("form.basis")}
        value={value.basis}
        onChange={(e) =>
          onChange({ ...value, basis: e.target.value as SavedItemPriceBasis })
        }
        data-cy={`${dataCy}-basis`}
      >
        {basesFor(kind).map((basis) => (
          <NativeSelectOption key={basis} value={basis}>
            {t(BASIS_LABEL[basis])}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </div>
  );
}
