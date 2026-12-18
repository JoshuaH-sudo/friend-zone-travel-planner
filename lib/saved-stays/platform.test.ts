import { describe, expect, test } from "bun:test";
import { platformOf } from "./platform";
import { kindOf } from "../saved-items/kind";

describe("Google Travel links", () => {
  const flights = "https://www.google.com/travel/flights/s/qTVQYfHYDwpnk4oJ8";
  const hotels = "https://www.google.com/travel/hotels/entity/abc";

  test("a Google Flights share link is a flight on Google Flights", () => {
    expect(kindOf(flights)).toBe("flight");
    expect(platformOf(flights)).toBe("Google Flights");
  });

  test("a Google Hotels link is a stay on Google Hotels", () => {
    expect(kindOf(hotels)).toBe("stay");
    expect(platformOf(hotels)).toBe("Google Hotels");
  });
});

describe("Rome2rio links", () => {
  test("a Rome2rio link is a train unless its route is a flight", () => {
    expect(
      kindOf(
        "https://www.rome2rio.com/map/Berlin/Wroc%C5%82aw?accom_comparison=true&route=Train",
      ),
    ).toBe("train");
    expect(kindOf("https://www.rome2rio.com/map/London/Paris")).toBe("train");
    expect(
      kindOf("https://www.rome2rio.com/map/Berlin/Lisbon?route=Fly"),
    ).toBe("flight");
  });
});
