# CalendarAgenda

**Props** — `CalendarAgendaProps<T>` accepts ordered `CalendarAgendaSection<T>` values, a controlled date, date callback, item renderer and stable key function. Optional state props cover loading, error, empty content and disabled date selection.

**Dependencies** — React, kit Button, cn and the shared assertCalendarDates validator.

**Styling Decisions** — Use the Button filled and tonal variants with an underline for selection, an explicit focus outline, and a visible Today label. Long tokens wrap. Content remains in normal document flow.

**Maintenance Notes** — Preserve caller order, date strings, and every item. ArrowUp, ArrowDown, Home and End move focus among enabled date buttons. Keep item interactions outside those buttons. The renderer owns item disabled state and selection.
