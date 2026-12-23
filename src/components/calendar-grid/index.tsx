"use client";

import * as React from "react";
import { cva } from "class-variance-authority";
import { cn } from "../../lib/utils";
import { Button } from "../button";
import { assertCalendarDates } from "./calendar-dates";

export type CalendarView = "month" | "week";

export interface CalendarEntry {
  /** Unique within the day. */
  id: string;
  group: string;
  label: string;
  /** CSS color for the decorative marker. */
  color: string;
}

export interface CalendarGroupCount {
  label: string;
  color: string;
  count: number;
}

export interface CalendarDay {
  /** Unique YYYY-MM-DD key in display order. */
  date: string;
  /** Localized date name, independent of the ISO key. */
  label: string;
  today: boolean;
  outsideMonth: boolean;
  disabled?: boolean;
  /** Supplied heatmap direction, independent of the amount. */
  tone?: "positive" | "negative";
  /** Already formatted for display. */
  amount?: string;
  entries: readonly CalendarEntry[];
  /** Complete totals in display order. Empty arrays fall back to grouping entries. */
  counts: readonly CalendarGroupCount[];
}

export interface CalendarGridProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "children" | "dangerouslySetInnerHTML"> {
  /** Ordered cells starting at the first weekday, including any adjacent dates. */
  days: readonly CalendarDay[];
  /** Seven headings in the same order as the supplied cells. */
  weekdays: readonly string[];
  view: CalendarView;
  selectedDate: string;
  /** Only fires on activation. Arrow keys move focus independently. */
  onSelectDate: (date: string) => void;
  disabled?: boolean;
  loading?: boolean;
  error?: React.ReactNode;
  emptyMessage?: React.ReactNode;
}

const dayStyles = cva(
  [
    "relative h-auto w-full min-w-0 flex-col items-stretch justify-start gap-1 whitespace-normal rounded-none",
    "px-0.5 py-1 text-start font-normal transition-colors active:scale-100 hover:bg-foreground/10",
    "focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ring focus-visible:ring-0",
    "motion-reduce:transition-none [@container(min-width:49rem)]:p-2",
  ],
  {
    variants: {
      view: {
        month: "min-h-16 [@container(min-width:49rem)]:min-h-24",
        week: "min-h-24 [@container(min-width:49rem)]:min-h-40",
      },
      tone: { positive: "bg-positive-muted", negative: "bg-negative-muted" },
    },
  },
);

function groupCounts(day: CalendarDay): readonly CalendarGroupCount[] {
  if (day.counts.length && day.counts.reduce((sum, group) => sum + group.count, 0) >= day.entries.length) {
    return day.counts;
  }
  const groups = new Map<string, CalendarGroupCount>();
  for (const { group, color } of day.entries) {
    const current = groups.get(group);
    if (current) current.count++;
    else groups.set(group, { label: group, color, count: 1 });
  }
  return Array.from(groups.values());
}

function Marker({ color }: { color: string }) {
  return <span className="block size-1.5 shrink-0 rounded-full forced-colors:border" style={{ backgroundColor: color }} />;
}

function DayContent({ day, counts, view }: {
  day: CalendarDay;
  counts: readonly CalendarGroupCount[];
  view: CalendarView;
}) {
  const showEntries = day.entries.length <= (view === "month" ? 3 : 6) &&
    counts.reduce((sum, group) => sum + group.count, 0) === day.entries.length;

  return (
    <>
      {showEntries && day.entries.length > 0 && (
        <span className="hidden space-y-1 text-xs [@container(min-width:49rem)]:block">
          {day.entries.map(entry => (
            <span key={entry.id} className="flex items-start gap-1.5 [overflow-wrap:anywhere]">
              <span className="mt-1.5"><Marker color={entry.color} /></span>
              {entry.label}
            </span>
          ))}
        </span>
      )}
      {counts.length > 0 && (
        <span className={cn("flex flex-wrap justify-center gap-x-1 gap-y-0.5 text-xs tabular-nums [@container(min-width:49rem)]:gap-x-2 [@container(min-width:49rem)]:justify-start",
          showEntries && "[@container(min-width:49rem)]:hidden")}>
          {counts.map(({ label, color, count }, i) => (
            <span key={i} title={label} className="flex min-w-0 items-center gap-0.5 [overflow-wrap:anywhere] [@container(min-width:49rem)]:gap-1">
              <Marker color={color} />
              <span className="hidden [@container(min-width:49rem)]:inline">{label}</span>
              <span className="hidden forced-colors:inline [@container(min-width:49rem)]:!hidden">{Array.from(label)[0]}</span>
              <span className="font-medium">{count}</span>
            </span>
          ))}
        </span>
      )}
    </>
  );
}

const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

/** A controlled date grid. Period boundaries and all calendar data belong to the host. */
export function CalendarGrid({
  days, weekdays, selectedDate, onSelectDate, view, disabled, loading, error,
  emptyMessage = "No dates to display", className, "aria-label": label = "Calendar", ...props
}: CalendarGridProps) {
  const buttons = React.useRef(new Map<string, HTMLButtonElement>());
  const [focused, setFocused] = React.useState<string>();
  assertCalendarDates(days);
  if (weekdays.length !== 7) throw new RangeError("CalendarGrid requires seven weekday labels.");

  const enabled = days.filter(day => !day.disabled);
  const tabStop = enabled.find(day => day.date === focused) ??
    enabled.find(day => day.date === selectedDate) ?? enabled.find(day => day.today) ?? enabled[0];

  function moveFocus(event: React.KeyboardEvent, index: number) {
    const step = steps[event.key];
    if (!step || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    for (let next = index + step; next >= 0 && next < days.length; next += step) {
      if (!days[next].disabled) {
        buttons.current.get(days[next].date)?.focus();
        break;
      }
    }
  }

  const rows: CalendarDay[][] = [];
  for (let i = 0; i < days.length; i += 7) rows.push(days.slice(i, i + 7));
  const selectedDay = days.find(day => day.date === selectedDate);
  const selectedCounts = selectedDay ? groupCounts(selectedDay) : [];

  return (
    <div {...props} data-slot="calendar-grid" data-view={view} className={cn("min-w-0 rounded-lg border border-border bg-background text-foreground [container-type:inline-size]", className)}>
      {error || loading || !days.length ? (
        <div className="p-6 text-center text-sm" role={error ? "alert" : "status"}>
          {error || (loading ? "Loading calendar…" : emptyMessage)}
        </div>
      ) : (
        <div role="grid" aria-label={label} aria-disabled={disabled}
          onBlur={event => {
            if (!event.currentTarget.contains(event.relatedTarget)) setFocused(undefined);
          }}>
          <div role="row" className="grid grid-cols-7 rounded-t-lg bg-muted/50">
            {weekdays.map((name, i) => (
              <div role="columnheader" key={i} className="min-w-0 px-0.5 py-2 text-center text-xs font-medium">
                <span title={name} className="block truncate">{name}</span>
              </div>
            ))}
          </div>
          {rows.map((row, rowIndex) => (
            <div role="row" key={row[0].date} className="grid grid-cols-7 border-t border-border">
              {row.map((day, column) => {
                const selected = selectedDate === day.date;
                const counts = groupCounts(day);
                const summary = [
                  day.label, day.date, day.tone, day.amount,
                  ...counts.map(group => group.label + " " + group.count),
                  ...day.entries.map(entry => entry.label),
                ].filter(Boolean).join(", ");
                return (
                  <div key={day.date} role="gridcell" aria-selected={selected}
                    className={cn("flex min-w-0 border-border [&:not(:first-child)]:border-s",
                      day.outsideMonth && "bg-muted/60",
                      selected && "outline outline-2 -outline-offset-2 outline-primary")}>
                    <Button
                      type="button" colorStyle="ghost" shape="square"
                      ref={node => {
                        if (node) buttons.current.set(day.date, node);
                        else buttons.current.delete(day.date);
                      }}
                      aria-current={day.today ? "date" : undefined}
                      aria-label={summary} title={summary}
                      disabled={disabled || day.disabled}
                      tabIndex={day === tabStop ? 0 : -1}
                      onFocus={() => setFocused(day.date)}
                      onKeyDown={event => moveFocus(event, rowIndex * 7 + column)}
                      onClick={() => onSelectDate(day.date)}
                      className={dayStyles({ view, tone: day.tone })}
                    >
                      <span aria-hidden="true" className="flex w-full flex-col gap-1 [overflow-wrap:anywhere]">
                        <span className="flex flex-wrap items-center justify-center gap-0.5 [@container(min-width:49rem)]:justify-between">
                          <time dateTime={day.date} className={cn(
                            "inline-flex size-6 items-center justify-center rounded-full text-sm tabular-nums",
                            day.outsideMonth && "text-foreground/75",
                            day.today && "font-bold underline underline-offset-2",
                            selected && "bg-primary font-semibold text-primary-foreground forced-colors:border-2",
                          )}>{day.date.slice(-2).replace(/^0/, "")}</time>
                          {day.tone && <span className="text-xs font-bold [@container(min-width:49rem)]:ms-auto">{day.tone === "positive" ? "↑" : "↓"}</span>}
                          {day.amount && <span className="basis-full text-center text-[0.6875rem] font-semibold leading-4 tabular-nums [@container(min-width:49rem)]:basis-auto [@container(min-width:49rem)]:text-xs">{day.amount}</span>}
                        </span>
                        <DayContent day={day} counts={counts} view={view} />
                      </span>
                    </Button>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}
      {!loading && !error && selectedDay && (selectedCounts.length > 0 || selectedDay.amount) && (
        <div aria-hidden="true" className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border px-3 py-2 text-xs tabular-nums [overflow-wrap:anywhere] [@container(min-width:49rem)]:hidden">
          <span className="font-medium">{selectedDay.label}</span>
          {selectedDay.amount && <span>{selectedDay.amount}</span>}
          {selectedCounts.map(({ label, color, count }, i) => (
            <span key={i} className="flex min-w-0 items-center gap-1">
              <Marker color={color} />{label} {count}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
