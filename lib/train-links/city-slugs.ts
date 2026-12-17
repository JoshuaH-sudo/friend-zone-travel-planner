/**
 * Route-page slugs for cities people often type in their own language or
 * in German. Trainline and Omio name their route pages in English
 * (`berlin-to-munich`, `/trains/vienna/...`), so "München" or "Wien" must
 * become `munich` or `vienna`. Keys are slugs without accents, as
 * `placeSlug` makes them; kept by hand.
 */
export const CITY_SLUGS: Record<string, string> = {
  antwerpen: "antwerp",
  athen: "athens",
  athina: "athens",
  breslau: "wroclaw",
  brussel: "brussels",
  bruxelles: "brussels",
  "den-haag": "the-hague",
  danzig: "gdansk",
  firenze: "florence",
  florenz: "florence",
  geneve: "geneva",
  genf: "geneva",
  gent: "ghent",
  hannover: "hanover",
  kobenhavn: "copenhagen",
  koln: "cologne",
  kopenhagen: "copenhagen",
  krakau: "krakow",
  lisboa: "lisbon",
  lissabon: "lisbon",
  luttich: "liege",
  mailand: "milan",
  milano: "milan",
  munchen: "munich",
  napoli: "naples",
  neapel: "naples",
  nurnberg: "nuremberg",
  prag: "prague",
  praha: "prague",
  rom: "rome",
  roma: "rome",
  sevilla: "seville",
  torino: "turin",
  venedig: "venice",
  venezia: "venice",
  warschau: "warsaw",
  warszawa: "warsaw",
  wien: "vienna",
};
