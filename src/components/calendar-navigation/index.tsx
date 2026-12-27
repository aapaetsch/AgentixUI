"use client";

import * as React from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "aapaetsch-icons";
import { cn } from "../../lib/utils";
import { Button } from "../button";
import { IconButton } from "../button/icon-button";
import type { CalendarView } from "../calendar-grid";
import { ToggleGroup, ToggleGroupItem } from "../toggle-group";

/** Localized control text and accessible names. */
export interface CalendarNavigationLabels {
  navigation?: string;
  previous?: string;
  next?: string;
  today?: string;
  view?: string;
  month?: string;
  week?: string;
}

export interface CalendarNavigationProps
  extends Omit<React.ComponentPropsWithoutRef<"nav">, "children"> {
  /** Display-ready period text, announced politely on change. */
  periodLabel: string;
  /** Active view supplied by the caller. */
  view: CalendarView;
  /** Request the preceding period. */
  onPrevious: () => void;
  /** Request the following period. */
  onNext: () => void;
  /** Request the period containing today. */
  onToday: () => void;
  /** Request a different calendar view. */
  onViewChange: (view: CalendarView) => void;
  /** Disable every action while keeping the period visible. */
  disabled?: boolean;
  /** Override individual English labels. */
  labels?: CalendarNavigationLabels;
}

/** Controlled period actions and month/week switch. */
export const CalendarNavigation = React.forwardRef<HTMLElement, CalendarNavigationProps>(
  function CalendarNavigation(
    {
      periodLabel, view, onPrevious, onNext, onToday, onViewChange,
      disabled, labels = {}, className, dir, ...navProps
    },
    ref
  ) {
    return (
      <nav
        ref={ref}
        dir={dir}
        aria-label={labels.navigation ?? "Calendar navigation"}
        {...navProps}
        className={cn(
          "flex min-w-0 flex-wrap items-center justify-between gap-3 text-foreground",
          className
        )}
      >
        <span
          aria-live="polite"
          aria-atomic="true"
          className="min-w-0 text-lg font-semibold tracking-tight [overflow-wrap:anywhere]"
        >
          {periodLabel}
        </span>
        <div className="flex max-w-full flex-wrap items-center gap-3">
          <div className="flex max-w-full items-center gap-1">
            <IconButton
              size="sm"
              aria-label={labels.previous ?? `Previous ${view}`}
              disabled={disabled}
              onClick={() => onPrevious()}
              className="shrink-0 focus-visible:ring-ring"
            >
              <ChevronLeftIcon aria-hidden="true" className="rtl:rotate-180" />
            </IconButton>
            <Button
              type="button"
              colorStyle="outlined"
              size="sm"
              disabled={disabled}
              onClick={() => onToday()}
              className="h-auto min-h-8 min-w-0 shrink whitespace-normal border py-1 [overflow-wrap:anywhere] focus-visible:ring-ring"
            >
              {labels.today ?? "Today"}
            </Button>
            <IconButton
              size="sm"
              aria-label={labels.next ?? `Next ${view}`}
              disabled={disabled}
              onClick={() => onNext()}
              className="shrink-0 focus-visible:ring-ring"
            >
              <ChevronRightIcon aria-hidden="true" className="rtl:rotate-180" />
            </IconButton>
          </div>
          <ToggleGroup
            role="radiogroup"
            aria-label={labels.view ?? "Calendar view"}
            dir={dir === "rtl" || dir === "ltr" ? dir : undefined}
            type="single"
            value={view}
            disabled={disabled}
            onValueChange={(value) => {
              // Pressing the active item emits an empty string.
              if (value === "month" || value === "week") onViewChange(value);
            }}
            className="min-h-8 min-w-0 max-w-full"
          >
            {(["month", "week"] as const).map((value) => (
              <ToggleGroupItem
                key={value}
                value={value}
                className="min-w-0 flex-auto whitespace-normal py-1 text-foreground [overflow-wrap:anywhere] focus-visible:outline focus-visible:-outline-offset-4 focus-visible:outline-2 focus-visible:outline-current forced-colors:data-[state=on]:underline"
              >
                {labels[value] ?? (value === "month" ? "Month" : "Week")}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
      </nav>
    );
  }
);
