// Group destination polls: pick 2–4 places (and maybe dates), friends vote, then plan the winner.
// Only you and your friends see a poll and its votes.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { lookupPlace, PLACES } from "../data";
import { formatRange } from "../logic";
import { supabase } from "../reviews/backend";
import { useReviewStore } from "../reviews/store";
import { useFriends, useTripTable } from "../store";
import { placeLabel } from "../usStates";

type Poll = { id: string; owner: string; question: string; options: string[]; start_date: string | null; end_date: string | null; created_at: string };
type Vote = { poll_id: string; user_id: string; choice: number };

export function Polls() {
  const { dispatch } = useTripTable();
  const { session } = useReviewStore();
  const friends = useFriends();
  const uid = session?.email ? session.userId : null;
  const [polls, setPolls] = useState<Poll[] | null>(null);
  const [votes, setVotes] = useState<Vote[]>([]);
  const [creating, setCreating] = useState(false);
  const sig = useRef("");

  const load = useCallback(async () => {
    if (!supabase || !uid || document.visibilityState !== "visible") return;
    const { data: p, error } = await supabase.from("polls").select("*").order("created_at", { ascending: false }).limit(30);
    if (error || !Array.isArray(p)) return;
    const ids = (p as Poll[]).map((x) => x.id);
    const { data: v } = ids.length ? await supabase.from("poll_votes").select("poll_id,user_id,choice").in("poll_id", ids) : { data: [] };
    const next = JSON.stringify([p, v]);
    if (sig.current === next) return; // nothing changed: no re-render
    sig.current = next;
    setPolls(p as Poll[]);
    setVotes((v ?? []) as Vote[]);
  }, [uid]);

  useEffect(() => {
    void load();
    const t = window.setInterval(load, 45_000);
    document.addEventListener("visibilitychange", load);
    return () => {
      window.clearInterval(t);
      document.removeEventListener("visibilitychange", load);
    };
  }, [load]);

  if (!uid) return null;
  const nameOf = (id: string) => (id === uid ? "You" : (friends.find((f) => f.netid === id)?.name ?? "A friend"));

  const vote = async (poll: Poll, choice: number) => {
    if (!supabase) return;
    const mine = votes.find((v) => v.poll_id === poll.id && v.user_id === uid);
    const optimistic = votes.filter((v) => !(v.poll_id === poll.id && v.user_id === uid));
    if (!mine || mine.choice !== choice) optimistic.push({ poll_id: poll.id, user_id: uid, choice });
    setVotes(optimistic);
    const { error } =
      mine && mine.choice === choice
        ? await supabase.from("poll_votes").delete().eq("poll_id", poll.id).eq("user_id", uid)
        : await supabase.from("poll_votes").upsert({ poll_id: poll.id, user_id: uid, choice }, { onConflict: "poll_id,user_id" });
    if (error) dispatch({ type: "toast", message: error.code === "P0001" ? error.message : "Couldn't save your vote." });
    void load();
  };

  const remove = async (poll: Poll) => {
    if (!supabase) return;
    setPolls((ps) => (ps ?? []).filter((p) => p.id !== poll.id));
    await supabase.from("polls").delete().eq("id", poll.id);
    dispatch({ type: "toast", message: "Poll deleted" });
  };

  return (
    <section className="polls">
      <div className="polls-head">
        <div>
          <h3>Where should we go?</h3>
          <p className="fine">Start a poll with 2 to 4 places. Your friends vote, then plan the winner together.</p>
        </div>
        <button type="button" className="primary" onClick={() => setCreating((v) => !v)} disabled={!friends.length}>
          {creating ? "Close" : "New poll"}
        </button>
      </div>
      {!friends.length ? <p className="fine">Add a friend first, so someone can vote.</p> : null}
      {creating ? (
        <NewPoll
          onDone={() => {
            setCreating(false);
            void load();
          }}
        />
      ) : null}
      {polls === null ? null : polls.length === 0 && !creating ? <p className="fine">No polls yet.</p> : null}
      {(polls ?? []).map((poll) => {
        const pv = votes.filter((v) => v.poll_id === poll.id);
        const total = pv.length;
        const counts = poll.options.map((_, i) => pv.filter((v) => v.choice === i).length);
        const max = Math.max(0, ...counts);
        const mine = pv.find((v) => v.user_id === uid)?.choice;
        const winner = max > 0 && counts.filter((c) => c === max).length === 1 ? counts.indexOf(max) : -1;
        return (
          <article key={poll.id} className="poll">
            <header>
              <strong>{poll.question}</strong>
              <span className="fine">
                {nameOf(poll.owner)} asked{poll.start_date && poll.end_date ? ` · ${formatRange(poll.start_date, poll.end_date)}` : ""} · {total} {total === 1 ? "vote" : "votes"}
              </span>
            </header>
            <ul>
              {poll.options.map((id, i) => {
                const place = lookupPlace(id);
                const who = pv.filter((v) => v.choice === i).map((v) => nameOf(v.user_id).split(" ")[0]);
                return (
                  <li key={id}>
                    <button type="button" className={mine === i ? "poll-opt on" : "poll-opt"} aria-pressed={mine === i} onClick={() => void vote(poll, i)}>
                      <span className="poll-bar" style={{ width: `${total ? (counts[i] / total) * 100 : 0}%` }} aria-hidden="true" />
                      <span className="poll-name">
                        {mine === i ? "✓ " : ""}
                        {place ? placeLabel(place) : id}
                        {i === winner ? <em> leading</em> : null}
                      </span>
                      <span className="poll-n">{counts[i]}</span>
                    </button>
                    {who.length ? <span className="fine poll-who">{who.join(", ")}</span> : null}
                  </li>
                );
              })}
            </ul>
            <footer>
              {winner >= 0 ? (
                <button
                  type="button"
                  className="textlink"
                  onClick={() => {
                    dispatch({ type: "setView", view: "map" });
                    dispatch({ type: "select", id: poll.options[winner] });
                  }}
                >
                  Plan {lookupPlace(poll.options[winner])?.name ?? "it"} →
                </button>
              ) : null}
              {poll.owner === uid ? (
                <button type="button" className="textlink danger" onClick={() => void remove(poll)}>
                  Delete poll
                </button>
              ) : null}
            </footer>
          </article>
        );
      })}
    </section>
  );
}

function NewPoll({ onDone }: { onDone: () => void }) {
  const { dispatch } = useTripTable();
  const [question, setQuestion] = useState("Where should we go?");
  const [options, setOptions] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [busy, setBusy] = useState(false);
  const query = q.trim().toLowerCase();
  const matches = useMemo(
    () =>
      query.length < 2
        ? []
        : PLACES.filter((p) => !options.includes(p.id) && (p.name.toLowerCase().includes(query) || p.aliases.some((a) => a.includes(query))))
            .sort((a, b) => Number(b.name.toLowerCase().startsWith(query)) - Number(a.name.toLowerCase().startsWith(query)))
            .slice(0, 8),
    [query, options],
  );
  const datesBad = Boolean(start && end && end < start);
  const submit = async () => {
    if (!supabase || options.length < 2 || datesBad) return;
    setBusy(true);
    const { error } = await supabase.from("polls").insert({ question: question.trim().slice(0, 120) || "Where should we go?", options, start_date: start || null, end_date: end || null });
    setBusy(false);
    if (error) {
      dispatch({ type: "toast", message: error.code === "P0001" ? error.message : "Couldn't start the poll." });
      return;
    }
    dispatch({ type: "toast", message: "Poll started. Your friends can vote now." });
    onDone();
  };
  return (
    <div className="poll-new">
      <label>
        <span className="field-label">Question</span>
        <input value={question} maxLength={120} onChange={(e) => setQuestion(e.target.value)} />
      </label>
      <span className="field-label">Places ({options.length}/4)</span>
      <div className="chips">
        {options.map((id) => (
          <button key={id} type="button" className="on" onClick={() => setOptions(options.filter((o) => o !== id))} aria-label={`Remove ${lookupPlace(id)?.name}`}>
            {lookupPlace(id)?.name} ×
          </button>
        ))}
      </div>
      {options.length < 4 ? (
        <>
          <input type="search" placeholder="Add a place: city, park or country" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Add a place to the poll" />
          {matches.length ? (
            <ul className="poll-matches">
              {matches.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setOptions([...options, p.id]);
                      setQ("");
                    }}
                  >
                    {placeLabel(p)}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </>
      ) : null}
      <div className="poll-dates">
        <label>
          <span className="field-label">Leave (optional)</span>
          <input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
        </label>
        <label>
          <span className="field-label">Return (optional)</span>
          <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
        </label>
      </div>
      {datesBad ? <p className="form-error">The return date is before the leave date.</p> : null}
      <button type="button" className="primary" disabled={busy || options.length < 2 || datesBad} onClick={() => void submit()}>
        {options.length < 2 ? "Add at least 2 places" : "Start poll"}
      </button>
    </div>
  );
}
