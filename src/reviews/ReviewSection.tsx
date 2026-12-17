import { useEffect, useRef, useState } from "react";
import { keyOf, reviews, reviewsFor, summaryAvg, summaryOf, useReviewStore, type TargetType } from "./store";
import { useVotes, votes } from "./votes";
import "./reviews.css";

export const COLLEGES = [
  "Benjamin Franklin", "Berkeley", "Branford", "Davenport", "Grace Hopper", "Jonathan Edwards", "Morse",
  "Pauli Murray", "Pierson", "Saybrook", "Silliman", "Timothy Dwight", "Trumbull", "Ezra Stiles", "Graduate / Professional",
];

export const AUTHOR_KEY = "triptable-author";
const YEARS = Array.from({ length: 6 }, (_, i) => new Date().getFullYear() - i);

const label = (k: string) => (k === "affordability" ? "Afford" : k[0].toUpperCase() + k.slice(1));

export function ScoreValue({ value }: { value: number | null }) {
  if (value === null) return <span className="rv-score none">—</span>;
  return <span className="rv-score">{value.toFixed(1)}</span>;
}

export function SignInBox({ compact }: { compact?: boolean }) {
  const { session, shared } = useReviewStore();
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  if (!shared) return null;
  if (session) {
    return (
      <p className="fine rv-signed">
        Signed in as {session.email}.{" "}
        <button className="textlink" type="button" onClick={() => void reviews.signOut()}>Sign out</button>
      </p>
    );
  }
  return (
    <div className={compact ? "rv-signin compact" : "rv-signin"}>
      {/* Google is the only sign-in: email links need a mail sender we haven't set up. */}
      <button
        type="button"
        className="rv-google"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          const err = await reviews.signInWithGoogle();
          setBusy(false);
          if (err) setMsg(err);
        }}
      >
        <svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true">
          <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z" />
          <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18z" />
          <path fill="#FBBC05" d="M3.97 10.72a5.4 5.4 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3.01-2.33z" />
          <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z" />
        </svg>
        Continue with your Yale Google account
      </button>
      {msg ? <p className="fine">{msg}</p> : <p className="fine">Only @yale.edu accounts can sign in. Reviews are completely anonymous.</p>}
    </div>
  );
}

export function ReviewSection({
  targetType,
  targetId,
  keys,
  terms,
  prompt,
  include = [],
  nameOf,
  autoOpen = false,
  onAutoOpened,
  when,
}: {
  targetType: TargetType;
  targetId: string;
  keys: readonly string[];
  terms: string[];
  prompt: string;
  /** Cities and destinations whose reviews roll up into this one (a country's), each labeled by place. */
  include?: string[];
  nameOf?: (id: string) => string;
  /** Open the review form right away (from the "How was it?" nudge). */
  autoOpen?: boolean;
  onAutoOpened?: () => void;
  /** Term and year to start the form on (the trip the nudge was about). */
  when?: { term: string; year: number };
}) {
  const { reviews: all, session, loading, error, shared, pages } = useReviewStore();
  // Ratings come from the small server-side summary; written reviews load 20 at a time when this opens.
  const includeKey = include.join(",");
  useEffect(() => {
    void reviews.loadTarget(targetType, targetId, false, includeKey ? includeKey.split(",") : []);
  }, [targetType, targetId, includeKey]);
  const ids = [targetId, ...include];
  const own = reviewsFor(all, targetType, targetId);
  const mine = session ? own.find((r) => r.userId === session.userId) : undefined;
  const inGroup = new Set(ids);
  const written = all.filter((r) => r.targetType === targetType && inGroup.has(r.targetId) && r.body.trim());
  let total = 0;
  let writtenTotal = 0;
  for (const id of ids) {
    const s = summaryOf(targetType, id);
    total += s?.n ?? 0;
    writtenTotal += s?.written ?? 0;
  }
  if (!total) writtenTotal = written.length;
  const ratingsOnly = Math.max(0, total - writtenTotal);
  const page = pages.get(include.length ? `${keyOf(targetType, targetId)}+` : keyOf(targetType, targetId));
  const [open, setOpen] = useState(false);
  const [moreBusy, setMoreBusy] = useState(false);
  const sectionRef = useRef<HTMLDivElement | null>(null);
  const [prefill, setPrefill] = useState<{ term: string; year: number } | undefined>(undefined);
  useEffect(() => {
    if (!autoOpen) return;
    setPrefill(when);
    setOpen(true);
    onAutoOpened?.();
    window.setTimeout(() => sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 150);
  }, [autoOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  const writtenIds = written.map((r) => r.id).join(",");
  useEffect(() => {
    if (shared && writtenIds) votes.ensure(writtenIds.split(","));
  }, [shared, writtenIds]);

  return (
    <div className="rv" ref={sectionRef}>
      <div className="rv-scores">
        {keys.map((k) => (
          <div key={k}>
            <span className="field-label">{label(k)}</span>
            <ScoreValue value={summaryAvg(targetType, ids, k)} />
          </div>
        ))}
      </div>
      <p className="fine">
        {total === 0
          ? "No reviews yet."
          : `${writtenTotal} ${writtenTotal === 1 ? "review" : "reviews"}${ratingsOnly ? ` and ${ratingsOnly} ${ratingsOnly === 1 ? "rating" : "ratings"}` : ""} from Yale students${include.length ? ", including its cities and destinations" : ""}.`}
        {!shared ? " Reviews are saved on this device only until the site's database is connected." : ""}
      </p>
      {error ? <p className="form-error">{error}</p> : null}
      {session ? (
        open ? (
          <ReviewForm
            targetType={targetType}
            targetId={targetId}
            keys={keys}
            terms={terms}
            prompt={prompt}
            initial={mine}
            when={prefill}
            onDone={() => setOpen(false)}
          />
        ) : (
          <>
            {mine && !mine.body.trim() ? (
              <p className="fine rv-mine">
                Your rating: {keys.map((k) => `${label(k)} ${mine.ratings[k] ?? "—"}`).join(" · ")}
              </p>
            ) : null}
            <button className="primary rv-write" type="button" onClick={() => setOpen(true)}>
              {mine ? (mine.body.trim() ? "Edit your review" : "Edit your rating") : "Rate or review"}
            </button>
          </>
        )
      ) : (
        <SignInBox />
      )}
      {loading ? <p className="fine">Loading reviews…</p> : null}
      <ul className="rv-list">
        {written.map((r) => (
          <li key={r.id}>
            <div className="rv-top">
              <strong>{session && r.userId === session.userId ? "You (shown as Anonymous)" : "Anonymous Yale student"}</strong>
              <span className="fine">{r.term} {r.year}</span>
            </div>
            {include.length ? (
              <span className={r.targetId === targetId ? "rv-where whole" : "rv-where"}>{r.targetId === targetId ? "Whole country" : (nameOf?.(r.targetId) ?? r.targetId)}</span>
            ) : null}
            <p className="fine">{keys.map((k) => `${label(k)} ${r.ratings[k] ?? "—"}`).join(" · ")}</p>
            <p>{r.body}</p>
            <div className="rv-actions">
              {shared ? <VoteBar id={r.id} own={Boolean(session && r.userId === session.userId)} signedIn={Boolean(session?.email)} /> : null}
              {session && r.userId === session.userId ? (
                <button className="textlink danger" type="button" onClick={() => void reviews.remove(r.id)}>Delete</button>
              ) : shared && session ? (
                <ReportButton id={r.id} />
              ) : null}
            </div>
          </li>
        ))}
      </ul>
      {page?.more ? (
        <button
          className="textlink rv-more"
          type="button"
          disabled={moreBusy}
          onClick={async () => {
            setMoreBusy(true);
            await reviews.loadTarget(targetType, targetId, true, include);
            setMoreBusy(false);
          }}
        >
          {moreBusy ? "Loading…" : "Show more reviews"}
        </button>
      ) : null}
    </div>
  );
}

const THUMB = "M2 7h3v8H2zm4.5 8H12a2 2 0 002-1.6l1-5A2 2 0 0013 6H9.6l.5-2.6A1.6 1.6 0 007.2 2.6L5.5 7v8z";

/** Thumbs up / down with the net score (it can go below zero). Totals update live for everyone. */
function VoteBar({ id, own, signedIn }: { id: string; own: boolean; signedIn: boolean }) {
  useVotes();
  const t = votes.tally(id);
  const [msg, setMsg] = useState("");
  const net = t ? t.up - t.down : 0;
  const why = own ? "You can't vote on your own review" : signedIn ? "" : "Sign in to vote";
  const cast = async (dir: 1 | -1) => {
    if (own || !signedIn) {
      setMsg(why);
      return;
    }
    setMsg((await votes.cast(id, dir)) ?? "");
  };
  return (
    <span className="rv-vote" title={t ? `${t.up} up · ${t.down} down` : undefined}>
      <button type="button" className={t?.mine === 1 ? "rv-thumb up on" : "rv-thumb up"} aria-pressed={t?.mine === 1} aria-label="Helpful (thumbs up)" onClick={() => void cast(1)}>
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d={THUMB} /></svg>
      </button>
      <span className={net > 0 ? "rv-net pos" : net < 0 ? "rv-net neg" : "rv-net"} aria-live="polite" aria-label={`Score ${net}`}>
        {net}
      </span>
      <button type="button" className={t?.mine === -1 ? "rv-thumb down on" : "rv-thumb down"} aria-pressed={t?.mine === -1} aria-label="Not helpful (thumbs down)" onClick={() => void cast(-1)}>
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d={THUMB} /></svg>
      </button>
      {msg ? <span className="fine rv-vote-msg">{msg}</span> : null}
    </span>
  );
}

function ReportButton({ id }: { id: string }) {
  const [done, setDone] = useState(false);
  if (done) return <span className="fine">Reported. Thanks.</span>;
  return (
    <button
      className="textlink"
      type="button"
      onClick={async () => {
        const reason = window.prompt("What's wrong with this review?") ?? "";
        if (!reason.trim()) return;
        const err = await reviews.report(id, reason.trim());
        if (!err) setDone(true);
      }}
    >
      Report
    </button>
  );
}

function ReviewForm({
  targetType,
  targetId,
  keys,
  terms,
  prompt,
  initial,
  when,
  onDone,
}: {
  targetType: TargetType;
  targetId: string;
  keys: readonly string[];
  terms: string[];
  prompt: string;
  initial?: { term: string; year: number; ratings: Record<string, number>; body: string; author: string };
  when?: { term: string; year: number };
  onDone: () => void;
}) {
  const [term, setTerm] = useState(initial?.term ?? (when && terms.includes(when.term) ? when.term : terms[0]));
  const [year, setYear] = useState(initial?.year ?? (when && YEARS.includes(when.year) ? when.year : YEARS[0]));
  const [ratings, setRatings] = useState<Record<string, number>>(initial?.ratings ?? Object.fromEntries(keys.map((k) => [k, 4])));
  const [body, setBody] = useState(initial?.body ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <form
      className="rv-form"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const err = await reviews.save({ targetType, targetId, author: "Yale student", term, year, ratings, body: body.trim() });
        setBusy(false);
        if (err) setError(err);
        else onDone();
      }}
    >
      <div className="rv-row">
        <label>When
          <select value={term} onChange={(e) => setTerm(e.target.value)}>
            {terms.map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>
        <label>Year
          <select value={year} onChange={(e) => setYear(Number(e.target.value))}>
            {YEARS.map((y) => <option key={y}>{y}</option>)}
          </select>
        </label>
      </div>
      <div className="rv-row">
        {keys.map((k) => (
          <label key={k}>{label(k)}
            <select value={ratings[k]} onChange={(e) => setRatings({ ...ratings, [k]: Number(e.target.value) })}>
              {[5, 4, 3, 2, 1].map((n) => <option key={n}>{n}</option>)}
            </select>
          </label>
        ))}
      </div>
      <textarea rows={4} value={body} maxLength={4000} onChange={(e) => { setBody(e.target.value); setError(""); }} placeholder={`Optional. ${prompt}`} aria-label="Written review (optional)" />
      <p className="fine">The written part is optional: leave it blank to post just your rating. Everything is anonymous; no name, email, college or class year is shown, and other students can't see who posted it.</p>
      {error ? <p className="form-error">{error}</p> : null}
      <div className="plan-actions">
        <button className="primary" type="submit" disabled={busy}>{busy ? "Posting…" : body.trim() ? "Post review" : "Post rating"}</button>
        <button className="textlink" type="button" onClick={onDone}>Cancel</button>
      </div>
    </form>
  );
}
