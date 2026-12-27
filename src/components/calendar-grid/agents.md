# CalendarGrid

## Props
`CalendarGridProps` accepts ordered `CalendarDay` cells, seven weekday headings, `view`, `selectedDate` and `onSelectDate`. The host owns all period and selection changes. Optional disabled, loading, error and empty states are presentational.

## Dependencies
React, kit Button, CVA and cn. CalendarAgenda shares the ISO key and uniqueness validator in calendar-dates.ts.

## Styling Decisions
CVA selects minimum heights and semantic heatmap tones. Tailwind container queries switch entries to supplied counts even in narrow desktop panels. Native buttons provide activation, roving focus and forced-color outlines. Amounts are opaque.

## Maintenance Notes
Keep the existing DatePicker Calendar independent. Never infer dates, periods or today from local time. The UTC round trip validates keys only. Preserve caller order, all group counts and every accessible label. Run calendar tests in positive and negative UTC offsets and check the combined stories at 390px and desktop.
