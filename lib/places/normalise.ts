/**
 * Text normalisation for place matching: case, accents and punctuation are
 * ignored, and a trailing ", <country>" becomes a country filter.
 */

/** "São Paulo" → "sao paulo", "Köln" → "koln", "Straße" → "strasse". */
export function normalise(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/ß/g, "ss")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** Names people write for a country that `Intl.DisplayNames` doesn't give. */
const COUNTRY_ALIASES: Record<string, string> = {
  usa: "US",
  "united states of america": "US",
  america: "US",
  uk: "GB",
  england: "GB",
  scotland: "GB",
  wales: "GB",
  "great britain": "GB",
  "northern ireland": "GB",
  holland: "NL",
  "czech republic": "CZ",
  tschechien: "CZ",
  turkey: "TR",
  "south korea": "KR",
  "korea, south": "KR",
  sudkorea: "KR",
  russia: "RU",
  vietnam: "VN",
  uae: "AE",
};

/** Withdrawn codes that ICU still names ("DD" reads as Germany). */
const OLD_CODES = new Set(["AN", "BU", "CS", "DD", "FX", "NT", "QO", "SU", "TP", "YD", "YU", "ZR"]);

let countryIndex: Map<string, string> | undefined;

/** Normalised English or German country name → ISO 3166-1 alpha-2 code. */
function countries(): Map<string, string> {
  if (countryIndex) return countryIndex;
  const index = new Map<string, string>();
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  for (const locale of ["en", "de"]) {
    let names: Intl.DisplayNames;
    try {
      names = new Intl.DisplayNames([locale], {
        type: "region",
        fallback: "none",
      });
    } catch {
      continue;
    }
    for (const a of letters) {
      for (const b of letters) {
        const code = a + b;
        if (OLD_CODES.has(code)) continue;
        let name: string | undefined;
        try {
          name = names.of(code);
        } catch {
          name = undefined;
        }
        if (!name || name === code) continue;
        const key = normalise(name);
        if (key && !index.has(key)) index.set(key, code);
      }
    }
  }
  for (const [alias, code] of Object.entries(COUNTRY_ALIASES)) {
    index.set(normalise(alias), code);
  }
  countryIndex = index;
  return index;
}

/** The ISO code for a country name in English or German, if it is one. */
export function countryCode(name: string): string | undefined {
  return countries().get(normalise(name));
}

/** A country's name in the given language, e.g. ("PT", "de") → "Portugal". */
export function countryName(cc: string, locale: string): string {
  try {
    return (
      new Intl.DisplayNames([locale], { type: "region", fallback: "none" }).of(
        cc,
      ) ?? cc
    );
  } catch {
    return cc;
  }
}

export type PlaceQuery = {
  /** Normalised text to match, e.g. "lisbon". */
  query: string;
  /** Country filter from a trailing ", Portugal". */
  country?: string;
  /** Normalised region hint from a trailing ", Maine" that isn't a country. */
  region?: string;
};

/**
 * Split "Lisbon, Portugal" into a query and a country filter. A suffix that
 * isn't a country ("Portland, Maine") becomes a region hint.
 */
export function parsePlaceInput(input: string): PlaceQuery {
  const comma = input.lastIndexOf(",");
  if (comma < 0) return { query: normalise(input) };
  const head = normalise(input.slice(0, comma));
  const tail = input.slice(comma + 1);
  if (!head) return { query: normalise(input) };
  const country = countryCode(tail);
  if (country) return { query: head, country };
  const region = normalise(tail);
  return region ? { query: head, region } : { query: head };
}
