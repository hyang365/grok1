import { useEffect, useMemo, useRef, useState } from "react";
import { PlanCard } from "./trip/PlanCard";
import { TripDetail, countdownLabel, leaveByLine } from "./trip/TripDetail";
import { checklistFor } from "./trip/tripLogic";
import { invites, tripFromInvite, useInvites } from "./trip/invites";
import { lookupPlace, PLACES } from "./data";
import { account, displayName, useAccount, useMe } from "./account/account";
import { SignInBox } from "./reviews/ReviewSection";
import {
  continentsOf,
  CONTINENTS,
  FEATURES,
  filtersAreDefault,
  formatMoney,
  formatRange,
  friendsAtPlace,
  ratingBand,
  scoreOf,
  ratingCount,
  seasonLabel,
  sortScore,
  friendColor,
  travelGuidance,
  upcomingTrips,
  visitCount,
  SEASONS,
} from "./logic";
import { ABROAD_CITIES, GRANTS, KIND_LABEL, offeredIn, REGIONS } from "./abroad/data";
import { ABROAD_METRICS, DEFAULT_ABROAD_FILTERS, abroadActiveCount, matchesQuery, passesAbroad } from "./abroad/filters";
import { DEFAULT_FILTERS, useCatalog, useFriends, useTripTable } from "./store";
import type { Place, Season, SortKey } from "./types";
import { ReviewSection } from "./reviews/ReviewSection";
import { PLACE_KEYS, summaryCount, useReviewStore } from "./reviews/store";

function reviewCount(id: string): number {
  return summaryCount("place", [id]);
}
import { seasonYear, useOverlap, usePlans } from "./live/plans";
import { BucketButton } from "./profile/ProfileMenu";
import { BeenThereButton, FriendsHere } from "./engage/BeenThere";
import { RateNudge } from "./engage/RateNudge";
import { Polls } from "./engage/Polls";
import { FIXED_SCORES, HARVARD_ID } from "./fun/harvard";
import { placeWhere } from "./usStates";
import { isPast, isUpcoming } from "./profile/trips";

export function Rating({ value }: { value: number | null }) {
  if (value === null) return <span className="rate none" title="No reviews yet">—</span>;
  return <span className={`rate ${ratingBand(value)}`}>{value.toFixed(1)}</span>;
}

const fmt = (value: number | null) => (value === null ? "—" : value.toFixed(1));

function Slider({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (value: number) => void;
}) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <label className="slider">
      <span className="slider-top">
        <span>{label}</span>
        <span className="slider-value">{display}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        aria-valuetext={display}
        style={{ ["--pct" as string]: `${pct}%` }}
        onChange={(event) => onChange(Math.round(Number(event.target.value) * 10) / 10)}
      />
    </label>
  );
}

function thresholdLabel(value: number): string {
  return value <= 1 ? "Any" : `≥ ${value.toFixed(1)}`;
}

function toggleValue(current: string[], value: string): string[] {
  return current.includes(value) ? current.filter((item) => item !== value) : [...current, value];
}

export function TravelLinks({ name }: { name: string }) {
  const flights = `https://www.google.com/travel/flights?q=${encodeURIComponent(`Flights to ${name}`)}`;
  return (
    <p className="travel-links">
      <a href={flights} target="_blank" rel="noreferrer">
        Book travel
      </a>
      <a href="https://www.yideshare.com/" target="_blank" rel="noreferrer">
        YiDeShare rides
      </a>
    </p>
  );
}

function activeCount(f: typeof DEFAULT_FILTERS): number {
  return (
    Number(f.overall > 1) + Number(f.affordability > 1) + Number(f.safety > 1) + Number(f.beauty > 1) + Number(f.minYalies > 0) + f.features.length + f.continents.length
  );
}

export function FilterRail({ open, onPick }: { open: boolean; onPick: () => void }) {
  const { state } = useTripTable();
  if (state.view === "map" && state.mapMode === "abroad") return <AbroadRail open={open} onPick={onPick} />;
  return <TravelRail open={open} onPick={onPick} />;
}

function AbroadRail({ open, onPick }: { open: boolean; onPick: () => void }) {
  const { state, dispatch } = useTripTable();
  const { version } = useReviewStore();
  const term = state.abroadTerm;
  const f = state.abroadFilters;
  const patch = (p: Partial<typeof f>) => dispatch({ type: "patchAbroadFilters", patch: p });
  const q = state.filters.query.trim().toLowerCase();
  const countries = useMemo(() => {
    const map = new Map<string, { iso: string; name: string; count: number; cities: string[] }>();
    for (const city of ABROAD_CITIES) {
      const matched = city.programs.filter((program) => offeredIn(program, term) && passesAbroad(program, f) && matchesQuery(program, q));
      if (!matched.length) continue;
      const row = map.get(city.iso) ?? { iso: city.iso, name: matched[0].country, count: 0, cities: [] };
      row.count += matched.length;
      if (!row.cities.includes(city.city)) row.cities.push(city.city);
      map.set(city.iso, row);
    }
    return [...map.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [term, f, q, version]);
  const active = abroadActiveCount(f);
  return (
    <aside className={open ? "rail open" : "rail"}>
      <div className="rail-head">
        <p className="lede">Yale programs for this term. Pick a country to see where they run.</p>
        <div className="sort-row">
          <span>
            {countries.length} {countries.length === 1 ? "country" : "countries"}
          </span>
          <span>{term === "All" ? "All terms" : term === "Summer" ? "Summer" : `${term} semester`}</span>
        </div>
      </div>
      <details className="filters-drawer" open>
        <summary>
          Filters
          {active ? <span className="badge">{active}</span> : null}
        </summary>
        <div className="filters">
          {ABROAD_METRICS.map(([key, label]) => (
            <Slider key={key} label={label} min={1} max={5} step={0.1} value={f[key]} display={thresholdLabel(f[key])} onChange={(value) => patch({ [key]: value })} />
          ))}
          <Slider
            label="Grants you can use"
            min={0}
            max={6}
            step={1}
            value={f.minGrants}
            display={f.minGrants === 0 ? "Any" : `≥ ${f.minGrants}`}
            onChange={(value) => patch({ minGrants: value })}
          />
          <p className="field-label">Program type</p>
          <div className="choice-row">
            {(Object.keys(KIND_LABEL) as (keyof typeof KIND_LABEL)[]).map((k) => (
              <button key={k} type="button" className={f.kind === k ? "on" : ""} onClick={() => patch({ kind: f.kind === k ? "all" : k })}>
                {KIND_LABEL[k]}
              </button>
            ))}
          </div>
          <p className="field-label">Region</p>
          <div className="choice-row">
            {REGIONS.map((name) => (
              <button key={name} type="button" className={f.region === name ? "on" : ""} onClick={() => patch({ region: f.region === name ? "all" : name })}>
                {name}
              </button>
            ))}
          </div>
          <label className="slider">
            <span className="slider-top">
              <span>Funding</span>
            </span>
            <select className="rail-select" value={f.grant} onChange={(e) => patch({ grant: e.target.value })} aria-label="Funding">
              <option value="all">Any funding</option>
              {Object.values(GRANTS).map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </label>
          <button
            className="textlink"
            type="button"
            disabled={!active && !state.filters.query}
            onClick={() => {
              patch({ ...DEFAULT_ABROAD_FILTERS });
              dispatch({ type: "patchFilters", patch: { query: "" } });
            }}
          >
            Reset filters
          </button>
          <p className="fine">Rating sliders hide programs rated below the value, and programs nobody has rated yet. Ratings come only from student reviews.</p>
        </div>
      </details>
      <div className="list" role="listbox" aria-label="Study abroad countries">
        {countries.length === 0 ? <p className="empty">No programs match.</p> : null}
        {countries.map((country) => (
          <button
            key={country.iso}
            type="button"
            role="option"
            aria-selected={state.abroadIso === country.iso}
            className={state.abroadIso === country.iso ? "row active" : "row"}
            onClick={() => {
              dispatch({ type: "selectAbroad", iso: country.iso });
              onPick();
            }}
          >
            <span className="row-name">{country.name}</span>
            <span className="row-meta">
              {country.count} {country.count === 1 ? "program" : "programs"} · {country.cities.slice(0, 3).join(", ")}
            </span>
          </button>
        ))}
      </div>
    </aside>
  );
}


function TravelRail({ open, onPick }: { open: boolean; onPick: () => void }) {
  const { state, dispatch } = useTripTable();
  const { rows } = useCatalog();
  const filters = state.filters;
  return (
    <aside className={open ? "rail open" : "rail"}>
      <div className="rail-head">
        <p className="lede">Where Yalies are going, counted from students' saved trips. Names stay private.</p>
        <div className="seg" role="tablist" aria-label="Map scope">
          {(
            [
              ["all", "All"],
              ["countries", "Countries"],
              ["us", "U.S."],
            ] as const
          )
            .map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={filters.scope === id}
              aria-label={id === "us" ? "United States" : label}
              className={filters.scope === id ? "active" : ""}
              onClick={() => {
                dispatch({ type: "patchFilters", patch: { scope: id } });
                if (id === "us") dispatch({ type: "select", id: "us" });
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="sort-row">
          <span>{rows.length} places</span>
          <select
            aria-label="Sort places"
            value={state.sort}
            onChange={(event) => dispatch({ type: "setSort", sort: event.target.value as typeof state.sort })}
          >
            <option value="yalies">Most plans</option>
            <option value="overall">Overall</option>
            <option value="affordability">Affordability</option>
            <option value="safety">Safety</option>
            <option value="beauty">Beauty</option>
          </select>
        </div>
      </div>
      <details className="filters-drawer" open>
        <summary>
          Filters
          {activeCount(filters) ? <span className="badge">{activeCount(filters)}</span> : null}
        </summary>
      <div className="filters">
        <Slider label="Overall" min={1} max={5} step={0.1} value={filters.overall} display={thresholdLabel(filters.overall)} onChange={(value) => dispatch({ type: "patchFilters", patch: { overall: value } })} />
        <Slider label="Affordability" min={1} max={5} step={0.1} value={filters.affordability} display={thresholdLabel(filters.affordability)} onChange={(value) => dispatch({ type: "patchFilters", patch: { affordability: value } })} />
        <Slider label="Safety" min={1} max={5} step={0.1} value={filters.safety} display={thresholdLabel(filters.safety)} onChange={(value) => dispatch({ type: "patchFilters", patch: { safety: value } })} />
        <Slider label="Beauty" min={1} max={5} step={0.1} value={filters.beauty} display={thresholdLabel(filters.beauty)} onChange={(value) => dispatch({ type: "patchFilters", patch: { beauty: value } })} />
        <Slider
          label="Minimum plans"
          min={0}
          max={50}
          step={1}
          value={filters.minYalies}
          display={filters.minYalies === 0 ? "Any" : `≥ ${filters.minYalies}`}
          onChange={(value) => dispatch({ type: "patchFilters", patch: { minYalies: value } })}
        />
        <p className="field-label">Features</p>
        <div className="choice-row">
          {FEATURES.map((feature) => (
            <button
              key={feature.id}
              type="button"
              className={filters.features.includes(feature.id) ? "on" : ""}
              onClick={() => dispatch({ type: "patchFilters", patch: { features: toggleValue(filters.features, feature.id) } })}
            >
              {feature.label}
            </button>
          ))}
        </div>
        <p className="field-label">Continent</p>
        <div className="choice-row">
          {CONTINENTS.map((name) => (
            <button
              key={name}
              type="button"
              className={filters.continents.includes(name) ? "on" : ""}
              onClick={() => dispatch({ type: "patchFilters", patch: { continents: toggleValue(filters.continents, name) } })}
            >
              {name}
            </button>
          ))}
        </div>
        <button
          className="textlink"
          type="button"
          disabled={filtersAreDefault(filters)}
          onClick={() => dispatch({ type: "patchFilters", patch: { ...DEFAULT_FILTERS, query: filters.query } })}
        >
          Reset filters
        </button>
        <p className="fine">Rating sliders hide places rated below the value. Ratings come only from student reviews.</p>
        <p className="site-disclaimer">
          Made by Yale students. Not affiliated with or endorsed by Yale University. Check official Yale and State Department sources before you travel.
        </p>
      </div>
      </details>
      <div className="list" role="listbox" aria-label="Places">
        {rows.length === 0 ? <p className="empty">Nothing clears these filters.</p> : null}
        {rows.map(({ place, count }) => {
          const parent = place.parentId ? lookupPlace(place.parentId) : undefined;
          return (
            <button
              key={place.id}
              type="button"
              role="option"
              aria-selected={state.selectedId === place.id}
              className={state.selectedId === place.id ? "row active" : "row"}
              onClick={() => {
                dispatch({ type: "select", id: place.id });
                onPick();
              }}
            >
              <span className="row-name">{place.name}</span>
              <Rating value={scoreOf(place.id, "overall")} />
              <span className="row-meta">
                {count ? `${count.toLocaleString("en-US")} planning` : "No plans yet"} · {placeWhere(place, parent?.name)}
              </span>
              {scoreOf(place.id, "overall") !== null ? (
                <span className="row-scores">
                  Afford {fmt(scoreOf(place.id, "affordability"))} · Safety {fmt(scoreOf(place.id, "safety"))} · Beauty {fmt(scoreOf(place.id, "beauty"))}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </aside>
  );
}


export function PlacePanel({ place }: { place: Place }) {
  const { state, dispatch } = useTripTable();
  const friends = useFriends();
  const { passed } = useCatalog();
  const [tab, setTab] = useState<"evals" | "stays" | "history">("evals");
  useEffect(() => {
    setTab("evals");
  }, [place.id]);

  const trip = state.trips.find((item) => item.placeId === place.id);
  const relevant = trip && trip.season === state.season ? trip : undefined;
  usePlans();
  const year = seasonYear(state.season);
  const overlapN = useOverlap(relevant ? place.id : null, relevant?.start, relevant?.end);
  const friendHits = friendsAtPlace(place.id, state.season, friends, relevant);
  const planning = visitCount(place, state.season, year);
  const lastYear = visitCount(place, state.season, year - 1);
  const children = PLACES.filter((child) => child.parentId === place.id).sort(
    (a, b) =>
      visitCount(b, state.season) - visitCount(a, state.season) ||
      reviewCount(b.id) - reviewCount(a.id) ||
      a.name.localeCompare(b.name),
  );
  const parent = place.parentId ? lookupPlace(place.parentId) : undefined;

  return (
    <aside className="panel" aria-labelledby="place-title">
      <div className="panel-scroll">
        <div className="panel-head">
          <div>
            {parent ? (
              <button className="textlink back-link" type="button" onClick={() => dispatch({ type: "select", id: parent.id })}>
                ← {parent.name}
              </button>
            ) : null}
            <p className="kicker">
              {`${place.kind === "country" ? "Country" : place.cat === "park" ? "National park / nature" : place.cat === "landmark" ? "Landmark / destination" : "City"} · ${place.kind === "country" ? continentsOf(place).join(" and ") : placeWhere(place, parent?.name)}`}
              {!passed.has(place.id) ? " · Hidden by filters" : ""}
            </p>
            <h2 id="place-title">{place.name}</h2>
          </div>
          <button className="icon-btn" type="button" aria-label="Close place" onClick={() => dispatch({ type: "select", id: null })}>
            ×
          </button>
        </div>
        {place.kind === "country" || !place.blurb ? null : <p className="blurb">{place.blurb}</p>}
        {place.id === HARVARD_ID ? (
          <p className="guidance blocked">
            <strong>Spiritually on Yale's travel ban list.</strong> Not an official Yale advisory. It just should be. Go if you must, and leave before dark.
          </p>
        ) : (
          <GuidanceNote iso={place.iso} />
        )}
        <PlanCard place={place} />
        <div className="place-actions">
          <BeenThereButton placeId={place.id} name={place.name} />
          <BucketButton kind="place" targetId={place.id} label={place.name} />
        </div>
        <FriendsHere kind="place" targetId={place.id} />
        <ul className="tags">
          {place.atlas ? <li className="tag atlas-tag">Micro</li> : null}
          {place.tags.map((tag) => (
            <li key={tag} className="tag">
              {tag}
            </li>
          ))}
        </ul>
        <div className="scoregrid">
          {(
            [
              ["Overall", scoreOf(place.id, "overall")],
              ["Afford", scoreOf(place.id, "affordability")],
              ["Safety", scoreOf(place.id, "safety")],
              ["Beauty", scoreOf(place.id, "beauty")],
            ] as const
          ).map(([label, value]) => (
            <div key={label}>
              <Rating value={value} />
              <span>{label}</span>
            </div>
          ))}
        </div>
        {place.id in FIXED_SCORES ? null : (
          <p className="fine score-basis">
            {ratingCount(place.id)
              ? `Based on ${ratingCount(place.id)} ${ratingCount(place.id) === 1 ? "rating" : "ratings"}${children.length ? ` of ${place.name} and its cities and destinations` : ""}.`
              : children.length
                ? `No reviews yet. Reviews of ${place.name} and its cities and destinations all count toward this rating.`
                : "No reviews yet."}
          </p>
        )}
        <div className="stats">
          <div>
            <b>{planning.toLocaleString("en-US")}</b>
            <span>
              planning {seasonLabel(state.season)} {year}
            </span>
            <small>{lastYear ? `${lastYear.toLocaleString("en-US")} in ${year - 1}` : "from students' saved trips"}</small>
          </div>
          <div>
            <b>{relevant ? (overlapN ?? "…") : "—"}</b>
            <span>{relevant ? "overlap your dates" : "overlap your dates"}</span>
            <small>{relevant ? "other students, names hidden" : "save your dates to see"}</small>
          </div>
          <div>
            <b>{friendHits.length}</b>
            <span>{friendHits.length === 1 ? "friend going" : "friends going"}</span>
            <small>{friendHits.length ? "only friends you added" : "add friends to see names"}</small>
          </div>
        </div>
        {children.length > 0 ? (
          <details className="inside-wrap" key={place.id}>
            <summary>
              <span>{place.iso === "US" ? "Cities, parks and landmarks" : "Cities and destinations"}</span>
              <span className="inside-count">{children.length}</span>
            </summary>
            <p className="fine">The ratings above are for all of {place.name}. Pick a place for its own ratings and reviews.</p>
            <ul className="inside">
              {children.map((child) => (
                <li key={child.id}>
                  <button type="button" onClick={() => dispatch({ type: "select", id: child.id })}>
                    <span>{child.name}</span>
                    <span>
                      {visitCount(child, state.season) ? `${visitCount(child, state.season).toLocaleString("en-US")} planning` : child.blurb.length > 46 ? `${child.blurb.slice(0, 44)}…` : child.blurb}
                      {reviewCount(child.id) ? ` · ${reviewCount(child.id)} ${reviewCount(child.id) === 1 ? "rating" : "ratings"}` : ""}
                    </span>
                    <Rating value={scoreOf(child.id, "overall")} />
                  </button>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
        {place.atlas ? <p className="atlas">{place.atlas}</p> : null}
        {place.kind === "country"
          ? null
          : place.guide
              .split("\n\n")
              .filter((paragraph) => paragraph.trim())
              .map((paragraph) => (
                <p key={paragraph} className="guide">
                  {paragraph}
                </p>
              ))}
        {friendHits.length > 0 ? (
          <ul className="friend-hits">
            {friendHits.map((hit) => (
              <li key={`${hit.person.netid}-${hit.trip.start}`}>
                <strong>{hit.person.name}</strong>
                <span>
                  {formatRange(hit.trip.start, hit.trip.end)}
                  {hit.overlapsYou ? " · overlaps you" : ""}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="tabs" role="tablist">
          {(
            [
              ["evals", "Reviews"],
              ["stays", "Stays"],
              ["history", "History"],
            ] as const
          ).map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? "tab active" : "tab"} onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </div>
        {tab === "evals" ? (
          <ReviewSection
            targetType="place"
            targetId={place.id}
            keys={PLACE_KEYS}
            terms={SEASONS.map((item) => item.label)}
            prompt="Where you stayed, what it cost, how safe it felt, what you'd tell a friend going next"
            include={place.kind === "country" ? children.filter((c) => !(c.id in FIXED_SCORES)).map((c) => c.id) : []}
            nameOf={(id) => lookupPlace(id)?.name ?? id}
            autoOpen={state.rateNow === place.id}
            onAutoOpened={() => dispatch({ type: "rateNow", id: null })}
            when={(() => {
              const t = state.trips.filter((x) => x.placeId === place.id && x.end < new Date().toISOString().slice(0, 10)).sort((a, b) => b.end.localeCompare(a.end))[0];
              return t ? { term: SEASONS.find((x) => x.id === t.season)?.label ?? "", year: Number(t.start.slice(0, 4)) } : undefined;
            })()}
          />
        ) : null}
        {tab === "stays" ? (
          <>
          {place.stays.length ? (
            <p className="fine">Places to start looking. Prices are rough estimates, not quotes, and these aren't student reviews.</p>
          ) : (
            <p className="fine">
              No stays listed yet.{" "}
              <a href={`https://www.google.com/maps/search/${encodeURIComponent(`hotels in ${place.name}`)}`} target="_blank" rel="noreferrer">
                Search hotels near {place.name} ↗
              </a>{" "}
              and tell others where you stayed in your review.
            </p>
          )}
          <ul className="stays">
            {place.stays.map((stay) => (
              <li key={stay.name}>
                <div className="stay-top">
                  <strong>{stay.name}</strong>
                </div>
                <div className="stay-meta">
                  {stay.area} · {stay.nightly === 0 ? "Free" : `${formatMoney(stay.nightly)} / night`}
                </div>
              </li>
            ))}
          </ul>
          </>
        ) : null}
        {tab === "history" ? <HistoryChart place={place} season={state.season} /> : null}
      </div>
    </aside>
  );
}

function HistoryChart({ place, season }: { place: Place; season: Season }) {
  usePlans();
  const now = seasonYear(season);
  const rows = [now - 3, now - 2, now - 1, now].map((y) => ({ year: y, count: visitCount(place, season, y) }));
  const max = Math.max(1, ...rows.map((row) => row.count));
  const empty = rows.every((r) => r.count === 0);
  return (
    <div className="history">
      <p className="fine">
        Yale students who saved a {seasonLabel(season)} trip here while signed in. {now} is plans so far.
      </p>
      {empty ? <p className="empty">No trips logged here yet. Plan yours to be the first.</p> : null}
      {rows.map((row) => (
        <div className="bar-row" key={row.year}>
          <span>
            {row.year}
            {row.year === now ? " plans" : ""}
          </span>
          <span className="bar">
            <span style={{ width: `${(row.count / max) * 100}%` }} />
          </span>
          <span className="bar-n">{row.count.toLocaleString("en-US")}</span>
        </div>
      ))}
    </div>
  );
}

function GuidanceNote({ iso }: { iso: string }) {
  const guidance = travelGuidance(iso);
  return (
    <p className={`guidance ${guidance.level}`}>
      <strong>{guidance.title}.</strong> {guidance.detail}
    </p>
  );
}

export function EmptyPanel({ geo }: { geo: { iso: string; name: string } }) {
  const { dispatch } = useTripTable();
  return (
    <aside className="panel">
      <div className="panel-scroll">
        <div className="panel-head">
          <div>
            <p className="kicker">Country</p>
            <h2>{geo.name}</h2>
          </div>
          <button className="icon-btn" type="button" aria-label="Close place" onClick={() => dispatch({ type: "select", id: null })}>
            ×
          </button>
        </div>
        <GuidanceNote iso={geo.iso} />
        <p className="guide">No Yale trips are logged here yet. The public map only colors places students have rated.</p>
      </div>
    </aside>
  );
}

function SortHeader({ label, sort }: { label: string; sort: SortKey }) {
  const { state, dispatch } = useTripTable();
  const active = state.sort === sort;
  return (
    <th aria-sort={active ? (state.sortDir === "desc" ? "descending" : "ascending") : "none"}>
      <button className={active ? "sort-head active" : "sort-head"} type="button" onClick={() => dispatch({ type: "setSort", sort })}>
        {label}
        {active ? (state.sortDir === "desc" ? " ↓" : " ↑") : ""}
      </button>
    </th>
  );
}

export function CatalogView() {
  const { state, dispatch } = useTripTable();
  const { rows } = useCatalog();
  const [adding, setAdding] = useState<Place | null>(null);
  const [openIds, setOpenIds] = useState<Set<string>>(new Set());
  const groups = useMemo(() => {
    const direction = state.sortDir === "asc" ? 1 : -1;
    const compare = (a: { place: Place; count: number }, b: { place: Place; count: number }) => {
      const primary = state.sort === "yalies" ? a.count - b.count : sortScore(a.place.id, state.sort) - sortScore(b.place.id, state.sort);
      if (primary !== 0) return primary * direction;
      return a.place.name.localeCompare(b.place.name);
    };
    const byId = new Map<string, { place: Place; count: number }>();
    const children = new Map<string, { place: Place; count: number }[]>();
    for (const row of rows) {
      if (row.place.kind === "country") byId.set(row.place.id, row);
      else if (row.place.parentId) children.set(row.place.parentId, [...(children.get(row.place.parentId) ?? []), row]);
    }
    return [...new Set([...byId.keys(), ...children.keys()])]
      .map((id) => {
        const country = lookupPlace(id);
        if (!country) return null;
        const row = byId.get(id) ?? { place: country, count: visitCount(country, state.season) };
        return { row, children: (children.get(id) ?? []).slice().sort(compare) };
      })
      .filter((group): group is { row: { place: Place; count: number }; children: { place: Place; count: number }[] } => group !== null)
      .sort((a, b) => compare(a.row, b.row));
  }, [rows, state.season, state.sort, state.sortDir, state.filters]);

  useEffect(() => {
    if (!state.filters.query.trim()) return;
    setOpenIds(new Set(groups.filter((group) => group.children.length > 0).map((group) => group.row.place.id)));
  }, [state.filters.query, groups]);

  function toggle(id: string) {
    setOpenIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function renderRow(place: Place, count: number, nested: boolean, childCount: number) {
    const guidance = travelGuidance(place.iso);
    const open = openIds.has(place.id);
    return (
      <tr key={place.id} className={`${state.selectedId === place.id ? "active" : ""} ${nested ? "catalog-child" : ""}`} onClick={() => dispatch({ type: "select", id: place.id })}>
        <td>
          <div className="catalog-place">
            {nested || childCount === 0 ? (
              <span className="catalog-expand spacer" aria-hidden="true" />
            ) : (
              <button
                type="button"
                className="catalog-expand"
                aria-expanded={open}
                aria-label={`${open ? "Hide" : "Show"} places in ${place.name}`}
                onClick={(event) => {
                  event.stopPropagation();
                  toggle(place.id);
                }}
              >
                {open ? "▾" : "▸"}
              </button>
            )}
            <div>
              <strong>{place.name}</strong>
              <span className="fine">
                {place.kind === "country"
                  ? `Country · ${continentsOf(place).join(" and ")}${childCount ? ` · ${childCount} places` : ""}`
                  : `${place.cat === "park" ? "Park" : place.cat === "landmark" ? "Landmark" : "City"} · ${placeWhere(place, lookupPlace(place.parentId ?? "")?.name)}`}
              </span>
            </div>
          </div>
        </td>
        <td className="num">
          <span className={`plans-count${count ? "" : " zero"}`}>{count.toLocaleString("en-US")}</span>
        </td>
        <td className="num">
          <Rating value={scoreOf(place.id, "overall")} />
        </td>
        <td className="num">
          <Rating value={scoreOf(place.id, "affordability")} />
        </td>
        <td className="num">
          <Rating value={scoreOf(place.id, "safety")} />
        </td>
        <td className="num">
          <Rating value={scoreOf(place.id, "beauty")} />
        </td>
        <td>
          <span className={`rule-chip ${place.id === HARVARD_ID || guidance.level === "blocked" ? "ban" : guidance.level === "regional" ? "partial" : "ok"}`}>
            {place.id === HARVARD_ID ? "Spiritually banned" : guidance.level === "blocked" ? "Travel ban" : guidance.level === "regional" ? "Partial ban" : "Safe to travel"}
          </span>
        </td>
        <td>
          <button
            className="plus"
            type="button"
            aria-label={`Add ${place.name} to itinerary`}
            onClick={(event) => {
              event.stopPropagation();
              setAdding(place);
            }}
          >
            +
          </button>
        </td>
      </tr>
    );
  }

  return (
    <div className="catalog">
      {groups.length === 0 ? <p className="empty">Nothing clears these filters.</p> : null}
      <table className="catalog-table">
        <thead>
          <tr>
            <th>Place</th>
            <SortHeader label="Plans" sort="yalies" />
            <SortHeader label="Overall" sort="overall" />
            <SortHeader label="Afford" sort="affordability" />
            <SortHeader label="Safety" sort="safety" />
            <SortHeader label="Beauty" sort="beauty" />
            <th>Yale rules</th>
            <th aria-label="Add" />
          </tr>
        </thead>
        <tbody>
          {groups.flatMap((group) => {
            const open = openIds.has(group.row.place.id);
            const parent = renderRow(group.row.place, group.row.count, false, group.children.length);
            return open ? [parent, ...group.children.map((child) => renderRow(child.place, child.count, true, 0))] : [parent];
          })}
        </tbody>
      </table>
      {adding ? (
        <div className="modal-back" onClick={() => setAdding(null)}>
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="add-title" onClick={(event) => event.stopPropagation()}>
            <div className="panel-head">
              <h2 id="add-title">Add {adding.name}</h2>
              <button className="icon-btn" type="button" aria-label="Close" onClick={() => setAdding(null)}>
                ×
              </button>
            </div>
            <PlanCard place={adding} startOpen onSaved={() => setAdding(null)} />
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function FriendsView() {
  const { state, dispatch } = useTripTable();
  const me = useMe();
  const { friends, requests } = useAccount();
  const [draft, setDraft] = useState("");
  const [msg, setMsg] = useState<{ kind: "error" | "ok"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const active = friends.find((person) => person.netid === state.friendFocus) ?? friends[0];
  const incoming = requests.filter((r) => r.incoming);
  const outgoing = requests.filter((r) => !r.incoming);

  if (!me.signedIn) {
    return (
      <div className="friends-page guest">
        <section className="friend-col">
          <h2>Friends</h2>
          <p className="fine">Sign in with your Yale account to add friends, see each other's trips and plan together. Everyone else only ever sees anonymous totals.</p>
          <SignInBox />
        </section>
      </div>
    );
  }

  async function add() {
    const q = draft.trim().toLowerCase();
    if (!q) return;
    if (q === me.email.toLowerCase()) return setMsg({ kind: "error", text: "That's you." });
    setBusy(true);
    const found = await account.find(q);
    if (!found) {
      setBusy(false);
      return setMsg({ kind: "error", text: "No TripTable account with that Yale email yet. Ask them to sign in once, then try again." });
    }
    const err = await account.request(found.id);
    setBusy(false);
    if (err) return setMsg({ kind: "error", text: err });
    setDraft("");
    setMsg({ kind: "ok", text: `Request sent to ${displayName(found)}.` });
  }

  return (
    <div className="friends-page">
      <section className="friend-col">
        <h2>Friends</h2>
        <p className="fine">Add friends by their Yale email. You'll see each other's saved trips; everyone else sees only totals.</p>
        <form
          className="add-friend"
          onSubmit={(event) => {
            event.preventDefault();
            void add();
          }}
        >
          <input
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              setMsg(null);
            }}
            placeholder="first.last@yale.edu"
            aria-label="Friend's Yale email"
          />
          <button className="primary" type="submit" disabled={busy}>
            Add
          </button>
        </form>
        {msg ? <p className={msg.kind === "error" ? "form-error" : "fine ok-line"}>{msg.text}</p> : null}

        {incoming.length ? (
          <div className="req-block">
            <p className="field-label">Requests for you</p>
            {incoming.map((r) => (
              <div key={r.id} className="req-row">
                <span>
                  <strong>{displayName(r.other)}</strong>
                  <small>{r.other.email}</small>
                </span>
                <span className="req-actions">
                  <button className="primary" type="button" onClick={() => void account.accept(r.id)}>
                    Accept
                  </button>
                  <button className="textlink" type="button" onClick={() => void account.removeRequest(r.id)}>
                    Decline
                  </button>
                </span>
              </div>
            ))}
          </div>
        ) : null}

        {friends.length ? (
          <ul className="friend-list">
            {friends.map((person) => (
              <li key={person.netid}>
                <button type="button" className={active?.netid === person.netid ? "active" : ""} onClick={() => dispatch({ type: "focusFriend", netid: person.netid })}>
                  <strong>{person.name}</strong>
                  <span>
                    {[person.college, person.year ? `'${person.year.slice(-2)}` : "", `${person.trips.length} ${person.trips.length === 1 ? "trip" : "trips"}`].filter(Boolean).join(" · ")}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty">No friends yet. Add someone by their Yale email above.</p>
        )}

        {outgoing.length ? (
          <div className="req-block">
            <p className="field-label">Waiting for them to accept</p>
            {outgoing.map((r) => (
              <div key={r.id} className="req-row">
                <span>
                  <strong>{displayName(r.other)}</strong>
                  <small>{r.other.email}</small>
                </span>
                <button className="textlink" type="button" onClick={() => void account.removeRequest(r.id)}>
                  Cancel
                </button>
              </div>
            ))}
          </div>
        ) : null}
        <Polls />
      </section>
      <section className="friend-detail">
        {active ? (
          <>
            <header>
              <div>
                <h2>{active.name}</h2>
                {active.college || active.year ? (
                  <p>{[active.college, active.year ? `Class of ${active.year}` : ""].filter(Boolean).join(" · ")}</p>
                ) : null}
              </div>
              <button
                className="textlink danger"
                type="button"
                onClick={() => {
                  if (window.confirm(`Remove ${active.name} as a friend?`)) void account.remove(active.netid);
                }}
              >
                Remove friend
              </button>
            </header>
            <h3>Their trips</h3>
            {active.trips.length === 0 ? <p className="empty">{active.name.split(" ")[0]} hasn't saved any trips yet.</p> : null}
            <ul className="trip-list">
              {active.trips.map((trip) => {
                const place = lookupPlace(trip.placeId);
                if (!place) return null;
                return (
                  <li key={`${trip.placeId}-${trip.start}`}>
                    <div className="trip-main">
                      <strong>{place.name}</strong>
                      <span>
                        {seasonLabel(trip.season)} · {formatRange(trip.start, trip.end)}
                      </span>
                    </div>
                    <div className="plan-actions">
                      <button
                        type="button"
                        onClick={() => {
                          dispatch({ type: "setSeason", season: trip.season });
                          dispatch({ type: "setView", view: "map" });
                          dispatch({ type: "select", id: place.id });
                        }}
                      >
                        On the map
                      </button>
                      <button
                        className="primary"
                        type="button"
                        onClick={() => {
                          const current = state.trips.find((item) => item.placeId === place.id && item.start === trip.start);
                          dispatch({
                            type: "saveTrip",
                            message: `Planned with ${active.name}`,
                            trip: {
                              id: current?.id ?? `trip-${place.id}-${trip.start}`,
                              placeId: place.id,
                              season: trip.season,
                              start: trip.start,
                              end: trip.end,
                              note: current?.note ?? "",
                              friendNetids: Array.from(new Set([...(current?.friendNetids ?? []), active.netid])),
                            },
                          });
                        }}
                      >
                        Plan together
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        ) : (
          <div className="empty-card">
            <p>Your friends' trips show up here once they accept your request.</p>
          </div>
        )}
      </section>
    </div>
  );
}

export function ItineraryView() {
  const { state, dispatch } = useTripTable();
  useReviewStore();
  const friends = useFriends();
  const open = state.openTripId ? state.trips.find((t) => t.id === state.openTripId) : undefined;
  if (open) return <TripDetail trip={open} />;
  const upcoming = state.trips.filter(isUpcoming).sort((a, b) => a.start.localeCompare(b.start));
  const pastCount = state.trips.filter(isPast).length;
  return (
    <div className="itinerary itin-layout">
      <div className="itin-main">
        <header>
          <div>
            <h2>Upcoming trips</h2>
            <p>Open a trip to add flights, see when to leave campus, and invite friends.</p>
          </div>
        </header>
        <RateNudge />
        {upcoming.length === 0 ? (
          <div className="empty-card">
            <p>No upcoming trips yet. Pick a place on the map and press "Plan a trip".</p>
            <div className="plan-actions">
              <button className="primary" type="button" onClick={() => dispatch({ type: "setView", view: "map" })}>
                Find a place on the map
              </button>
            </div>
          </div>
        ) : null}
        <ul className="cards">
          {upcoming.map((trip) => {
            const place = lookupPlace(trip.placeId);
            if (!place) return null;
            const names = trip.friendNetids
              .map((id) => friends.find((person) => person.netid === id)?.name)
              .filter((name): name is string => Boolean(name));
            const checks = checklistFor(trip);
            const done = (trip.checklist ?? []).filter((id) => checks.some((c) => c.id === id)).length;
            const leave = leaveByLine(trip);
            return (
              <li key={trip.id} className="card trip-card">
                <button type="button" className="trip-card-btn" onClick={() => dispatch({ type: "openTrip", id: trip.id })}>
                  <div className="card-top">
                    <div>
                      <p className="kicker">
                        {seasonLabel(trip.season)} · {countdownLabel(trip)}
                      </p>
                      <h3>{place.name}</h3>
                      <p>{formatRange(trip.start, trip.end)}</p>
                    </div>
                    {scoreOf(place.id, "overall") !== null ? <Rating value={scoreOf(place.id, "overall")} /> : null}
                  </div>
                  <p className="fine">{names.length ? `With ${names.join(", ")}` : "Just you so far"}</p>
                  <p className={leave ? "trip-card-leave" : "fine"}>{leave ?? "No flights added yet"}</p>
                  <div className="trip-card-foot">
                    <span className="fine">
                      Checklist {done}/{checks.length}
                    </span>
                    <span className="trip-card-open">Open trip →</span>
                  </div>
                </button>
                <button
                  type="button"
                  className="trip-card-delete"
                  aria-label={`Delete ${place.name} trip`}
                  title="Delete trip"
                  onClick={() => {
                    if (window.confirm(`Delete your ${place.name} trip (${formatRange(trip.start, trip.end)})? Its flights, notes and checklist go with it.`)) {
                      dispatch({ type: "removeTrip", id: trip.id });
                    }
                  }}
                >
                  <TrashIcon />
                </button>
              </li>
            );
          })}
        </ul>
        {pastCount ? (
          <button type="button" className="textlink" onClick={() => dispatch({ type: "openProfile", tab: "history" })}>
            {pastCount} past {pastCount === 1 ? "trip" : "trips"} in your trip history →
          </button>
        ) : null}
      </div>
      <InvitesSidebar />
    </div>
  );
}

function TrashIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 6h18" />
      <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6M14 11v6" />
    </svg>
  );
}

function InvitesSidebar() {
  const { state, dispatch } = useTripTable();
  const me = useMe();
  const { incoming } = useInvites();
  const [busy, setBusy] = useState<string | null>(null);
  return (
    <aside className="itin-side" aria-label="Trip invites">
      <div className="itin-side-head">
        <h3>Trip invites</h3>
        {incoming.length ? <span className="inside-count">{incoming.length}</span> : null}
      </div>
      {!me.signedIn ? (
        <p className="fine">Sign in to get trip invites from friends.</p>
      ) : incoming.length === 0 ? (
        <p className="fine">When a friend adds you to their trip, it shows up here so you can join or pass.</p>
      ) : (
        <ul className="itin-invites">
          {incoming.map((inv) => {
            const place = lookupPlace(inv.place_id);
            if (!place) return null;
            const existing = state.trips.find((t) => t.placeId === inv.place_id && t.start === inv.start_date);
            const flights = (Array.isArray(inv.flights) ? inv.flights : []).length;
            return (
              <li key={inv.id} className="itin-invite">
                <p className="kicker">{inv.fromName} invited you</p>
                <strong>{place.name}</strong>
                <span className="fine">
                  {formatRange(inv.start_date, inv.end_date)}
                  {flights ? ` · ${flights} ${flights === 1 ? "flight" : "flights"} shared` : ""}
                </span>
                {existing ? <span className="fine">You already have this trip; joining adds {inv.fromName.split(" ")[0]} to it.</span> : null}
                <div className="plan-actions">
                  <button
                    className="primary"
                    type="button"
                    disabled={busy === inv.id}
                    onClick={async () => {
                      setBusy(inv.id);
                      const trip = tripFromInvite(inv, existing);
                      dispatch({ type: "saveTrip", trip, message: `You're in! ${place.name} is on your itinerary.` });
                      await invites.answer(inv.id, "accepted");
                      setBusy(null);
                    }}
                  >
                    Join trip
                  </button>
                  <button
                    type="button"
                    className="ghost-btn"
                    disabled={busy === inv.id}
                    onClick={async () => {
                      setBusy(inv.id);
                      await invites.answer(inv.id, "declined");
                      dispatch({ type: "toast", message: `Declined. ${inv.fromName.split(" ")[0]} will see you can't make it.` });
                      setBusy(null);
                    }}
                  >
                    Decline
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
}

/** Top-right of the map: check friends to see the trips they have planned, plus a way to add more. */
export function FriendsBox() {
  const { state, dispatch } = useTripTable();
  const me = useMe();
  const friends = useFriends();
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  const sorted = [...friends].sort((a, b) => a.name.localeCompare(b.name));
  const shown = sorted.filter((f) => state.mapFriends.includes(f.netid));
  const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;
  const trips = shown
    .flatMap((f) => upcomingTrips(f).map((t) => ({ f, t, place: lookupPlace(t.placeId) })))
    .filter((x) => x.place)
    .sort((a, b) => a.t.start.localeCompare(b.t.start));
  const goAdd = () => {
    setOpen(false);
    dispatch({ type: "setView", view: "friends" });
  };
  return (
    <div className="friends-box" ref={boxRef}>
      <button type="button" className="fb-toggle" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((o) => !o)}>
        Friends' trips{shown.length ? ` · ${shown.length}` : ""} <span aria-hidden="true">▾</span>
      </button>
      {open ? (
        <div className="fb-menu" role="group" aria-label="Show friends' trips on the map">
          {!me.signedIn ? (
            <p className="fine">Sign in with your Yale account to see where your friends are going.</p>
          ) : sorted.length === 0 ? (
            <p className="fine">No friends yet.</p>
          ) : (
            <ul className="fb-list">
              {sorted.map((f) => (
                <li key={f.netid}>
                  <label>
                    <input type="checkbox" checked={state.mapFriends.includes(f.netid)} onChange={() => dispatch({ type: "toggleMapFriend", netid: f.netid })} />
                    <i className="fb-swatch" style={{ background: hex(friendColor(f.netid, friends)) }} aria-hidden="true" />
                    <span>{f.name}</span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          {shown.length ? (
            <button type="button" className="textlink fb-clear" onClick={() => dispatch({ type: "clearMapFriends" })}>
              Clear all
            </button>
          ) : null}
          <button type="button" className="fb-add" onClick={goAdd}>
            + Add or invite friends
          </button>
        </div>
      ) : shown.length ? (
        <div className="fb-trips">
          {trips.length ? (
            <ul>
              {trips.slice(0, 8).map(({ f, t, place }) => (
                <li key={`${f.netid}-${t.placeId}-${t.start}`}>
                  <i className="fb-swatch" style={{ background: hex(friendColor(f.netid, friends)) }} aria-hidden="true" />
                  <button type="button" className="textlink" onClick={() => dispatch({ type: "select", id: place!.id })}>
                    {place!.name}
                  </button>
                  <span className="fine">
                    {f.name.split(" ")[0]} · {formatRange(t.start, t.end)}
                  </span>
                </li>
              ))}
              {trips.length > 8 ? <li className="fine">+{trips.length - 8} more</li> : null}
            </ul>
          ) : (
            <p className="fine">No trips planned yet.</p>
          )}
        </div>
      ) : null}
    </div>
  );
}
