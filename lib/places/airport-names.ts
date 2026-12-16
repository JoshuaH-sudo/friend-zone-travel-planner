/**
 * Place names that point at one airport, kept by hand. They fill gaps in
 * OurAirports, where cities are listed under the airport's own town or
 * local name, and decide between towns that share a name (Barcelona,
 * Spain over Barcelona, Venezuela). English and German names both work.
 *
 * Each name wins over any city or airport with the same name, unless the
 * user adds a country that rules it out ("Naples, USA"). Used by
 * `resolveAirport()` for free text; a picked place uses coordinates.
 */
export const AIRPORT_NAMES: Record<string, string[]> = {
  // Airports known by their own name.
  AMS: ["Schiphol"],
  CDG: ["Charles de Gaulle", "Roissy"],
  LGW: ["Gatwick"],
  LHR: ["Heathrow"],
  ORY: ["Orly"],
  STN: ["Stansted"],
  // Cities.
  ATH: ["Athens", "Athen"],
  BCN: ["Barcelona"],
  BEG: ["Belgrade", "Belgrad"],
  BHX: ["Birmingham"],
  BKK: ["Bangkok"],
  BRU: ["Brussels", "Brüssel", "Bruxelles"],
  CAI: ["Cairo", "Kairo"],
  CPH: ["Copenhagen", "Kopenhagen"],
  CPT: ["Cape Town", "Kapstadt"],
  DXB: ["Dubai"],
  EDI: ["Edinburgh"],
  FAO: ["Algarve"],
  FLR: ["Florence", "Florenz", "Firenze"],
  FRA: ["Frankfurt", "Frankfurt am Main"],
  GOT: ["Gothenburg", "Göteborg"],
  GVA: ["Geneva", "Genf", "Genève"],
  HER: ["Crete", "Kreta", "Heraklion"],
  HKG: ["Hong Kong", "Hongkong"],
  LCA: ["Cyprus", "Zypern", "Larnaca"],
  LIS: ["Lisbon", "Lissabon", "Lisboa"],
  MEX: ["Mexico City", "Mexiko-Stadt"],
  MLA: ["Malta"],
  MUC: ["Munich", "München"],
  NAP: ["Naples", "Neapel", "Napoli"],
  NCE: ["Nice", "Nizza"],
  NUE: ["Nuremberg", "Nürnberg"],
  OPO: ["Porto", "Oporto"],
  PMI: ["Mallorca", "Majorca", "Palma", "Palma de Mallorca"],
  PRG: ["Prague", "Prag"],
  RAK: ["Marrakech", "Marrakesch", "Marrakesh"],
  SIN: ["Singapore", "Singapur"],
  SVQ: ["Seville", "Sevilla"],
  SYD: ["Sydney"],
  TFS: ["Tenerife", "Teneriffa"],
  TLV: ["Tel Aviv"],
  VCE: ["Venice", "Venedig", "Venezia"],
  VIE: ["Vienna", "Wien"],
  VLC: ["Valencia"],
  WAW: ["Warsaw", "Warschau"],
};
