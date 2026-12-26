import { marketTimeKey, type MarketTime, type OhlcBar } from "../../core";

export interface TechnicalEarningsEvent {
  id: string;
  /** Consumer-supplied announcement date; never fetched by the UI kit. */
  time: MarketTime;
  label?: string;
  /** Consumer-supplied result; never inferred from EPS by the renderer. */
  outcome?: "beat" | "miss" | "inline";
  session?: "before-open" | "after-close" | "during-session" | "unknown";
  estimated?: boolean;
  reportedEps?: number;
  estimatedEps?: number;
  /** Optional exact candle anchor, useful for intraday or custom sessions. */
  barTime?: MarketTime;
}

/** Date-only events align with the first candle on/after that UTC date.
 * Future events remain unanchored; no trading calendar is invented. */
export function earningsBarTime(
  event: TechnicalEarningsEvent,
  bars: readonly OhlcBar[],
): MarketTime | null {
  if (event.barTime != null) return event.barTime;
  const key = marketTimeKey(event.time);
  if (!Number.isFinite(key) || !bars.length) return null;
  const day = Math.floor(key / 86400) * 86400;
  if (day < Math.floor(marketTimeKey(bars[0].time) / 86400) * 86400)
    return null;
  let low = 0,
    high = bars.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (marketTimeKey(bars[middle].time) < day) low = middle + 1;
    else high = middle;
  }
  return bars[low]?.time ?? null;
}

export function earningsDescription(event: TechnicalEarningsEvent): string {
  const date = new Date(marketTimeKey(event.time) * 1000)
    .toISOString()
    .slice(0, 10);
  const label = event.label ?? "Earnings";
  const outcome = earningsOutcomePresentation(event.outcome);
  const result = outcome.label && !outcome.wording.test(label) ? ` · ${outcome.label}` : "";
  return `${label} · ${date}${event.estimated ? " · Estimated date" : ""}${event.session && event.session !== "unknown" ? ` · ${event.session.replaceAll("-", " ")}` : ""}${result}`;
}

/** Display metadata only. Unknown runtime values retain the legacy neutral pin. */
export function earningsOutcomePresentation(outcome: TechnicalEarningsEvent["outcome"]) {
  switch (outcome) {
    case "beat": return {label: "Beat", wording: /\bbeats?\b/i, glyph: "↑", className: "border-[hsl(var(--positive))] text-[hsl(var(--positive))]"};
    case "miss": return {label: "Miss", wording: /\bmiss(?:es|ed)?\b/i, glyph: "↓", className: "border-[hsl(var(--negative))] text-[hsl(var(--negative))]"};
    case "inline": return {label: "In line", wording: /\bin[\s-]?line\b/i, glyph: "=", className: "border-violet-400 text-foreground"};
    default: return {label: "", wording: /$^/, glyph: "", className: "border-violet-400 text-foreground"};
  }
}

/** Inclusive plot visibility uses the unchanged economic coordinate. Only the
 * 24px hit target moves inward, with 2px reserved for its focus ring. Canvas
 * geometry is in CSS pixels, independent of the surrounding root font size. */
export function earningsPinLeft(
  anchorX: number | null | undefined,
  pane: { left?: number; width: number },
): number | null {
  const left = pane.left ?? 0;
  const right = left + pane.width;
  if (
    anchorX == null || !Number.isFinite(anchorX) ||
    !Number.isFinite(left) || !Number.isFinite(right) || pane.width < 28 ||
    anchorX < left || anchorX > right
  ) return null;
  return Math.max(left + 2, Math.min(anchorX - 12, right - 26));
}
