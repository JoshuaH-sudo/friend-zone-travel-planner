/** Real rows cut from the bundled data by `scripts/build-place-fixtures.ts`. */
import { indexAirports } from "../airports";
import { indexCities } from "../match";
import {
  decodeAirport,
  decodeCity,
  type Admin1File,
  type AirportsFile,
  type CitiesFile,
} from "../types";
import admin1 from "./admin1.v1.json";
import airportsFile from "./airports.v1.json";
import core from "./cities-core.v1.json";
import rest from "./cities-rest.v1.json";

export const airports = indexAirports(
  (airportsFile as unknown as AirportsFile).rows.map(decodeAirport),
);

export const cities = indexCities(
  [
    ...(core as unknown as CitiesFile).rows,
    ...(rest as unknown as CitiesFile).rows,
  ].map(decodeCity),
  admin1 as Admin1File,
);

export const cityNamed = (name: string, cc?: string) => {
  const city = cities.cities.find(
    (c) => c.name === name && (!cc || c.cc === cc),
  );
  if (!city) throw new Error(`no fixture city ${name}`);
  return city;
};
