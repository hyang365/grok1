// "Been there": places you've been, logged in one tap. Signed in, they're saved to your account
// (friends can see them, for the friends leaderboard); as a guest they stay in this browser and move
// to your account when you sign in. Trips that have ended count too (see beenTo).

import { useSyncExternalStore } from "react";
import { supabase } from "../reviews/backend";
import { reviews } from "../reviews/store";
import type { Trip } from "../types";

const LOCAL = "triptable-visits";
type Snap = { places: Set<string>; version: number };
let snap: Snap = { places: new Set(readLocal()), version: 0 };
const listeners = new Set<() => void>();
let uid: string | null = null;

function readLocal(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(LOCAL) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 2000) : [];
  } catch {
    return [];
  }
}
function writeLocal(ids: string[]) {
  try {
    if (ids.length) localStorage.setItem(LOCAL, JSON.stringify(ids));
    else localStorage.removeItem(LOCAL);
  } catch {
    /* storage blocked */
  }
}
function emit(places: Set<string>) {
  snap = { places, version: snap.version + 1 };
  listeners.forEach((fn) => fn());
}

async function load(user: string) {
  if (!supabase) return;
  // Bring over anything logged as a guest.
  const guest = readLocal();
  if (guest.length) {
    const { error } = await supabase.from("visits").upsert(guest.map((place_id) => ({ place_id })), { onConflict: "user_id,place_id", ignoreDuplicates: true });
    if (!error) writeLocal([]);
  }
  const { data, error } = await supabase.from("visits").select("place_id").eq("user_id", user).limit(2000);
  if (error || uid !== user) return;
  const next = new Set((data as { place_id: string }[]).map((r) => r.place_id));
  if (next.size === snap.places.size && [...next].every((p) => snap.places.has(p))) return;
  emit(next);
}

reviews.subscribe(() => {
  const s = reviews.get();
  const next = s.shared && s.session?.email ? s.session.userId : null;
  if (next === uid) return;
  uid = next;
  if (uid) void load(uid);
  else emit(new Set(readLocal()));
});

export const visits = {
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  get: () => snap,
  has: (placeId: string) => snap.places.has(placeId),

  /** Log or un-log a place. Shows right away; undone if the server says no. Returns an error, if any. */
  async toggle(placeId: string): Promise<string | null> {
    const had = snap.places.has(placeId);
    const next = new Set(snap.places);
    if (had) next.delete(placeId);
    else next.add(placeId);
    emit(next);
    if (!uid || !supabase) {
      writeLocal([...next]);
      return null;
    }
    const { error } = had
      ? await supabase.from("visits").delete().eq("user_id", uid).eq("place_id", placeId)
      : await supabase.from("visits").insert({ place_id: placeId });
    if (error) {
      const back = new Set(snap.places);
      if (had) back.add(placeId);
      else back.delete(placeId);
      emit(back);
      return error.code === "P0001" ? error.message : "Couldn't save that. Try again.";
    }
    return null;
  },
};

export function useVisits(): Snap {
  return useSyncExternalStore(visits.subscribe, visits.get, visits.get);
}

/** Every place you've been: logged with "Been there", or a trip there that has ended. */
export function beenTo(trips: Trip[], logged: Set<string>, today = new Date().toISOString().slice(0, 10)): Set<string> {
  const out = new Set(logged);
  for (const t of trips) if (t.end < today) out.add(t.placeId);
  return out;
}
