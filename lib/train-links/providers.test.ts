/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { buildTrainLinks, toTrainSearch, type TrainSearch } from ".";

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
      "https://www.bahn.de/buchung/fahrplan/suche",
    );
    expect(url.search).toBe("");
    const hash = new URLSearchParams(url.hash.slice(1));
    expect(Object.fromEntries(hash)).toEqual({
      sts: "true",
      so: "Berlin",
      zo: "München",
      kl: "1",
      hd: "2027-03-10T08:00:00",
      r: "13:16:KLASSENLOS:2",
    });
  });

  test("Deutsche Bahn leaves out a missing date and travellers", () => {
    const url = new URL(
      urls(trip({ departDate: undefined, adults: undefined, railClass: "second" }))[
        "deutsche-bahn"
      ]!,
    );
    const hash = new URLSearchParams(url.hash.slice(1));
    expect(hash.get("hd")).toBeNull();
    expect(hash.get("r")).toBeNull();
    expect(hash.get("kl")).toBe("2");
  });

  test("Deutsche Bahn writes spaces as %20 in its hash", () => {
    const url = urls(trip({ origin: "Frankfurt am Main" }))["deutsche-bahn"]!;
    expect(url).toContain("so=Frankfurt%20am%20Main");
    expect(url).not.toContain("+");
  });

  test("route pages use English slugs", () => {
    const links = urls(trip());
    expect(links.trainline).toBe(
      "https://www.thetrainline.com/en/train-times/berlin-to-munich",
    );
    expect(links.omio).toBe("https://www.omio.com/trains/berlin/munich");
  });

  test("route pages use slugs", () => {
    const links = urls(
      trip({ origin: "Frankfurt am Main", destination: "Zürich" }),
    );
    expect(links.trainline).toBe(
      "https://www.thetrainline.com/en/train-times/frankfurt-am-main-to-zurich",
    );
    expect(links.omio).toBe(
      "https://www.omio.com/trains/frankfurt-am-main/zurich",
    );
  });

  test("free-text providers", () => {
    const links = urls(trip({ origin: "London", destination: "Paris" }));
    expect(links.rome2rio).toBe("https://www.rome2rio.com/map/London/Paris");
    expect(links["google-maps"]).toBe(
      "https://www.google.com/maps/dir/?api=1&origin=London&destination=Paris&travelmode=transit",
    );
  });

  test("encodes slashes and spaces in free text", () => {
    const links = urls(trip({ origin: "Rio / Centro", destination: "São Paulo" }));
    expect(links.rome2rio).toBe(
      "https://www.rome2rio.com/map/Rio%20%2F%20Centro/S%C3%A3o%20Paulo",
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
      "https://www.rome2rio.com/map/Lisbon/Porto",
    );
  });

  test("no links without both places", () => {
    const links = buildTrainLinks(trip({ destination: undefined }));
    expect(links.every((l) => l.url === undefined)).toBe(true);
  });
});
