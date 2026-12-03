/**
 * Pure parser that reads an accommodation's name, price and address from a
 * page's published metadata. No dependencies, so it runs anywhere.
 *
 * Order of preference: schema.org JSON-LD, then Open Graph / meta tags, then
 * the `<title>` element.
 */

export type LinkPreview = {
  /** The page URL after redirects. */
  url: string;
  /** Site name, e.g. "Airbnb", or the host name when none is published. */
  siteName: string;
  name?: string;
  /** Display text, e.g. "€120" or "$$". */
  price?: string;
  /** One line, e.g. "Rua Augusta 1, 1100-048 Lisbon, Portugal". */
  address?: string;
  /** Absolute http(s) URL of the share image (og:image). */
  image?: string;
  /** Short description (og:description), at most 300 characters. */
  description?: string;
};

/** schema.org types that describe a place to stay, or something priced. */
const LODGING_TYPES = new Set([
  "hotel",
  "lodgingbusiness",
  "vacationrental",
  "accommodation",
  "apartment",
  "house",
  "hostel",
  "motel",
  "resort",
  "bedandbreakfast",
  "campground",
  "suite",
  "room",
  "hotelroom",
  "product",
]);

type JsonObject = Record<string, unknown>;

const isObject = (value: unknown): value is JsonObject =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

/** Decode the HTML entities that appear in attribute values and titles. */
export function decodeEntities(text: string): string {
  return text.replace(
    /&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,
    (match, code: string) => {
      if (code[0] === "#") {
        const n =
          code[1].toLowerCase() === "x"
            ? parseInt(code.slice(2), 16)
            : parseInt(code.slice(1), 10);
        return Number.isFinite(n) ? String.fromCodePoint(n) : match;
      }
      return NAMED_ENTITIES[code.toLowerCase()] ?? match;
    },
  );
}

/** Collapse whitespace and trim; empty strings become undefined. */
function clean(value: unknown): string | undefined {
  if (typeof value !== "string" && typeof value !== "number") return undefined;
  const text = decodeEntities(String(value)).replace(/\s+/g, " ").trim();
  return text ? text.slice(0, 300) : undefined;
}

function typesOf(node: JsonObject): string[] {
  const type = node["@type"];
  const list = Array.isArray(type) ? type : [type];
  return list
    .filter((t): t is string => typeof t === "string")
    .map((t) => t.toLowerCase().replace(/^https?:\/\/schema\.org\//, ""));
}

/** Flatten JSON-LD blocks (arrays and `@graph`) into a list of nodes. */
function flattenJsonLd(value: unknown, out: JsonObject[] = []): JsonObject[] {
  if (Array.isArray(value)) {
    for (const item of value) flattenJsonLd(item, out);
  } else if (isObject(value)) {
    out.push(value);
    if (value["@graph"]) flattenJsonLd(value["@graph"], out);
  }
  return out;
}

function readJsonLd(html: string): JsonObject[] {
  const nodes: JsonObject[] = [];
  const re =
    /<script[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  for (const match of html.matchAll(re)) {
    try {
      flattenJsonLd(JSON.parse(match[1].trim()), nodes);
    } catch {
      // Ignore malformed blocks; other sources may still have the details.
    }
  }
  return nodes;
}

/** "Rua Augusta 1, 1100-048 Lisbon, Portugal" from a PostalAddress or text. */
export function formatAddress(address: unknown): string | undefined {
  if (typeof address === "string") return clean(address);
  if (Array.isArray(address)) return formatAddress(address[0]);
  if (!isObject(address)) return undefined;
  const country = isObject(address.addressCountry)
    ? address.addressCountry.name
    : address.addressCountry;
  const locality = [clean(address.postalCode), clean(address.addressLocality)]
    .filter(Boolean)
    .join(" ");
  const parts = [
    clean(address.streetAddress),
    locality || undefined,
    clean(address.addressRegion),
    clean(country),
  ].filter((part): part is string => Boolean(part));
  // Drop a part repeated verbatim (e.g. region equal to locality).
  const unique = parts.filter((part, i) => parts.indexOf(part) === i);
  return unique.length ? unique.join(", ") : undefined;
}

/** Format an amount with its currency, e.g. ("120", "EUR") -> "€120". */
export function formatPrice(
  amount: unknown,
  currency: unknown,
): string | undefined {
  const text = clean(amount);
  if (!text) return undefined;
  const value = Number(text);
  const code = clean(currency)?.toUpperCase();
  if (Number.isFinite(value) && code && /^[A-Z]{3}$/.test(code)) {
    try {
      return new Intl.NumberFormat("en", {
        style: "currency",
        currency: code,
        maximumFractionDigits: Number.isInteger(value) ? 0 : 2,
      }).format(value);
    } catch {
      // Unknown currency code: fall through to plain text.
    }
  }
  return code ? `${text} ${code}` : text;
}

function priceFromOffers(offers: unknown): string | undefined {
  const list = Array.isArray(offers) ? offers : [offers];
  for (const offer of list) {
    if (!isObject(offer)) continue;
    const price =
      formatPrice(offer.price, offer.priceCurrency) ??
      formatPrice(offer.lowPrice, offer.priceCurrency);
    if (price) return price;
    if (isObject(offer.priceSpecification)) {
      const spec = offer.priceSpecification;
      const specPrice = formatPrice(spec.price, spec.priceCurrency);
      if (specPrice) return specPrice;
    }
  }
  return undefined;
}

type Details = Pick<
  LinkPreview,
  "name" | "price" | "address" | "image" | "description"
>;

/** Resolve an image reference to an absolute http(s) URL, or undefined. */
export function resolveImageUrl(
  value: unknown,
  pageUrl: string,
): string | undefined {
  const raw = Array.isArray(value)
    ? value[0]
    : isObject(value)
      ? (value.url ?? value.contentUrl)
      : value;
  const text = clean(raw);
  if (!text) return undefined;
  try {
    const url = new URL(text, pageUrl);
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.toString()
      : undefined;
  } catch {
    return undefined;
  }
}

function fromJsonLd(nodes: JsonObject[], pageUrl: string): Details {
  const lodging = nodes.filter((node) =>
    typesOf(node).some((type) => LODGING_TYPES.has(type)),
  );
  const details: Details = {};
  for (const node of lodging) {
    details.name ??= clean(node.name);
    details.image ??= resolveImageUrl(node.image, pageUrl);
    details.description ??= clean(node.description);
    details.address ??= formatAddress(node.address);
    details.price ??=
      priceFromOffers(node.offers) ??
      priceFromOffers(node.makesOffer) ??
      clean(node.priceRange);
  }
  return details;
}

/** Map of meta `property`/`name` (lower-cased) to its `content`. */
function readMeta(html: string): Map<string, string> {
  const meta = new Map<string, string>();
  for (const [tag] of html.matchAll(/<meta\b[^>]*>/gi)) {
    const attrs = new Map<string, string>();
    for (const m of tag.matchAll(
      /([a-z:_-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi,
    )) {
      attrs.set(m[1].toLowerCase(), m[2] ?? m[3] ?? "");
    }
    const key = (attrs.get("property") ?? attrs.get("name"))?.toLowerCase();
    const content = attrs.get("content");
    if (key && content !== undefined && !meta.has(key)) meta.set(key, content);
  }
  return meta;
}

function fromMeta(meta: Map<string, string>): Details & { siteName?: string } {
  const get = (...keys: string[]) => {
    for (const key of keys) {
      const value = clean(meta.get(key));
      if (value) return value;
    }
    return undefined;
  };
  const addressParts = [
    get("og:street-address", "place:location:street_address"),
    get("og:locality"),
    get("og:region"),
    get("og:country-name"),
  ].filter(Boolean);
  return {
    name: get("og:title", "twitter:title"),
    image: get(
      "og:image:secure_url",
      "og:image",
      "og:image:url",
      "twitter:image",
      "twitter:image:src",
    ),
    description: get("og:description", "twitter:description", "description"),
    siteName: get("og:site_name", "application-name"),
    address: addressParts.length ? addressParts.join(", ") : undefined,
    price:
      formatPrice(
        meta.get("product:price:amount") ?? meta.get("og:price:amount"),
        meta.get("product:price:currency") ?? meta.get("og:price:currency"),
      ) ?? undefined,
  };
}

function readTitle(html: string): string | undefined {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return clean(match?.[1]);
}

/** Read the preview details from a page's HTML. */
export function parseLinkPreview(html: string, url: string): LinkPreview {
  const jsonLd = fromJsonLd(readJsonLd(html), url);
  const meta = fromMeta(readMeta(html));
  const host = new URL(url).hostname.replace(/^www\./, "");
  return {
    url,
    siteName: meta.siteName ?? host,
    name: jsonLd.name ?? meta.name ?? readTitle(html),
    // The share image the site chose for link previews comes first.
    image: resolveImageUrl(meta.image, url) ?? jsonLd.image,
    description: meta.description ?? jsonLd.description,
    price: jsonLd.price ?? meta.price,
    address: jsonLd.address ?? meta.address,
  };
}
