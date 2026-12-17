// On a place: "Been there" (one tap), and which friends have been there or have it on their
// bucket list, so you know who to ask and who to go with.

import { useEffect, useSyncExternalStore } from "react";
import { supabase } from "../reviews/backend";
import { reviews, useReviewStore } from "../reviews/store";
import { useFriends, useTripTable } from "../store";
import { friendsBuckets } from "./useBucketSync";
import { beenTo, useVisits, visits } from "./visits";

export function BeenThereButton({ placeId, name }: { placeId: string; name: string }) {
  const { state, dispatch } = useTripTable();
  const { places } = useVisits();
  const been = beenTo(state.trips, places).has(placeId);
  const fromTrip = been && !places.has(placeId);
  return (
    <button
      type="button"
      className={been ? "pf-star been on" : "pf-star been"}
      aria-pressed={been}
      disabled={fromTrip}
      title={fromTrip ? "You have a past trip here" : been ? "Remove from places you've been" : "Log that you've been here"}
      onClick={async () => {
        const err = await visits.toggle(placeId);
        dispatch({ type: "toast", message: err ?? (visits.has(placeId) ? `${name} added to places you've been` : `${name} removed from places you've been`) });
      }}
    >
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
        <circle cx="12" cy="12" r="9" fill={been ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.6" />
        <path d="M7.8 12.3l2.8 2.8 5.6-5.8" fill="none" stroke={been ? "#fff" : "currentColor"} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span>{been ? "Been there" : "I've been here"}</span>
    </button>
  );
}

// Friends' places and bucket lists, loaded once per sign-in and refreshed every few minutes.
type Snap = { places: Map<string, string[]>; bucket: Map<string, string[]>; at: number };
let snap: Snap = { places: new Map(), bucket: new Map(), at: 0 };
const listeners = new Set<() => void>();
let loading = false;
let forUser: string | null = null;

async function load(friendIds: string[]) {
  if (!supabase || loading) return;
  loading = true;
  const [board, bucket] = await Promise.all([supabase.rpc("friends_leaderboard"), friendsBuckets(friendIds)]);
  loading = false;
  const places = new Map<string, string[]>();
  if (!board.error && Array.isArray(board.data)) {
    for (const r of board.data as { user_id: string; places: string[]; me: boolean }[]) {
      if (r.me) continue;
      for (const p of r.places) places.set(p, [...(places.get(p) ?? []), r.user_id]);
    }
  }
  snap = { places, bucket, at: Date.now() };
  listeners.forEach((fn) => fn());
}
reviews.subscribe(() => {
  const uid = reviews.get().session?.userId ?? null;
  if (uid !== forUser) {
    forUser = uid;
    snap = { places: new Map(), bucket: new Map(), at: 0 };
    listeners.forEach((fn) => fn());
  }
});
const store = {
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  get: () => snap,
};

export function useFriendsTravel() {
  const friends = useFriends();
  const { session } = useReviewStore();
  const data = useSyncExternalStore(store.subscribe, store.get, store.get);
  const key = friends.map((f) => f.netid).sort().join(",");
  useEffect(() => {
    if (!session?.email || !key) return;
    if (Date.now() - snap.at > 5 * 60_000) void load(key.split(","));
  }, [session?.email, key]);
  return { data, friends };
}

/** "Ann has been here · Ben wants to go too" under a place. */
export function FriendsHere({ kind, targetId }: { kind: "place" | "program"; targetId: string }) {
  const { data, friends } = useFriendsTravel();
  const name = (id: string) => friends.find((f) => f.netid === id)?.name.split(" ")[0];
  const been = kind === "place" ? (data.places.get(targetId) ?? []).map(name).filter(Boolean) : [];
  const want = (data.bucket.get(`${kind}:${targetId}`) ?? []).map(name).filter(Boolean);
  if (!been.length && !want.length) return null;
  const list = (xs: (string | undefined)[]) => (xs.length <= 2 ? xs.join(" and ") : `${xs.slice(0, 2).join(", ")} and ${xs.length - 2} more`);
  return (
    <p className="friends-here">
      {been.length ? (
        <span>
          <b>{list(been)}</b> {been.length === 1 ? "has" : "have"} been here. Ask for tips.
        </span>
      ) : null}
      {want.length ? (
        <span>
          <b>{list(want)}</b> {want.length === 1 ? "wants" : "want"} to go too. Plan it together?
        </span>
      ) : null}
    </p>
  );
}
