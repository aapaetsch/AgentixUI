# CalendarGrid

Use these client components for an existing schedule or date heatmap. Import the kit stylesheet once. The separate `Calendar` date picker is unchanged.

```tsx
"use client";

import { useState } from "react";
import "aapaetsch-ui-kit/globals.css";
import {
  CalendarGrid, CalendarAgenda, CalendarNavigation,
  type CalendarDay, type CalendarNavigationProps,
} from "aapaetsch-ui-kit";

type ScheduleProps = Pick<CalendarNavigationProps,
  "periodLabel" | "view" | "onPrevious" | "onNext" | "onToday" | "onViewChange"
> & { days: readonly CalendarDay[]; weekdays: readonly string[] };

export function Schedule({ days, weekdays, ...navigation }: ScheduleProps) {
  const [date, setDate] = useState("2026-09-08");
  const selection = { selectedDate: date, onSelectDate: setDate };
  const day = days.find(item => item.date === date);
  return (
    <>
      <CalendarNavigation {...navigation} />
      <CalendarGrid {...selection} days={days} weekdays={weekdays} view={navigation.view} />
      <CalendarAgenda {...selection}
        sections={day ? [{ ...day, items: day.entries }] : []}
        getItemKey={entry => entry.id}
        renderItem={entry => <span>{entry.group} — {entry.label}</span>}
      />
    </>
  );
}
```

For example, one cell of the supplied period could be

```ts
const meeting: CalendarDay = {
  date: "2026-09-08", label: "Tuesday, September 8", today: false, outsideMonth: false,
  entries: [{ id: "m1", label: "Meeting", group: "Design", color: "#7c65dd" }],
  counts: [{ label: "Design", count: 1, color: "#7c65dd" }],
};
```

## Contract

The package root exports `CalendarGridProps`, `CalendarView` (`"month" | "week"`), `CalendarDay`, `CalendarEntry` and `CalendarGroupCount`. Use the normal client entry in React or Electron. In an App Router project place the composition in a client module.

- Supply seven weekday labels in column order and one cell per displayed date. Include adjacent dates and days with no entries to preserve alignment. A partial final row is allowed. Nothing is sorted, filled or shifted. Duplicate keys, timestamps, impossible dates and malformed weekday lists throw `RangeError`.
- Use ISO `YYYY-MM-DD` keys throughout. The number comes from the key. The localized `label` names the date for assistive technology and the title. Set `today` and `outsideMonth` explicitly. The current date is underlined. The selected date has a filled number and outlined cell.
- `tone` is optional and controls a positive or negative tint and arrow. The optional `amount` string renders verbatim. No parsing, currency rules, date arithmetic or system clock is involved in display.
- `selectedDate` may be outside the period. Arrow keys move by one cell or one row, skipping disabled dates along that direction. Enter, Space or a click calls `onSelectDate` with the unchanged ISO key. The host updates selection. Set `disabled` on individual dates or the whole grid.
- `loading`, `error` and `emptyMessage` replace cells with status or alert content. Use `aria-label` to distinguish instances and `className` to style the container.

## Event density

At a grid width of 49rem or more, up to three entries per month cell or six per week cell show individually. Longer entry labels wrap. At higher density or smaller widths, every group appears with its marker and count. A narrow grid repeats the selected date’s full group names, counts and amount below the rows. Forced colors also show group initials in compact cells. All supplied entry labels remain in the accessible name. Pair selection with the agenda as above for full touch-accessible detail. Use short weekday headings for small screens. Overlong headings display an ellipsis and retain the full name in the title and accessible text.

Supply complete counts in display order, including any events for which details are unavailable. If the total exceeds the supplied entries, the grid always shows counts. With empty or undercounted totals, entries are grouped by `group` using their first marker color. Keep identifiers unique per day and use valid CSS colors. The host owns custom item actions and complete agenda data.

See [CalendarNavigation](../calendar-navigation/README.md) and [CalendarAgenda](../calendar-agenda/README.md) for their contracts. The Month, Week and Dense Dark stories compose all three controls.
