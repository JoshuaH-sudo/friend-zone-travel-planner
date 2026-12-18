/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import {
  buildTrainLinks,
  toTrainSearch,
  trainProviderFields,
  trainProviders,
  TRAIN_FIELDS,
  type TrainSearch,
} from ".";

const trip = (overrides: Partial<TrainSearch> = {}): TrainSearch => ({
  origin: "Berlin",
  destination: "München",
  tripType: "oneWay",
  departDate: "2027-03-10",
  adults: 2,
  railClass: "first",
  ...overrides,
});

const urls = (search: TrainSearch) =>
  Object.fromEntries(buildTrainLinks(search).map((l) => [l.id, l.url]));

describe("buildTrainLinks", () => {
  test("lists the five providers in order", () => {
    expect(buildTrainLinks(trip()).map((l) => l.id)).toEqual([
      "deutsche-bahn",
      "trainline",
      "omio",
      "rome2rio",
      "google-maps",
    ]);
  });

  test("Deutsche Bahn carries places, departure, class and adults", () => {
    const url = new URL(urls(trip())["deutsche-bahn"]!);
    expect(url.origin + url.pathname).toBe(
      "https://int.bahn.de/en/buchung/fahrplan/suche",
    );
    expect(url.search).toBe("");
    const hash = new URLSearchParams(url.hash.slice(1));
    expect(Object.fromEntries(hash)).toEqual({
      sts: "true",
      so: "Berlin",
      zo: "München",
      kl: "1",
      hd: "2027-03-10T08:00:00",
      hza: "D",
      r: "13:16:KLASSENLOS:2",
    });
  });

  // The search from CRT-14: Berlin Hbf to Wrocław Główny, 18 to 21 Dec,
  // 1 adult, 2nd class, direct trains only.
  const issueTrip = trip({
    origin: "Berlin Hbf",
    destination: "Wroclaw Glowny",
    tripType: "return",
    departDate: "2026-12-18",
    returnDate: "2026-12-21",
    adults: 1,
    railClass: "second",
    directOnly: true,
  });

  test("Deutsche Bahn carries the return date and direct trains", () => {
    const url = urls(issueTrip)["deutsche-bahn"]!;
    expect(url).toBe(
      "https://int.bahn.de/en/buchung/fahrplan/suche#sts=true&so=Berlin%20Hbf&zo=Wroclaw%20Glowny&kl=2&r=13%3A16%3AKLASSENLOS%3A1&hd=2026-12-18T08%3A00%3A00&hza=D&rd=2026-12-21T08%3A00%3A00&rza=D&d=true",
    );
  });

  test("Omio, Rome2Rio and Google Maps carry the dates they take", () => {
    const links = urls({ ...issueTrip, destination: "Wrocław" });
    expect(links.omio).toBe(
      "https://www.omio.com/trains/berlin-hbf/wroclaw?departure_date=18%2F12%2F2026&return_date=21%2F12%2F2026",
    );
    expect(links.rome2rio).toBe(
      "https://www.rome2rio.com/map/Berlin%20Hbf/Wroc%C5%82aw?route=Train&departureDate=2026-12-18&returnDate=2026-12-21",
    );
    // 1797580800 is 2026-12-18T08:00:00 written as UTC.
    expect(links["google-maps"]).toBe(
      "https://www.google.com/maps/dir/Berlin%20Hbf/Wroc%C5%82aw/data=!4m6!4m5!2m3!6e0!7e2!8j1797580800!3e3",
    );
    // Trainline's results page needs station URNs: route page only.
    expect(links.trainline).toBe(
      "https://www.thetrainline.com/en/train-times/berlin-hbf-to-wroclaw",
    );
  });

  test("one-way trips send no return date", () => {
    const links = urls({ ...issueTrip, tripType: "oneWay", returnDate: undefined });
    const hash = new URLSearchParams(
      new URL(links["deutsche-bahn"]!).hash.slice(1),
    );
    expect(hash.get("rd")).toBeNull();
    expect(new URL(links.omio!).searchParams.get("return_date")).toBeNull();
    expect(new URL(links.rome2rio!).searchParams.get("returnDate")).toBeNull();
  });

  test("each provider lists the fields it carries, in form order", () => {
    for (const provider of trainProviders) {
      expect(provider.fields).toContain("origin");
      expect(provider.fields).toContain("destination");
      const order = provider.fields.map((f) => TRAIN_FIELDS.indexOf(f));
      expect(order).toEqual([...order].sort((a, b) => a - b));
    }
    expect(trainProviderFields.trainline).toEqual(["origin", "destination"]);
    expect(trainProviderFields["deutsche-bahn"]).not.toContain("children");
  });

  test("Deutsche Bahn leaves out a missing date and travellers", () => {
    const url = new URL(
      urls(trip({ departDate: undefined, adults: undefined, railClass: "second" }))[
        "deutsche-bahn"
      ]!,
    );
    const hash = new URLSearchParams(url.hash.slice(1));
    expect(hash.get("hd")).toBeNull();
    expect(hash.get("hza")).toBeNull();
    expect(hash.get("r")).toBeNull();
    expect(hash.get("d")).toBeNull();
    expect(hash.get("kl")).toBe("2");
  });

  test("Deutsche Bahn writes spaces as %20 in its hash", () => {
    const url = urls(trip({ origin: "Frankfurt am Main" }))["deutsche-bahn"]!;
    expect(url).toContain("so=Frankfurt%20am%20Main");
    expect(url).not.toContain("+");
  });

  test("route pages use English slugs", () => {
    const links = urls(trip({ departDate: undefined }));
    expect(links.trainline).toBe(
      "https://www.thetrainline.com/en/train-times/berlin-to-munich",
    );
    expect(links.omio).toBe("https://www.omio.com/trains/berlin/munich");
  });

  test("route pages use slugs", () => {
    const links = urls(
      trip({
        origin: "Frankfurt am Main",
        destination: "Zürich",
        departDate: undefined,
      }),
    );
    expect(links.trainline).toBe(
      "https://www.thetrainline.com/en/train-times/frankfurt-am-main-to-zurich",
    );
    expect(links.omio).toBe(
      "https://www.omio.com/trains/frankfurt-am-main/zurich",
    );
  });

  test("free-text providers without a date", () => {
    const links = urls(
      trip({ origin: "London", destination: "Paris", departDate: undefined }),
    );
    expect(links.rome2rio).toBe(
      "https://www.rome2rio.com/map/London/Paris?route=Train",
    );
    expect(links["google-maps"]).toBe(
      "https://www.google.com/maps/dir/London/Paris/data=!4m2!4m1!3e3",
    );
  });

  test("encodes slashes and spaces in free text", () => {
    const links = urls(trip({ origin: "Rio / Centro", destination: "São Paulo" }));
    expect(links.rome2rio).toStartWith(
      "https://www.rome2rio.com/map/Rio%20%2F%20Centro/S%C3%A3o%20Paulo?",
    );
    expect(links["google-maps"]).toStartWith(
      "https://www.google.com/maps/dir/Rio%20%2F%20Centro/S%C3%A3o%20Paulo/data=",
    );
  });

  test("an airport code typed with the place is removed", () => {
    const search = toTrainSearch({
      origin: "Lisbon (LIS)",
      destination: "Porto",
      tripType: "return",
      departDate: "",
      returnDate: "",
      adults: 2,
      children: 0,
      childAges: [],
      railClass: "second",
    });
    expect(urls(search).rome2rio).toBe(
      "https://www.rome2rio.com/map/Lisbon/Porto?route=Train",
    );
  });

  test("no links without both places", () => {
    const links = buildTrainLinks(trip({ destination: undefined }));
    expect(links.every((l) => l.url === undefined)).toBe(true);
  });
});
