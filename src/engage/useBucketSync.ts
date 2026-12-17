// Keeps your bucket list in your account (so friends with the same places can find each other),
// merging what's in this browser with what's saved.

import { useEffect, useRef, useState } from "react";
import { supabase } from "../reviews/backend";
import { useReviewStore } from "../reviews/store";
import { useTripTable } from "../store";

type Row = { kind: "place" | "program"; target_id: string; created_at: string };
const keyOf = (kind: string, id: string) => `${kind}:${id}`;

export function useBucketSync() {
  const { state, dispatch } = useTripTable();
  const { session, shared } = useReviewStore();
  const uid = shared && session?.email ? session.userId : null;
  const remote = useRef<Set<string> | null>(null);
  const forUser = useRef<string | null>(null);
  const [loaded, setLoaded] = useState(0);

  // On sign-in: pull saved items in, and push items only in this browser up.
  useEffect(() => {
    remote.current = null;
    forUser.current = uid;
    if (!uid || !supabase) return;
    let alive = true;
    void (async () => {
      const { data, error } = await supabase!.from("bucket_items").select("kind,target_id,created_at").eq("user_id", uid).limit(500);
      if (!alive || error || !Array.isArray(data)) return;
      const rows = data as Row[];
      remote.current = new Set(rows.map((r) => keyOf(r.kind, r.target_id)));
      dispatch({ type: "mergeBucket", items: rows.map((r) => ({ kind: r.kind, targetId: r.target_id, addedAt: r.created_at })) });
      setLoaded((n) => n + 1); // push anything only in this browser, even if nothing new came down
    })();
    return () => {
      alive = false;
    };
  }, [uid, dispatch]);

  // After that: mirror adds and removals.
  const localKey = state.bucket.map((b) => keyOf(b.kind, b.targetId)).sort().join("|");
  useEffect(() => {
    const saved = remote.current;
    if (!uid || !supabase || !saved || forUser.current !== uid) return;
    const local = new Map(state.bucket.map((b) => [keyOf(b.kind, b.targetId), b]));
    const adds = [...local.values()].filter((b) => !saved.has(keyOf(b.kind, b.targetId)));
    const removes = [...saved].filter((k) => !local.has(k));
    if (!adds.length && !removes.length) return;
    remote.current = new Set(local.keys());
    void (async () => {
      if (adds.length) await supabase!.from("bucket_items").upsert(adds.map((b) => ({ kind: b.kind, target_id: b.targetId })), { onConflict: "user_id,kind,target_id", ignoreDuplicates: true });
      for (const k of removes) {
        const [kind, ...rest] = k.split(":");
        await supabase!.from("bucket_items").delete().eq("user_id", uid).eq("kind", kind).eq("target_id", rest.join(":"));
      }
    })();
  }, [localKey, uid, loaded]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Friends' bucket lists (accepted friends only; the database enforces that). */
export async function friendsBuckets(friendIds: string[]): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>();
  if (!supabase || !friendIds.length) return out;
  const { data, error } = await supabase.from("bucket_items").select("user_id,kind,target_id").in("user_id", friendIds).limit(2000);
  if (error || !Array.isArray(data)) return out;
  for (const r of data as { user_id: string; kind: string; target_id: string }[]) {
    const k = keyOf(r.kind, r.target_id);
    out.set(k, [...(out.get(k) ?? []), r.user_id]);
  }
  return out;
}
