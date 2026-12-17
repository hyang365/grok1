// Study abroad alumni: students who did a program can say so, and choose whether students
// considering it may email them. Everyone signed in sees how many did it; names only of those
// who opted in.

import { useCallback, useEffect, useState } from "react";
import { supabase } from "../reviews/backend";
import { useReviewStore } from "../reviews/store";
import { useTripTable } from "../store";

type Row = { total: number; name: string | null; college: string | null; class_year: string | null; term: string | null; email: string | null; me: boolean };

export function Alumni({ programId, programName, terms }: { programId: string; programName: string; terms: string[] }) {
  const { dispatch } = useTripTable();
  const { session } = useReviewStore();
  const signedIn = Boolean(session?.email);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [editing, setEditing] = useState(false);
  const [term, setTerm] = useState("");
  const [year, setYear] = useState(String(new Date().getFullYear() - (new Date().getMonth() < 8 ? 1 : 0)));
  const [open, setOpen] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!supabase || !signedIn) return;
    const { data, error } = await supabase.rpc("program_alumni_for", { p_program: programId });
    if (!error && Array.isArray(data)) setRows(data as Row[]);
  }, [programId, signedIn]);
  useEffect(() => {
    setRows(null);
    setEditing(false);
    void load();
  }, [load]);

  if (!signedIn) return <p className="fine">Sign in to see which Yale students did this program.</p>;
  if (!rows) return null;
  const total = rows[0]?.total ?? 0;
  const people = rows.filter((r) => r.name);
  const me = people.find((r) => r.me);
  const others = people.filter((r) => !r.me && r.email);

  const save = async () => {
    if (!supabase || !session) return;
    setBusy(true);
    const { error } = await supabase.from("program_alumni").upsert({ program_id: programId, term: [term, year].filter(Boolean).join(" ").slice(0, 40) || null, open_to_questions: open }, { onConflict: "user_id,program_id" });
    setBusy(false);
    if (error) {
      dispatch({ type: "toast", message: error.code === "P0001" ? error.message : "Couldn't save that." });
      return;
    }
    setEditing(false);
    dispatch({ type: "toast", message: open ? "Thanks! Students considering it can now reach you." : "Saved. You're counted, and your name stays hidden." });
    void load();
  };
  const leave = async () => {
    if (!supabase || !session) return;
    await supabase.from("program_alumni").delete().eq("user_id", session.userId).eq("program_id", programId);
    void load();
  };

  return (
    <div className="alumni">
      <h3>
        Yale alumni of this program <span className="fine">{total ? `${total} ${total === 1 ? "student" : "students"}` : ""}</span>
      </h3>
      {others.length ? (
        <ul className="alumni-list">
          {others.map((r, i) => (
            <li key={i}>
              <span>
                <b>{r.name}</b>
                <small>{[r.college, r.class_year ? `'${r.class_year.slice(-2)}` : "", r.term].filter(Boolean).join(" · ")}</small>
              </span>
              <a className="textlink" href={`mailto:${r.email}?subject=${encodeURIComponent(`Question about ${programName}`)}`}>
                Ask a question
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="fine">{total ? "Nobody who did it has offered to take questions yet." : "No Yale student has added this program yet."}</p>
      )}
      {me && !editing ? (
        <p className="fine">
          You did this program{me.term ? ` (${me.term})` : ""}. {me.email ? "Students can email you questions." : "Your name is hidden."}{" "}
          <button type="button" className="textlink" onClick={() => setEditing(true)}>
            Edit
          </button>{" "}
          <button type="button" className="textlink danger" onClick={() => void leave()}>
            Remove me
          </button>
        </p>
      ) : !editing ? (
        <button type="button" className="textlink" onClick={() => setEditing(true)}>
          I did this program
        </button>
      ) : null}
      {editing ? (
        <div className="alumni-form">
          <label>
            <span className="field-label">Term</span>
            <select value={term} onChange={(e) => setTerm(e.target.value)}>
              <option value="">Choose</option>
              {[...terms, "Year"].map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="field-label">Year</span>
            <input inputMode="numeric" maxLength={4} value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, ""))} />
          </label>
          <label className="check alumni-open">
            <input type="checkbox" checked={open} onChange={(e) => setOpen(e.target.checked)} /> Students considering it can see my name and email me
          </label>
          <div className="plan-actions">
            <button type="button" className="primary" disabled={busy} onClick={() => void save()}>
              Save
            </button>
            <button type="button" className="textlink" onClick={() => setEditing(false)}>
              Cancel
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
