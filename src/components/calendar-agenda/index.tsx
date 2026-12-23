"use client";

import * as React from "react";
import { cn } from "../../lib/utils";
import { Button } from "../button";
import { assertCalendarDates } from "../calendar-grid/calendar-dates";

/** A date and its items in caller-defined display order. */
export interface CalendarAgendaSection<T> {
  /** Unique YYYY-MM-DD key, independent of the displayed label. */
  date: string;
  /** Localized date heading. */
  label: string;
  /** Items to render in order, including any repeated labels. */
  items: readonly T[];
  /** Identify the current date without consulting the system clock. */
  today?: boolean;
  /** Disable this date's selection button. */
  disabled?: boolean;
}

export interface CalendarAgendaProps<T>
  extends Omit<React.ComponentPropsWithoutRef<"div">, "children" | "dangerouslySetInnerHTML"> {
  /** Unique dates in the desired display order. */
  sections: readonly CalendarAgendaSection<T>[];
  /** Controlled date key, which can be outside the displayed period. */
  selectedDate: string;
  /** Called on date activation. */
  onSelectDate: (date: string) => void;
  /** Render content or independent item actions inside a list item. */
  renderItem: (item: T, section: CalendarAgendaSection<T>) => React.ReactNode;
  /** Stable key unique within a section. */
  getItemKey: (item: T) => React.Key;
  /** Disable all date selection buttons. */
  disabled?: boolean;
  /** Show a loading status in place of the sections. */
  loading?: boolean;
  /** Show an alert in place of the sections. */
  error?: React.ReactNode;
  /** Content for an empty agenda or an individual empty date. */
  emptyMessage?: React.ReactNode;
}

/** Controlled agenda with independently interactive dates and items. */
export function CalendarAgenda<T>({
  sections,
  selectedDate,
  onSelectDate,
  renderItem,
  getItemKey,
  disabled,
  loading,
  error,
  emptyMessage = "No items",
  className,
  ...props
}: CalendarAgendaProps<T>) {
  assertCalendarDates(sections);
  const headings = React.useRef(new Map<string, HTMLButtonElement>());
  const hasError = error != null && error !== false;

  function handleKeyDown(event: React.KeyboardEvent<HTMLButtonElement>, date: string) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const enabled = sections.filter(section => !section.disabled);
    const index = enabled.findIndex(section => section.date === date);
    const target = {
      ArrowDown: index + 1,
      ArrowUp: index - 1,
      Home: 0,
      End: enabled.length - 1,
    }[event.key];
    if (target !== undefined && enabled[target]) headings.current.get(enabled[target].date)?.focus();
  }

  return (
    <div
      {...props}
      data-slot="calendar-agenda"
      aria-busy={loading && !hasError}
      className={cn("min-w-0 space-y-4 text-sm text-foreground [overflow-wrap:anywhere]", className)}
    >
      {hasError ? (
        <div role="alert">{error}</div>
      ) : loading ? (
        <div role="status">Loading agenda…</div>
      ) : sections.length === 0 ? (
        <div role="status">{emptyMessage}</div>
      ) : sections.map(section => (
        <section key={section.date}>
          <h3>
            <Button
              ref={button => {
                if (button) headings.current.set(section.date, button);
                else headings.current.delete(section.date);
              }}
              type="button"
              colorStyle={section.date === selectedDate ? "filled" : "tonal"}
              aria-pressed={section.date === selectedDate}
              aria-current={section.today ? "date" : undefined}
              disabled={disabled || section.disabled}
              className="h-auto min-h-11 w-full justify-start whitespace-normal px-3 py-2 text-start aria-pressed:font-bold aria-pressed:underline aria-pressed:underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
              onClick={() => onSelectDate(section.date)}
              onKeyDown={event => handleKeyDown(event, section.date)}
            >
              <time dateTime={section.date} className="min-w-0">{section.label}</time>
              {section.today && <span className="ms-auto text-xs">Today</span>}
            </Button>
          </h3>
          {section.items.length ? (
            <ul aria-label={section.label} className="divide-y divide-border">
              {section.items.map(item => (
                <li key={getItemKey(item)} className="min-w-0 px-3 py-2">
                  {renderItem(item, section)}
                </li>
              ))}
            </ul>
          ) : (
            <div className="px-3 py-2 text-muted-foreground">{emptyMessage}</div>
          )}
        </section>
      ))}
    </div>
  );
}
