// "How was Austin?" — after a trip ends, ask for a quick rating while it's fresh.

import { useState } from "react";
import { lookupPlace } from "../data";
import { formatRange } from "../logic";
import { useReviewStore } from "../reviews/store";
import { useTripTable } from "../store";

const DISMISSED = "triptable-rate-dismissed";
const WINDOW_DAYS = 45;

function readDismissed(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(DISMISSED) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export function RateNudge() {
  const { state, dispatch } = useTripTable();
  const { reviews, session } = useReviewStore();
  const [dismissed, setDismissed] = useState(readDismissed);
  if (!session?.email) return null;
  const today = new Date();
  const todayIso = today.toISOString().slice(0, 10);
  const since = new Date(today.getTime() - WINDOW_DAYS * 86_400_000).toISOString().slice(0, 10);
  const rated = new Set(reviews.filter((r) => r.userId === session.userId && r.targetType === "place").map((r) => r.targetId));
  const trip = state.trips
    .filter((t) => t.end < todayIso && t.end >= since && !rated.has(t.placeId) && !dismissed.includes(t.id) && lookupPlace(t.placeId))
    .sort((a, b) => b.end.localeCompare(a.end))[0];
  if (!trip) return null;
  const place = lookupPlace(trip.placeId)!;
  const hide = () => {
    const next = [...dismissed, trip.id].slice(-100);
    setDismissed(next);
    try {
      localStorage.setItem(DISMISSED, JSON.stringify(next));
    } catch {
      /* storage blocked */
    }
  };
  return (
    <div className="rate-nudge" role="status">
      <div>
        <strong>How was {place.name}?</strong>
        <span className="fine">
          {formatRange(trip.start, trip.end)} · Rate it in ten seconds. It's anonymous, and it's how the next Yalie picks where to go.
        </span>
      </div>
      <div className="plan-actions">
        <button
          type="button"
          className="primary"
          onClick={() => {
            dispatch({ type: "setView", view: "map" });
            dispatch({ type: "select", id: place.id });
            dispatch({ type: "rateNow", id: place.id });
          }}
        >
          Rate it
        </button>
        <button type="button" className="textlink" onClick={hide}>
          Not now
        </button>
      </div>
    </div>
  );
}
