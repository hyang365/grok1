// Leaderboard: the 15 Yale students who have been to the most different places, counted from trips
// that have ended (Trip history). Signed-in Yale students only. Anyone can leave it in one click.

import { useCallback, useEffect, useState } from "react";
import { supabase } from "../reviews/backend";
import { useReviewStore } from "../reviews/store";
import { useTripTable } from "../store";
import { COUNTRY_BY_ISO, lookupPlace } from "../data";
import { flagOf, placeBadges, travelStats } from "../engage/badges";
import "./leaderboard.css";

type Row = { rank: number; name: string; college: string | null; class_year: string | null; places: number; me: boolean };

const MEDAL = ["🥇", "🥈", "🥉"];

type Board = "all" | "friends" | "colleges";

export function Leaderboard() {
  const { session } = useReviewStore();
  const [board, setBoard] = useState<Board>(() => (new URLSearchParams(location.search).get("board") as Board) || "all");
  const pick = (b: Board) => {
    setBoard(b);
    try {
      const q = new URLSearchParams(location.search);
      if (b === "all") q.delete("board");
      else q.set("board", b);
      history.replaceState(null, "", `${location.pathname}${q.toString() ? `?${q}` : ""}`);
    } catch {
      /* ignore */
    }
  };
  return (
    <div className="lb-page">
      <header className="lb-head">
        <h1>Leaderboard</h1>
        <div className="seg lb-tabs" role="tablist" aria-label="Leaderboard">
          {(
            [
              ["all", "All Yale"],
              ["friends", "Friends"],
              ["colleges", "Colleges"],
            ] as [Board, string][]
          ).map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={board === id} className={board === id ? "active" : ""} onClick={() => pick(id)}>
              {label}
            </button>
          ))}
        </div>
        <p className="lede">
          {board === "all"
            ? "The Yale students who have been to the most different places."
            : board === "friends"
              ? "You and your friends, by places you've been, with countries, continents and badges."
              : "Residential colleges, by places their students have been."}{" "}
          Places come from "Been there" and from trips that have ended.
        </p>
      </header>
      {!session?.email ? (
        <p className="lb-empty">Sign in with your Yale account to see the leaderboard.</p>
      ) : board === "friends" ? (
        <FriendsBoard />
      ) : board === "colleges" ? (
        <CollegeBoard />
      ) : (
        <AllYale />
      )}
    </div>
  );
}

function AllYale() {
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
    <>
      {error ? (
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
          <p>Nobody has logged a place yet. Be the first on the board.</p>
          <button type="button" className="primary" onClick={() => dispatch({ type: "openProfile", tab: "travels" })}>
            Check off places you've been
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
            Places count once each, however many times you went. Only names and totals are shown here, never where you went. Check off places in{" "}
            <button type="button" className="textlink" onClick={() => dispatch({ type: "openProfile", tab: "travels" })}>
              Profile
            </button>{" "}
            or tap "Been there" on any place.
          </p>
          {listed !== null ? (
            <label className="check">
              <input type="checkbox" checked={listed} disabled={saving} onChange={(e) => void setVisibility(e.target.checked)} /> Show me on the leaderboard
            </label>
          ) : null}
        </footer>
      ) : null}
    </>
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

type FriendRow = { user_id: string; name: string; college: string | null; class_year: string | null; avatar_url: string | null; places: string[]; me: boolean };

/** You and your friends, ranked by places, with countries, continents and badges. */
function FriendsBoard() {
  const { dispatch } = useTripTable();
  const [rows, setRows] = useState<FriendRow[] | null>(null);
  const [error, setError] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const load = useCallback(async () => {
    if (!supabase) return;
    const { data, error: e } = await supabase.rpc("friends_leaderboard");
    if (e || !Array.isArray(data)) {
      setError(true);
      return;
    }
    setError(false);
    setRows(data as FriendRow[]);
  }, []);
  useEffect(() => {
    void load();
    const onFocus = () => document.visibilityState === "visible" && void load();
    document.addEventListener("visibilitychange", onFocus);
    return () => document.removeEventListener("visibilitychange", onFocus);
  }, [load]);

  if (error)
    return (
      <p className="lb-empty">
        Couldn't load your friends.{" "}
        <button type="button" className="textlink" onClick={() => void load()}>
          Try again
        </button>
      </p>
    );
  if (!rows) return <ol className="lb-list" aria-busy="true">{[0, 1, 2].map((i) => <li key={i} className="lb-row lb-skeleton" />)}</ol>;

  const ranked = rows
    .map((r) => {
      const stats = travelStats(r.places);
      return { ...r, stats, badges: placeBadges(r.places).filter((b) => b.earned) };
    })
    .sort((a, b) => b.stats.places - a.stats.places || b.stats.countries.size - a.stats.countries.size || a.name.localeCompare(b.name));
  let rank = 0;
  let last = -1;
  const withRank = ranked.map((r, i) => {
    if (r.stats.places !== last) {
      rank = i + 1;
      last = r.stats.places;
    }
    return { ...r, rank };
  });
  const me = withRank.find((r) => r.me);
  const best = withRank.find((r) => !r.me);

  return (
    <>
      {me && withRank.length > 1 ? (
        <p className="lb-callout">
          {me.rank === 1
            ? best && best.stats.places === me.stats.places
              ? `You're tied for first with ${best.name.split(" ")[0]}.`
              : `You're #1 among your friends. ${best ? `${best.name.split(" ")[0]} is ${me.stats.places - best.stats.places} ${me.stats.places - best.stats.places === 1 ? "place" : "places"} behind.` : ""}`
            : (() => {
                const ahead = withRank.find((r) => r.rank === me.rank - 1) ?? withRank[0];
                const gap = ahead.stats.places - me.stats.places;
                return `You're #${me.rank} of ${withRank.length}. ${gap} more ${gap === 1 ? "place" : "places"} to pass ${ahead.name.split(" ")[0]}.`;
              })()}
        </p>
      ) : null}
      <ol className="lb-list">
        {withRank.map((r) => (
          <li key={r.user_id} className={r.me ? "lb-row lb-friend me" : "lb-row lb-friend"}>
            <button type="button" className="lb-friend-btn" aria-expanded={open === r.user_id} onClick={() => setOpen(open === r.user_id ? null : r.user_id)}>
              <span className="lb-rank" aria-label={`Rank ${r.rank}`}>
                {MEDAL[r.rank - 1] ?? r.rank}
              </span>
              <span className="lb-who">
                <b>{r.name}</b>
                {r.me ? <span className="lb-you">You</span> : null}
                <small>
                  {r.stats.countries.size} {r.stats.countries.size === 1 ? "country" : "countries"} · {r.stats.continents.size} {r.stats.continents.size === 1 ? "continent" : "continents"}
                  {r.stats.states.size ? ` · ${r.stats.states.size} ${r.stats.states.size === 1 ? "state" : "states"}` : ""}
                </small>
                {r.badges.length ? (
                  <span className="lb-badges" aria-label={`${r.badges.length} badges`}>
                    {r.badges.slice(-4).map((b) => (
                      <span key={b.id} title={b.name}>
                        {b.icon}
                      </span>
                    ))}
                    {r.badges.length > 4 ? <small>+{r.badges.length - 4}</small> : null}
                  </span>
                ) : null}
              </span>
              <span className="lb-count">
                <b>{r.stats.places}</b>
                <small>{r.stats.places === 1 ? "place" : "places"}</small>
              </span>
            </button>
            {open === r.user_id ? (
              <div className="lb-detail">
                {r.stats.countries.size ? (
                  <p className="lb-flags" aria-label="Countries">
                    {[...r.stats.countries].map((iso) => (
                      <span key={iso} title={COUNTRY_BY_ISO.get(iso)?.name ?? iso}>
                        {flagOf(iso)}
                      </span>
                    ))}
                  </p>
                ) : (
                  <p className="fine">No places logged yet.</p>
                )}
                {r.places.length ? (
                  <p className="lb-places chips">
                    {r.places
                      .map((id) => lookupPlace(id))
                      .filter((p): p is NonNullable<typeof p> => Boolean(p))
                      .map((p) => (
                        <button key={p.id} type="button" onClick={() => dispatch({ type: "select", id: p.id })}>
                          {p.name}
                        </button>
                      ))}
                  </p>
                ) : null}
              </div>
            ) : null}
          </li>
        ))}
      </ol>
      {withRank.length === 1 ? (
        <div className="lb-empty">
          <p>Add friends to see how your travels compare.</p>
          <button type="button" className="primary" onClick={() => dispatch({ type: "setView", view: "friends" })}>
            Add friends
          </button>
        </div>
      ) : null}
      <footer className="lb-foot">
        <p className="fine">Only you and your friends see this board. Tap a name to see their countries and places.</p>
      </footer>
    </>
  );
}

type CollegeRow = { college: string; students: number; places: number };

function CollegeBoard() {
  const [rows, setRows] = useState<CollegeRow[] | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!supabase) return;
    void supabase.rpc("college_leaderboard").then(({ data, error: e }) => {
      if (e || !Array.isArray(data)) setError(true);
      else setRows(data as CollegeRow[]);
    });
  }, []);
  if (error) return <p className="lb-empty">Couldn't load the college standings.</p>;
  if (!rows) return <ol className="lb-list" aria-busy="true">{[0, 1, 2].map((i) => <li key={i} className="lb-row lb-skeleton" />)}</ol>;
  if (!rows.length)
    return (
      <div className="lb-empty">
        <p>No college has logged a place yet. Set your college in Profile → Settings and check off places you've been to put yours on the board.</p>
      </div>
    );
  const top = rows[0].places || 1;
  return (
    <>
      <ol className="lb-list">
        {rows.map((r, i) => (
          <li key={r.college} className="lb-row lb-college">
            <span className="lb-rank">{MEDAL[i] ?? i + 1}</span>
            <span className="lb-who">
              <b>{r.college}</b>
              <small>
                {r.students} {r.students === 1 ? "student" : "students"} · {(r.places / Math.max(1, r.students)).toFixed(1)} places each
              </small>
              <span className="lb-bar" aria-hidden="true">
                <i style={{ width: `${Math.max(4, (r.places / top) * 100)}%` }} />
              </span>
            </span>
            <span className="lb-count">
              <b>{r.places}</b>
              <small>places</small>
            </span>
          </li>
        ))}
      </ol>
      <footer className="lb-foot">
        <p className="fine">Adds up the places each student has been. Counts students who set their college and are on the leaderboard.</p>
      </footer>
    </>
  );
}
