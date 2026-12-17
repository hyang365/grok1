// Leaderboard: the 15 Yale students who have been to the most different places, counted from trips
// that have ended (Trip history). Signed-in Yale students only. Anyone can leave it in one click.

import { useCallback, useEffect, useState } from "react";
import { supabase } from "../reviews/backend";
import { useReviewStore } from "../reviews/store";
import { useTripTable } from "../store";
import "./leaderboard.css";

type Row = { rank: number; name: string; college: string | null; class_year: string | null; places: number; me: boolean };

const MEDAL = ["🥇", "🥈", "🥉"];

export function Leaderboard() {
  const { dispatch } = useTripTable();
  const { session } = useReviewStore();
  const signedIn = Boolean(session?.email);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState(false);
  const [listed, setListed] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!supabase || !signedIn) return;
    const [board, mine] = await Promise.all([
      supabase.rpc("leaderboard"),
      supabase.from("profiles").select("on_leaderboard").eq("id", session!.userId).maybeSingle(),
    ]);
    if (board.error || !Array.isArray(board.data)) {
      setError(true);
      return;
    }
    setError(false);
    setRows(board.data as Row[]);
    if (!mine.error && mine.data) setListed(Boolean((mine.data as { on_leaderboard: boolean }).on_leaderboard));
  }, [signedIn, session]);

  useEffect(() => {
    void load();
    // Fresh numbers whenever you come back to the tab.
    const onFocus = () => document.visibilityState === "visible" && void load();
    document.addEventListener("visibilitychange", onFocus);
    return () => document.removeEventListener("visibilitychange", onFocus);
  }, [load]);

  const setVisibility = async (on: boolean) => {
    if (!supabase || !session) return;
    setSaving(true);
    const { error: e } = await supabase.from("profiles").update({ on_leaderboard: on }).eq("id", session.userId);
    setSaving(false);
    if (e) {
      dispatch({ type: "toast", message: "Couldn't save that. Try again." });
      return;
    }
    setListed(on);
    dispatch({ type: "toast", message: on ? "You're on the leaderboard" : "You're hidden from the leaderboard" });
    void load();
  };

  const top = (rows ?? []).filter((r) => r.rank <= 15);
  const meRow = rows?.find((r) => r.me);
  const meOutside = meRow && meRow.rank > 15;

  return (
    <div className="lb-page">
      <header className="lb-head">
        <h1>Leaderboard</h1>
        <p className="lede">The Yale students who have been to the most different places, counted from trips in their trip history.</p>
      </header>

      {!signedIn ? (
        <p className="lb-empty">Sign in with your Yale account to see the leaderboard.</p>
      ) : error ? (
        <p className="lb-empty">
          Couldn't load the leaderboard.{" "}
          <button type="button" className="textlink" onClick={() => void load()}>
            Try again
          </button>
        </p>
      ) : rows === null ? (
        <ol className="lb-list" aria-busy="true">
          {Array.from({ length: 5 }, (_, i) => (
            <li key={i} className="lb-row lb-skeleton" />
          ))}
        </ol>
      ) : top.length === 0 ? (
        <div className="lb-empty">
          <p>Nobody has logged a past trip yet. Be the first on the board.</p>
          <button type="button" className="primary" onClick={() => dispatch({ type: "openProfile", tab: "history" })}>
            Log places you've been
          </button>
        </div>
      ) : (
        <ol className="lb-list">
          {top.map((r) => (
            <LbRow key={`${r.rank}-${r.name}`} row={r} hidden={r.me && listed === false} />
          ))}
          {meOutside ? (
            <>
              <li className="lb-gap" aria-hidden="true">
                ⋯
              </li>
              <LbRow row={meRow} hidden={listed === false} />
            </>
          ) : null}
        </ol>
      )}

      {signedIn ? (
        <footer className="lb-foot">
          <p className="fine">
            Places count once each, however many times you went. Only names and totals are shown, never where you went. Add past trips in{" "}
            <button type="button" className="textlink" onClick={() => dispatch({ type: "openProfile", tab: "history" })}>
              Trip history
            </button>
            .
          </p>
          {listed !== null ? (
            <label className="check">
              <input type="checkbox" checked={listed} disabled={saving} onChange={(e) => void setVisibility(e.target.checked)} /> Show me on the leaderboard
            </label>
          ) : null}
        </footer>
      ) : null}
    </div>
  );
}

function LbRow({ row, hidden }: { row: Row; hidden: boolean }) {
  const detail = [row.college, row.class_year ? `'${row.class_year.slice(-2)}` : null].filter(Boolean).join(" ");
  return (
    <li className={row.me ? "lb-row me" : "lb-row"}>
      <span className="lb-rank" aria-label={`Rank ${row.rank}`}>
        {MEDAL[row.rank - 1] ?? row.rank}
      </span>
      <span className="lb-who">
        <b>{row.name}</b>
        {row.me ? <span className="lb-you">{hidden ? "You · hidden, only you see this" : "You"}</span> : null}
        {detail ? <small>{detail}</small> : null}
      </span>
      <span className="lb-count">
        <b>{row.places}</b>
        <small>{row.places === 1 ? "place" : "places"}</small>
      </span>
    </li>
  );
}
