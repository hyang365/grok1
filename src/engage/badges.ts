// Travel stats and badges, worked out from the places someone has been. Same math for you (Profile)
// and for friends (friends leaderboard), so nothing extra is stored.

import { COUNTRY_BY_ISO, lookupPlace } from "../data";
import { continentsOf } from "../logic";
import { HARVARD_ID } from "../fun/harvard";
import { stateOf } from "../usStates";

/** Countries in the world (UN members plus observers), for "% of the world". */
export const WORLD_COUNTRIES = 195;

export type Stats = { places: number; countries: Set<string>; states: Set<string>; continents: Set<string> };

export function travelStats(placeIds: Iterable<string>): Stats {
  const stats: Stats = { places: 0, countries: new Set(), states: new Set(), continents: new Set() };
  for (const id of placeIds) {
    const place = lookupPlace(id);
    if (!place) continue;
    stats.places += 1;
    stats.countries.add(place.iso);
    const st = stateOf(place);
    if (st) stats.states.add(st);
    const country = COUNTRY_BY_ISO.get(place.iso);
    for (const c of continentsOf(country ?? place)) stats.continents.add(c);
  }
  return stats;
}

export type Badge = { id: string; icon: string; name: string; how: string; earned: boolean; progress?: [number, number] };

type Extra = { reviews?: number; trips?: number; bucket?: number; friends?: number };

/** Badges, earned or not, with progress toward the ones still to get. */
export function badgesFor(placeIds: Iterable<string>, extra: Extra = {}): Badge[] {
  const ids = [...placeIds];
  const s = travelStats(ids);
  const count = (n: number, goal: number): [number, number] => [Math.min(n, goal), goal];
  const list: Omit<Badge, "earned">[] = [
    { id: "first", icon: "📍", name: "First pin", how: "Log a place you've been", progress: count(s.places, 1) },
    { id: "places10", icon: "🧭", name: "Explorer", how: "Be in 10 places", progress: count(s.places, 10) },
    { id: "places25", icon: "🗺️", name: "Cartographer", how: "Be in 25 places", progress: count(s.places, 25) },
    { id: "places50", icon: "🌍", name: "Globetrotter", how: "Be in 50 places", progress: count(s.places, 50) },
    { id: "countries5", icon: "🛂", name: "Passport stamps", how: "Visit 5 countries", progress: count(s.countries.size, 5) },
    { id: "countries10", icon: "✈️", name: "Frequent flyer", how: "Visit 10 countries", progress: count(s.countries.size, 10) },
    { id: "countries25", icon: "🌐", name: "World citizen", how: "Visit 25 countries", progress: count(s.countries.size, 25) },
    { id: "continents3", icon: "🧳", name: "Three continents", how: "Visit 3 continents", progress: count(s.continents.size, 3) },
    { id: "continents5", icon: "🏆", name: "Five continents", how: "Visit 5 continents", progress: count(s.continents.size, 5) },
    { id: "states10", icon: "🇺🇸", name: "Road tripper", how: "Visit 10 U.S. states", progress: count(s.states.size, 10) },
    { id: "states25", icon: "🛣️", name: "Coast to coast", how: "Visit 25 U.S. states", progress: count(s.states.size, 25) },
    { id: "reviewer", icon: "✍️", name: "Reviewer", how: "Rate 5 places or programs", progress: count(extra.reviews ?? 0, 5) },
    { id: "planner", icon: "🗓️", name: "Planner", how: "Plan 3 trips", progress: count(extra.trips ?? 0, 3) },
    { id: "dreamer", icon: "⭐", name: "Dreamer", how: "Put 5 places on your bucket list", progress: count(extra.bucket ?? 0, 5) },
    { id: "crew", icon: "👯", name: "Travel crew", how: "Add 3 friends", progress: count(extra.friends ?? 0, 3) },
    { id: "harvard", icon: "🐶", name: "Enemy territory", how: "Go to Harvard and come back", progress: count(ids.includes(HARVARD_ID) ? 1 : 0, 1) },
  ];
  return list.map((b) => ({ ...b, earned: Boolean(b.progress && b.progress[0] >= b.progress[1]) }));
}

/** Badges that only depend on places (what we can work out for friends). */
export function placeBadges(placeIds: Iterable<string>): Badge[] {
  const placeOnly = new Set(["first", "places10", "places25", "places50", "countries5", "countries10", "countries25", "continents3", "continents5", "states10", "states25", "harvard"]);
  return badgesFor(placeIds).filter((b) => placeOnly.has(b.id));
}

/** 🇫🇷 from "FR". */
export function flagOf(iso: string): string {
  if (!/^[A-Z]{2}$/.test(iso) || iso === "XK") return iso === "XK" ? "🇽🇰" : "🏳️";
  return String.fromCodePoint(...[...iso].map((c) => 0x1f1a5 + c.charCodeAt(0)));
}
