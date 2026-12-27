# CalendarNavigation

**Props** — Controlled `periodLabel`, `view`, `onPrevious`, `onToday`, `onNext`, and `onViewChange`. Optional `labels`, `disabled`, and native nav attributes.

**Dependencies** — React, kit Button, IconButton, ToggleGroup and ToggleGroupItem, CalendarView type, cn, and aapaetsch-icons.

**Styling Decisions** — Small icon buttons flank an outlined Today action. The default segmented control uses the active theme. Its inset outline keeps keyboard focus visible inside the clipped group. Flex wrapping follows container width.

**Maintenance Notes** — Keep the host responsible for formatting and period changes. Ignore empty values from the active toggle. Check long translated labels, disabled controls, keyboard activation, and forced colors.
