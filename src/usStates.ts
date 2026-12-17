// U.S. places' states, worked out from each place's coordinates and the map's state borders.
// Used to label places "Austin, TX" on the map and "City · Texas" in lists.

import type { Place } from "./types";

const STATE_OF: Record<string, string> = {
  acadia: "ME",
  adirondacks: "NY",
  anchorage: "AK",
  antelope: "AZ",
  arches: "UT",
  asheville: "NC",
  aspen: "CO",
  atlanta: "GA",
  austin: "TX",
  baltimore: "MD",
  bigsur: "CA",
  block: "RI",
  boston: "MA",
  brycecanyon: "UT",
  burlington: "VT",
  capecod: "MA",
  charleston: "SC",
  chicago: "IL",
  dallas: "TX",
  dc: "DC",
  deathvalley: "CA",
  denali: "AK",
  denver: "CO",
  everglades: "FL",
  glacier: "MT",
  grandcanyon: "AZ",
  grandteton: "WY",
  harvard: "MA",
  hawaiivolcanoes: "HI",
  "hilton-head": "SC",
  honolulu: "HI",
  houston: "TX",
  hudson: "NY",
  joshuatree: "CA",
  kauai: "HI",
  keywest: "FL",
  la: "CA",
  lasvegas: "NV",
  mackinac: "MI",
  marfa: "TX",
  marthasvineyard: "MA",
  maui: "HI",
  memphis: "TN",
  miami: "FL",
  minneapolis: "MN",
  montauk: "NY",
  monumentvalley: "AZ",
  nantucket: "MA",
  napa: "CA",
  nashville: "TN",
  newport: "RI",
  niagara: "NY",
  nola: "LA",
  nyc: "NY",
  olympic: "WA",
  orlando: "FL",
  outerbanks: "NC",
  "palm-springs": "CA",
  "park-city": "UT",
  philly: "PA",
  "phoenix-scottsdale": "AZ",
  pittsburgh: "PA",
  portlandme: "ME",
  portlandor: "OR",
  providence: "RI",
  rainier: "WA",
  rockymountain: "CO",
  rushmore: "SD",
  saltlake: "UT",
  salvation: "CA",
  sanantonio: "TX",
  sandiego: "CA",
  "santa-barbara": "CA",
  santafe: "NM",
  savannah: "GA",
  seattle: "WA",
  sedona: "AZ",
  sequoia: "CA",
  sf: "CA",
  shenandoah: "VA",
  smokies: "TN",
  "st-augustine": "FL",
  tahoe: "CA",
  "tampa-st-pete": "FL",
  wave: "AZ",
  whitemountains: "NH",
  whitesands: "NM",
  yellowstone: "WY",
  yosemite: "CA",
  zion: "UT",
};

export const STATE_NAME: Record<string, string> = {"AL": "Alabama", "AK": "Alaska", "AZ": "Arizona", "AR": "Arkansas", "CA": "California", "CO": "Colorado", "CT": "Connecticut", "DE": "Delaware", "DC": "District of Columbia", "FL": "Florida", "GA": "Georgia", "HI": "Hawaii", "ID": "Idaho", "IL": "Illinois", "IN": "Indiana", "IA": "Iowa", "KS": "Kansas", "KY": "Kentucky", "LA": "Louisiana", "ME": "Maine", "MD": "Maryland", "MA": "Massachusetts", "MI": "Michigan", "MN": "Minnesota", "MS": "Mississippi", "MO": "Missouri", "MT": "Montana", "NE": "Nebraska", "NV": "Nevada", "NH": "New Hampshire", "NJ": "New Jersey", "NM": "New Mexico", "NY": "New York", "NC": "North Carolina", "ND": "North Dakota", "OH": "Ohio", "OK": "Oklahoma", "OR": "Oregon", "PA": "Pennsylvania", "RI": "Rhode Island", "SC": "South Carolina", "SD": "South Dakota", "TN": "Tennessee", "TX": "Texas", "UT": "Utah", "VT": "Vermont", "VA": "Virginia", "WA": "Washington", "WV": "West Virginia", "WI": "Wisconsin", "WY": "Wyoming"};

/** "AZ" for a U.S. place, if known. */
export function stateOf(place: Place): string | undefined {
  return place.iso === "US" && place.kind === "spot" ? STATE_OF[place.id] : undefined;
}

/** The name to show on the map: "Austin, TX" for U.S. places, unless the name already says its state. */
export function placeLabel(place: Place): string {
  const st = stateOf(place);
  if (!st || place.name.includes(",")) return place.name;
  return place.id === "dc" ? "Washington, DC" : `${place.name}, ${st}`;
}

/** Where a place is, for a caption: its state in the U.S., its country elsewhere. */
export function placeWhere(place: Place, countryName?: string): string {
  const st = stateOf(place);
  if (st) return STATE_NAME[st] ?? st;
  return countryName ?? place.region;
}
