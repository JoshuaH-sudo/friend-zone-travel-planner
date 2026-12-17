import { describe, expect, test } from "bun:test";
import { resolveAirport, resolveNear, shortAirportName } from "./airports";
import { airports, cities, cityNamed } from "./fixtures";
import { cityLabel, toPlaceRef } from "./match";

const pickOf = (input: string, withCities = true) =>
  resolveAirport(input, { airports, cities: withCities ? cities : undefined })
    .pick?.code;

const picked = (name: string, cc?: string) => {
  const city = cityNamed(name, cc);
  return toPlaceRef(city, cityLabel(city, "en"), "en");
};

describe("worked examples (design §4)", () => {
  test("London → LON", () => {
    const result = resolveAirport("London", { airports, cities });
    expect(result.pick).toMatchObject({ kind: "city", code: "LON" });
    expect(result.options[0]).toMatchObject({ kind: "city", code: "LON" });
    expect(result.options.map((o) => o.code)).toContain("LHR");
  });

  test("London, Canada → YXU, not LON", () => {
    expect(pickOf("London, Canada")).toBe("YXU");
  });

  test("New York → NYC", () => {
    expect(pickOf("New York")).toBe("NYC");
  });

  test("Porto → OPO, not Porto Alegre", () => {
    expect(pickOf("Porto")).toBe("OPO");
  });

  test("Lisbon, Portugal → LIS", () => {
    expect(pickOf("Lisbon, Portugal")).toBe("LIS");
  });

  test("Sintra picked → LIS", () => {
    const result = resolveAirport("Sintra, Portugal", {
      airports,
      cities,
      place: picked("Sintra"),
    });
    expect(result.pick).toMatchObject({ kind: "airport", code: "LIS" });
  });

  test("Sintra typed: a small town, so LIS is offered, not filled", () => {
    const result = resolveAirport("Sintra", { airports, cities });
    expect(result.pick).toBeUndefined();
    expect(result.options.map((o) => o.code)).toContain("LIS");
    expect(pickOf("Sintra, Portugal")).toBe("LIS");
    expect(pickOf("Sintra", false)).toBeUndefined();
  });

  test("a typo suggests, but picks nothing", () => {
    const result = resolveAirport("Lisbn", { airports, cities });
    expect(result.pick).toBeUndefined();
    expect(result.options.map((o) => o.code)).toContain("LIS");
  });

  test("free text with no airport", () => {
    expect(resolveAirport("Grandma's cabin", { airports, cities })).toEqual({
      options: [],
    });
  });

  test("Frankfurt → FRA, the one large airport near it", () => {
    const result = resolveAirport("Frankfurt", { airports, cities });
    expect(result.pick).toMatchObject({ kind: "airport", code: "FRA" });
  });

  test("Paris → PAR", () => {
    expect(pickOf("Paris")).toBe("PAR");
  });

  test("German city-code name", () => {
    expect(pickOf("Mailand")).toBe("MIL");
  });
});

describe("codes typed as the place", () => {
  test("airport code", () => {
    expect(pickOf("LIS")).toBe("LIS");
    expect(pickOf("lis")).toBe("LIS");
    expect(pickOf("Lisbon (LIS)")).toBe("LIS");
  });

  test("city code", () => {
    expect(pickOf("lon")).toBe("LON");
  });

  test("unknown code falls through", () => {
    expect(pickOf("xyz")).toBeUndefined();
  });
});

describe("nearest airports", () => {
  test("Paris picked → PAR (CDG and ORY share it)", () => {
    expect(resolveNear(picked("Paris"), airports).pick?.code).toBe("PAR");
  });

  test("New York picked → NYC", () => {
    expect(resolveNear(picked("New York City"), airports).pick?.code).toBe(
      "NYC",
    );
  });

  test("Frankfurt picked → FRA (Hahn is over 100 km)", () => {
    expect(resolveNear(picked("Frankfurt am Main"), airports).pick?.code).toBe(
      "FRA",
    );
  });

  test("Faro picked → FAO", () => {
    expect(resolveNear(picked("Faro"), airports).pick?.code).toBe("FAO");
  });

  test("nothing near offers what is within 250 km", () => {
    const result = resolveNear({ lat: 39.5, lng: -8.0 }, airports);
    expect(result.pick).toBeUndefined();
    expect(result.options.map((o) => o.code)).toContain("LIS");
  });
});

test("short airport names", () => {
  expect(shortAirportName("London Heathrow Airport")).toBe("London Heathrow");
  expect(shortAirportName("John F. Kennedy International Airport")).toBe(
    "John F. Kennedy",
  );
  expect(shortAirportName("Frankfurt-Hahn Airport")).toBe("Frankfurt-Hahn");
});
