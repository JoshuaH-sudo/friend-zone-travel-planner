/**
 * Price helpers shared by `/search` saved stays and trip saved items.
 * Pure; never fetches anything.
 */

export type PriceBasis = "night" | "total" | "person";

type Dated = { checkIn?: string; checkOut?: string };

/** "YYYY-MM-DD" part of a date or datetime string. */
const day = (value?: string) => value?.slice(0, 10);

/** Nights between check-in and check-out, or undefined without both. */
export function nightsOf(stay: Dated) {
  const [checkIn, checkOut] = [day(stay.checkIn), day(stay.checkOut)];
  if (!checkIn || !checkOut) return undefined;
  const [a, b] = [checkIn, checkOut].map((d) => {
    const [y, m, dd] = d.split("-").map(Number);
    return Date.UTC(y, m - 1, dd);
  });
  const nights = Math.round((b - a) / 86_400_000);
  return nights > 0 ? nights : undefined;
}

export type PriceBreakdown = {
  perNight?: number;
  perPerson?: number;
  total?: number;
};

/**
 * The price per night (or per person) and in total, in the price's own
 * currency. The one not entered is worked out from the number of nights
 * (or travellers), when known. Travellers default to 1 until trips know
 * how many people are going.
 */
export function priceBreakdown(
  stay: Dated & { price?: number; priceBasis?: PriceBasis },
  travellers = 1,
): PriceBreakdown {
  if (stay.price === undefined) return {};
  if (stay.priceBasis === "person") {
    return { perPerson: stay.price, total: stay.price * travellers };
  }
  const nights = nightsOf(stay);
  return stay.priceBasis === "total"
    ? { total: stay.price, perNight: nights && stay.price / nights }
    : { perNight: stay.price, total: nights && stay.price * nights };
}
