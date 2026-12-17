// Profile → My travels: your travel map in numbers and flags, badges, a share card, and a quick
// checklist for logging places you've been.

import { useMemo, useState } from "react";
import { COUNTRY_BY_ISO, lookupPlace, PLACES } from "../data";
import { useReviewStore } from "../reviews/store";
import { useFriends, useTripTable } from "../store";
import { stateOf } from "../usStates";
import { WORLD_COUNTRIES, badgesFor, flagOf, travelStats } from "./badges";
import { shareCard } from "./share";
import { beenTo, useVisits, visits } from "./visits";

export function MyTravels() {
  const { state, dispatch } = useTripTable();
  const { places: logged } = useVisits();
  const { reviews, session } = useReviewStore();
  const friends = useFriends();
  const been = beenTo(state.trips, logged);
  const stats = travelStats(been);
  const myReviews = session ? reviews.filter((r) => r.userId === session.userId).length : 0;
  const badges = badgesFor(been, { reviews: myReviews, trips: state.trips.length, bucket: state.bucket.length, friends: friends.length });
  const earned = badges.filter((b) => b.earned);
  const pct = Math.round((stats.countries.size / WORLD_COUNTRIES) * 1000) / 10;
  const isos = [...stats.countries].sort((a, b) => (COUNTRY_BY_ISO.get(a)?.name ?? a).localeCompare(COUNTRY_BY_ISO.get(b)?.name ?? b));

  const share = async () => {
    const message = await shareCard({
      kicker: "My travel map",
      title: `${stats.countries.size} ${stats.countries.size === 1 ? "country" : "countries"}, ${stats.places} ${stats.places === 1 ? "place" : "places"}`,
      stats: [
        [String(stats.places), "places"],
        [String(stats.countries.size), stats.countries.size === 1 ? "country" : "countries"],
        [String(stats.continents.size), stats.continents.size === 1 ? "continent" : "continents"],
        [`${pct}%`, "of the world"],
      ],
      flags: isos.map(flagOf),
      file: "my-travel-map",
    });
    if (message) dispatch({ type: "toast", message });
  };

  return (
    <section className="pf-section mt">
      <div className="mt-stats">
        <Stat n={stats.places} label={stats.places === 1 ? "place" : "places"} />
        <Stat n={stats.countries.size} label={stats.countries.size === 1 ? "country" : "countries"} />
        <Stat n={stats.states.size} label={stats.states.size === 1 ? "U.S. state" : "U.S. states"} />
        <Stat n={stats.continents.size} label={stats.continents.size === 1 ? "continent" : "continents"} />
        <Stat n={`${pct}%`} label="of the world's countries" />
      </div>
      {isos.length ? (
        <p className="mt-flags" aria-label="Countries you've been to">
          {isos.map((iso) => (
            <span key={iso} title={COUNTRY_BY_ISO.get(iso)?.name ?? iso}>
              {flagOf(iso)}
            </span>
          ))}
        </p>
      ) : null}
      <div className="mt-actions">
        <button
          type="button"
          className="primary"
          onClick={() => {
            if (!state.mapMine) dispatch({ type: "toggleMapMine" });
            dispatch({ type: "setView", view: "map" });
          }}
        >
          Show my travel map
        </button>
        <button type="button" onClick={() => void share()} disabled={!stats.places}>
          Share as an image
        </button>
        <button type="button" className="textlink" onClick={() => dispatch({ type: "setView", view: "leaderboard" })}>
          See the leaderboard →
        </button>
      </div>

      <h3 className="mt-h">
        Badges <span className="fine">{earned.length} of {badges.length}</span>
      </h3>
      <ul className="mt-badges">
        {badges.map((b) => (
          <li key={b.id} className={b.earned ? "earned" : ""} title={b.how}>
            <span className="mt-badge-icon" aria-hidden="true">
              {b.icon}
            </span>
            <span className="mt-badge-text">
              <b>{b.name}</b>
              <small>{b.earned ? b.how : `${b.progress?.[0] ?? 0} / ${b.progress?.[1] ?? 1} · ${b.how}`}</small>
              {!b.earned && b.progress ? (
                <span className="mt-progress" aria-hidden="true">
                  <i style={{ width: `${(b.progress[0] / b.progress[1]) * 100}%` }} />
                </span>
              ) : null}
            </span>
          </li>
        ))}
      </ul>

      <CheckOff been={been} />
    </section>
  );
}

function Stat({ n, label }: { n: number | string; label: string }) {
  return (
    <div>
      <b>{n}</b>
      <small>{label}</small>
    </div>
  );
}

/** Search and tick places you've been, one tap each. */
function CheckOff({ been }: { been: Set<string> }) {
  const { state, dispatch } = useTripTable();
  const { places: logged } = useVisits();
  const [q, setQ] = useState("");
  const query = q.trim().toLowerCase();
  const matches = useMemo(() => {
    if (query.length < 2) return [];
    return PLACES.filter((p) => p.name.toLowerCase().includes(query) || p.aliases.some((a) => a.includes(query)))
      .sort((a, b) => Number(b.name.toLowerCase().startsWith(query)) - Number(a.name.toLowerCase().startsWith(query)) || a.name.localeCompare(b.name))
      .slice(0, 12);
  }, [query]);
  const fromTrips = new Set(state.trips.filter((t) => !logged.has(t.placeId) && been.has(t.placeId)).map((t) => t.placeId));
  const toggle = async (id: string) => {
    const err = await visits.toggle(id);
    if (err) dispatch({ type: "toast", message: err });
  };
  const where = (id: string) => {
    const p = lookupPlace(id);
    if (!p) return "";
    if (p.kind === "country") return "Country";
    return stateOf(p) ?? COUNTRY_BY_ISO.get(p.iso)?.name ?? "";
  };
  return (
    <div className="mt-check">
      <h3 className="mt-h">Check off places you've been</h3>
      <p className="fine">One tap each. They count toward the leaderboard and your badges. Friends can see them; nobody else sees which places.</p>
      <input className="mt-search" type="search" placeholder="Search a city, park or country" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search places you've been" />
      {matches.length ? (
        <ul className="mt-results">
          {matches.map((p) => {
            const on = been.has(p.id);
            const locked = fromTrips.has(p.id);
            return (
              <li key={p.id}>
                <button type="button" className={on ? "mt-tick on" : "mt-tick"} aria-pressed={on} disabled={locked} onClick={() => void toggle(p.id)}>
                  <span className="mt-box" aria-hidden="true">
                    {on ? "✓" : ""}
                  </span>
                  <span>
                    {p.name} <small>{where(p.id)}</small>
                  </span>
                  {locked ? <small className="mt-lock">from a trip</small> : null}
                </button>
              </li>
            );
          })}
        </ul>
      ) : query.length >= 2 ? (
        <p className="fine">No places match.</p>
      ) : null}
      {been.size ? (
        <div className="chips mt-mine" aria-label="Places you've been">
          {[...been]
            .map((id) => lookupPlace(id))
            .filter((p): p is NonNullable<typeof p> => Boolean(p))
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((p) => (
              <span key={p.id} className="mt-chip">
                <button type="button" className="mt-chip-name" onClick={() => dispatch({ type: "select", id: p.id })}>
                  {p.name}
                </button>
                {logged.has(p.id) ? (
                  <button type="button" className="mt-chip-x" aria-label={`Remove ${p.name}`} onClick={() => void toggle(p.id)}>
                    ×
                  </button>
                ) : null}
              </span>
            ))}
        </div>
      ) : null}
    </div>
  );
}
