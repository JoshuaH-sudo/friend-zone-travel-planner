import { RxJsonSchema, RxDocument, RxCollection } from "rxdb";
import { allCurrencyCodes } from "@/lib/constants/currencies";

type Currency = string;

const TransportType = ["flight", "bus", "car", "train"] as const;
type TransportType = (typeof TransportType)[number];

// Document types
export type TripDocument = {
  id: string;
  name: string;
  budget?: number;
  /** Optional trip start date ("YYYY-MM-DD"). Used to shift all item dates as a unit. */
  startDate?: string;
  /** Optional trip start location. */
  startLocation?: string;
  /** Optional CSS colour value used as the trip banner background (e.g. "#2d6a4f"). */
  bannerColor?: string;
  /** Key of the route the user marked as their favourite. */
  favouriteRouteKey?: string;
  createdAt: number;
  updatedAt: number;
};

export type StopDocument = {
  id: string;
  name: string;
  tripId: string;
  createdAt: number;
  updatedAt: number;
};

export type AccommodationDocument = {
  id: string;
  name: string;
  price: number;
  currency: Currency;
  checkIn: string;
  checkOut: string;
  timezone?: string;
  stopId: string;
  createdAt: number;
  updatedAt: number;
};

export type TransportDocument = {
  id: string;
  name: string;
  type: TransportType;
  price: number;
  currency: Currency;
  /** ISO datetime string "YYYY-MM-DDTHH:MM" for the departure; replaces the old `date` field. */
  departureDateTime: string;
  /** ISO datetime string "YYYY-MM-DDTHH:MM" for the arrival (optional). */
  arrivalDateTime?: string;
  timezone?: string;
  stopId: string;
  createdAt: number;
  updatedAt: number;
};

export type ExpenseDocument = {
  id: string;
  tripId: string;
  category: "food" | "activity" | "shopping" | "other";
  description?: string;
  price: number;
  currency: Currency;
  createdAt: number;
  updatedAt: number;
  stopId: string;
  name: string;
  date?: string;
};

export const SAVED_ITEM_KINDS = [
  "stay",
  "flight",
  "train",
  "activity",
  "link",
  "note",
] as const;
export type SavedItemKind = (typeof SAVED_ITEM_KINDS)[number];

export const SAVED_ITEM_STATUSES = ["idea", "shortlisted", "booked"] as const;
export type SavedItemStatus = (typeof SAVED_ITEM_STATUSES)[number];

export const SAVED_ITEM_PRICE_BASES = ["night", "total", "person"] as const;
export type SavedItemPriceBasis = (typeof SAVED_ITEM_PRICE_BASES)[number];

/**
 * One direction of a saved flight. Times are wall-clock ("YYYY-MM-DDTHH:MM",
 * or a bare date) in their own IANA time zone, as the airline shows them.
 */
export type FlightLeg = {
  /** The places flown from and to, as searched, e.g. "Potsdam". */
  fromPlace?: string;
  toPlace?: string;
  /** Their IATA airport or city codes, e.g. "BER" or "LON". */
  from?: string;
  to?: string;
  depart?: string;
  departZone?: string;
  arrive?: string;
  arriveZone?: string;
  /** 0 for a direct flight. */
  stops?: number;
};

/** A saved flight's legs; one way has no return. */
export type FlightDetails = { outbound: FlightLeg; return?: FlightLeg };

/** A link or note the user is still deciding on. */
export type SavedItemDocument = {
  id: string;
  /** The trip whose Research tab shows the item, if any. */
  tripId?: string;
  /** The board the item is on; none means it is in the Inbox. */
  boardId?: string;
  /** A place on the item's board; none means "No place". */
  placeId?: string;
  /**
   * The place was chosen by hand, so a flight is filed only under it, not
   * also under the places it flies from and to.
   */
  placePinned?: boolean;
  kind: SavedItemKind;
  /** Notes are stored as "idea"; the UI hides their status. */
  status: SavedItemStatus;
  /** Absent for notes. */
  url?: string;
  platform?: string;
  name?: string;
  notes?: string;
  price?: number;
  currency?: Currency;
  priceBasis?: SavedItemPriceBasis;
  /**
   * "YYYY-MM-DD" or "YYYY-MM-DDTHH:MM". For a flight with `flight` set, the
   * outbound departure and the return's departure (or the arrival).
   */
  startDate?: string;
  endDate?: string;
  /** Flights only: times, time zones and stops of each leg. */
  flight?: FlightDetails;
  /** The accommodation or transport created when the item was booked. */
  bookedRef?: { collection: "accommodations" | "transports"; id: string };
  createdAt: number;
  updatedAt: number;
};

/** A named group on a board, such as a candidate city. */
export type BoardPlace = {
  id: string;
  name: string;
  /** The airport or city code the user chose for flights there. */
  airportCode?: string;
};

/** The airport flights usually start from, set in Settings. */
export type HomeAirport = {
  /** IATA airport or city code, e.g. `LGW` or `LON`. */
  code: string;
  /** The place to show in the search's From field, e.g. "London". */
  label: string;
};

export const BOARD_MAX_PLACES = 12;

/** An open travel question that collects saved items, e.g. "Where to in May?". */
export type BoardDocument = {
  id: string;
  name: string;
  description?: string;
  /** Same palette as trip banner colours. */
  color?: string;
  travellers?: number;
  nights?: number;
  budgetPerPerson?: number;
  currency?: Currency;
  /** Starting point, as trips have. */
  origin?: string;
  /** Display order. */
  places: BoardPlace[];
  leadingPlaceId?: string;
  /** The trip the board was planned as. */
  tripId?: string;
  /** Key of the route the user marked as their favourite. */
  favouriteRouteKey?: string;
  createdAt: number;
  updatedAt: number;
};

export type DateFormat = "MM/dd/yyyy" | "dd/MM/yyyy" | "yyyy-MM-dd";

export const TRIP_START_LOCATION_MAX_LENGTH = 200;

export const dateFormats: DateFormat[] = [
  "MM/dd/yyyy",
  "dd/MM/yyyy",
  "yyyy-MM-dd",
];

export type UserSettingsDocument = {
  id: string;
  defaultCurrency: string;
  language: string;
  timezone: string;
  dateFormat: DateFormat;
  analyticsConsent?: boolean;
  cookiesConsent?: boolean;
  /** Set once boards have been made for trips that had saved items. */
  boardsBackfilled?: boolean;
  homeAirport?: HomeAirport;
};

/** Derived route keys join one key per part, so they can be long. */
export const ROUTE_KEY_MAX_LENGTH = 4000;

// RxDB Schemas
export const tripSchema: RxJsonSchema<TripDocument> = {
  version: 5,
  primaryKey: "id",
  type: "object",
  properties: {
    id: {
      type: "string",
      maxLength: 100,
    },
    name: {
      type: "string",
    },
    budget: {
      type: "number",
      multipleOf: 0.01,
      minimum: 0,
      maximum: 100000000,
    },
    startDate: {
      type: "string",
      maxLength: 10,
      pattern: "^\\d{4}-\\d{2}-\\d{2}$",
    },
    startLocation: {
      type: "string",
      maxLength: TRIP_START_LOCATION_MAX_LENGTH,
    },
    bannerColor: {
      type: "string",
      maxLength: 30,
    },
    favouriteRouteKey: { type: "string", maxLength: ROUTE_KEY_MAX_LENGTH },
    createdAt: {
      type: "number",
      multipleOf: 1,
      minimum: 0,
      maximum: 8640000000000000,
    },
    updatedAt: {
      type: "number",
      multipleOf: 1,
      minimum: 0,
      maximum: 8640000000000000,
    },
  },
  required: ["id", "name", "createdAt", "updatedAt"],
  indexes: ["createdAt"],
};

export const stopSchema: RxJsonSchema<StopDocument> = {
  version: 1,
  primaryKey: "id",
  type: "object",
  properties: {
    id: {
      type: "string",
      maxLength: 100,
    },
    name: {
      type: "string",
    },
    tripId: {
      type: "string",
      maxLength: 100,
      ref: "trips",
    },
    createdAt: {
      type: "number",
      multipleOf: 1,
      minimum: 0,
      maximum: 8640000000000000,
    },
    updatedAt: {
      type: "number",
      multipleOf: 1,
      minimum: 0,
      maximum: 8640000000000000,
    },
  },
  required: ["id", "name", "tripId", "createdAt", "updatedAt"],
  indexes: ["tripId"],
};

export const accommodationSchema: RxJsonSchema<AccommodationDocument> = {
  version: 1,
  primaryKey: "id",
  type: "object",
  properties: {
    id: {
      type: "string",
      maxLength: 100,
    },
    name: {
      type: "string",
    },
    price: {
      type: "number",
      multipleOf: 0.01,
      minimum: 0,
      maximum: 1000000,
    },
    currency: {
      type: "string",
      enum: allCurrencyCodes,
    },
    checkIn: {
      type: "string",
      maxLength: 100,
    },
    checkOut: {
      type: "string",
      maxLength: 100,
    },
    timezone: {
      type: "string",
      maxLength: 100,
    },
    stopId: {
      type: "string",
      maxLength: 100,
      ref: "stops",
    },
    createdAt: {
      type: "number",
      multipleOf: 1,
      minimum: 0,
      maximum: 8640000000000000,
    },
    updatedAt: {
      type: "number",
      multipleOf: 1,
      minimum: 0,
      maximum: 8640000000000000,
    },
  },
  required: [
    "id",
    "name",
    "price",
    "currency",
    "checkIn",
    "checkOut",
    "stopId",
    "createdAt",
    "updatedAt",
  ],
  indexes: ["stopId", "checkIn"],
};

export const transportSchema: RxJsonSchema<TransportDocument> = {
  version: 2,
  primaryKey: "id",
  type: "object",
  properties: {
    id: {
      type: "string",
      maxLength: 100,
    },
    name: {
      type: "string",
    },
    type: {
      type: "string",
      enum: TransportType,
    },
    price: {
      type: "number",
      multipleOf: 0.01,
      minimum: 0,
      maximum: 1000000,
    },
    currency: {
      type: "string",
      enum: allCurrencyCodes,
    },
    departureDateTime: {
      type: "string",
      maxLength: 20,
    },
    arrivalDateTime: {
      type: "string",
      maxLength: 20,
    },
    timezone: {
      type: "string",
      maxLength: 100,
    },
    stopId: {
      type: "string",
      maxLength: 100,
      ref: "stops",
    },
    createdAt: {
      type: "number",
      multipleOf: 1,
      minimum: 0,
      maximum: 8640000000000000,
    },
    updatedAt: {
      type: "number",
      multipleOf: 1,
      minimum: 0,
      maximum: 8640000000000000,
    },
  },
  required: [
    "id",
    "name",
    "type",
    "price",
    "currency",
    "departureDateTime",
    "stopId",
    "createdAt",
    "updatedAt",
  ],
  indexes: ["stopId", "departureDateTime"],
};

export const expenseSchema: RxJsonSchema<ExpenseDocument> = {
  version: 0,
  primaryKey: "id",
  type: "object",
  properties: {
    id: {
      type: "string",
      maxLength: 100,
    },
    tripId: {
      type: "string",
      maxLength: 100,
      ref: "trips",
    },
    category: {
      type: "string",
      enum: ["food", "activity", "shopping", "other"],
    },
    description: {
      type: "string",
      maxLength: 300,
    },
    price: {
      type: "number",
      multipleOf: 0.01,
      minimum: 0,
      maximum: 1000000,
    },
    currency: {
      type: "string",
      enum: allCurrencyCodes,
    },
    createdAt: {
      type: "number",
      multipleOf: 1,
      minimum: 0,
      maximum: 8640000000000000,
    },
    updatedAt: {
      type: "number",
      multipleOf: 1,
      minimum: 0,
      maximum: 8640000000000000,
    },
    name: {
      type: "string",
      maxLength: 200,
    },
    date: {
      type: "string",
      maxLength: 100,
    },
    stopId: {
      type: "string",
      maxLength: 100,
      ref: "stops",
    },
  },
  required: [
    "id",
    "tripId",
    "stopId",
    "name",
    "price",
    "currency",
    "createdAt",
    "updatedAt",
  ],
  indexes: ["tripId"],
};

const flightLegSchema = {
  type: "object",
  properties: {
    fromPlace: { type: "string", maxLength: 100 },
    toPlace: { type: "string", maxLength: 100 },
    from: { type: "string", minLength: 3, maxLength: 3 },
    to: { type: "string", minLength: 3, maxLength: 3 },
    depart: { type: "string", maxLength: 20 },
    departZone: { type: "string", maxLength: 64 },
    arrive: { type: "string", maxLength: 20 },
    arriveZone: { type: "string", maxLength: 64 },
    stops: { type: "integer", minimum: 0, maximum: 9 },
  },
} as const;

export const savedItemSchema: RxJsonSchema<SavedItemDocument> = {
  version: 2,
  primaryKey: "id",
  type: "object",
  properties: {
    id: { type: "string", maxLength: 100 },
    tripId: { type: "string", maxLength: 100, ref: "trips" },
    boardId: { type: "string", maxLength: 100, ref: "boards" },
    placeId: { type: "string", maxLength: 100 },
    placePinned: { type: "boolean" },
    kind: { type: "string", enum: [...SAVED_ITEM_KINDS] },
    status: { type: "string", enum: [...SAVED_ITEM_STATUSES] },
    url: { type: "string", maxLength: 2000 },
    platform: { type: "string", maxLength: 200 },
    name: { type: "string", maxLength: 200 },
    notes: { type: "string", maxLength: 2000 },
    price: {
      type: "number",
      multipleOf: 0.01,
      minimum: 0,
      maximum: 1000000,
    },
    currency: { type: "string", enum: allCurrencyCodes },
    priceBasis: { type: "string", enum: [...SAVED_ITEM_PRICE_BASES] },
    startDate: { type: "string", maxLength: 20 },
    endDate: { type: "string", maxLength: 20 },
    flight: {
      type: "object",
      properties: { outbound: flightLegSchema, return: flightLegSchema },
      required: ["outbound"],
    },
    bookedRef: {
      type: "object",
      properties: {
        collection: {
          type: "string",
          enum: ["accommodations", "transports"],
        },
        id: { type: "string", maxLength: 100 },
      },
      required: ["collection", "id"],
    },
    createdAt: {
      type: "number",
      multipleOf: 1,
      minimum: 0,
      maximum: 8640000000000000,
    },
    updatedAt: {
      type: "number",
      multipleOf: 1,
      minimum: 0,
      maximum: 8640000000000000,
    },
  },
  required: ["id", "kind", "status", "createdAt", "updatedAt"],
  // Dexie storage can't index optional fields, so trip and board lookups
  // scan the (small, local) collection.
  indexes: ["createdAt"],
};

const timestamp = {
  type: "number",
  multipleOf: 1,
  minimum: 0,
  maximum: 8640000000000000,
} as const;

export const boardSchema: RxJsonSchema<BoardDocument> = {
  version: 2,
  primaryKey: "id",
  type: "object",
  properties: {
    id: { type: "string", maxLength: 100 },
    name: { type: "string", maxLength: 200 },
    description: { type: "string", maxLength: 2000 },
    color: { type: "string", maxLength: 30 },
    travellers: { type: "integer", minimum: 1, maximum: 50 },
    nights: { type: "integer", minimum: 1, maximum: 365 },
    budgetPerPerson: {
      type: "number",
      multipleOf: 0.01,
      minimum: 0,
      maximum: 100000000,
    },
    currency: { type: "string", enum: allCurrencyCodes },
    origin: { type: "string", maxLength: TRIP_START_LOCATION_MAX_LENGTH },
    places: {
      type: "array",
      maxItems: BOARD_MAX_PLACES,
      items: {
        type: "object",
        properties: {
          id: { type: "string", maxLength: 100 },
          name: { type: "string", maxLength: 100 },
          airportCode: { type: "string", minLength: 3, maxLength: 3 },
        },
        required: ["id", "name"],
      },
    },
    leadingPlaceId: { type: "string", maxLength: 100 },
    tripId: { type: "string", maxLength: 100, ref: "trips" },
    favouriteRouteKey: { type: "string", maxLength: ROUTE_KEY_MAX_LENGTH },
    createdAt: timestamp,
    updatedAt: timestamp,
  },
  required: ["id", "name", "places", "createdAt", "updatedAt"],
  indexes: ["updatedAt"],
};

// RxDocument types
export type TripDocMethods = Record<string, never>;
export type TripDocumentType = RxDocument<TripDocument, TripDocMethods>;

export type StopDocMethods = Record<string, never>;
export type StopDocumentType = RxDocument<StopDocument, StopDocMethods>;

export type AccommodationDocMethods = Record<string, never>;
export type AccommodationDocumentType = RxDocument<
  AccommodationDocument,
  AccommodationDocMethods
>;

export type TransportDocMethods = Record<string, never>;
export type TransportDocumentType = RxDocument<
  TransportDocument,
  TransportDocMethods
>;

export type ExpenseDocMethods = Record<string, never>;
export type ExpenseDocumentType = RxDocument<ExpenseDocument, ExpenseDocMethods>;

export type SavedItemDocMethods = Record<string, never>;
export type SavedItemDocumentType = RxDocument<
  SavedItemDocument,
  SavedItemDocMethods
>;

// RxCollection types
export type TripCollectionMethods = Record<string, never>;
export type TripCollection = RxCollection<
  TripDocument,
  TripDocMethods,
  TripCollectionMethods
>;

export type StopCollectionMethods = Record<string, never>;
export type StopCollection = RxCollection<
  StopDocument,
  StopDocMethods,
  StopCollectionMethods
>;

export type AccommodationCollectionMethods = Record<string, never>;
export type AccommodationCollection = RxCollection<
  AccommodationDocument,
  AccommodationDocMethods,
  AccommodationCollectionMethods
>;

export type TransportCollectionMethods = Record<string, never>;
export type TransportCollection = RxCollection<
  TransportDocument,
  TransportDocMethods,
  TransportCollectionMethods
>;

export type ExpenseCollectionMethods = Record<string, never>;
export type ExpenseCollection = RxCollection<
  ExpenseDocument,
  ExpenseDocMethods,
  ExpenseCollectionMethods
>;

export type BoardDocMethods = Record<string, never>;
export type BoardDocumentType = RxDocument<BoardDocument, BoardDocMethods>;
export type BoardCollection = RxCollection<
  BoardDocument,
  BoardDocMethods,
  Record<string, never>
>;

export type SavedItemCollectionMethods = Record<string, never>;
export type SavedItemCollection = RxCollection<
  SavedItemDocument,
  SavedItemDocMethods,
  SavedItemCollectionMethods
>;

export const USER_SETTINGS_ID = "user-settings";

export const userSettingsSchema: RxJsonSchema<UserSettingsDocument> = {
  version: 5,
  primaryKey: "id",
  type: "object",
  properties: {
    id: {
      type: "string",
      maxLength: 100,
    },
    defaultCurrency: {
      type: "string",
      enum: allCurrencyCodes,
    },
    language: {
      type: "string",
      maxLength: 10,
    },
    timezone: {
      type: "string",
      maxLength: 100,
    },
    dateFormat: {
      type: "string",
      enum: dateFormats,
    },
    analyticsConsent: {
      type: "boolean",
    },
    cookiesConsent: {
      type: "boolean",
    },
    boardsBackfilled: {
      type: "boolean",
    },
    homeAirport: {
      type: "object",
      properties: {
        code: { type: "string", minLength: 3, maxLength: 3 },
        label: { type: "string", maxLength: 100 },
      },
      required: ["code", "label"],
    },
  },
  required: ["id", "defaultCurrency", "language", "timezone", "dateFormat"],
};

export type UserSettingsDocMethods = Record<string, never>;
export type UserSettingsDocumentType = RxDocument<
  UserSettingsDocument,
  UserSettingsDocMethods
>;

export type UserSettingsCollectionMethods = Record<string, never>;
export type UserSettingsCollection = RxCollection<
  UserSettingsDocument,
  UserSettingsDocMethods,
  UserSettingsCollectionMethods
>;
