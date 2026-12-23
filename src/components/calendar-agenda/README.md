# CalendarAgenda

Show dates and their items in the order supplied. Import the kit stylesheet once in the application.

```tsx
import { useState } from "react";
import { Button, CalendarAgenda, type CalendarAgendaSection } from "aapaetsch-ui-kit";
import "aapaetsch-ui-kit/globals.css";

type Entry = { id: string; title: string };
const sections: CalendarAgendaSection<Entry>[] = [
  { date: "2027-01-01", label: "Friday, January 1", today: true,
    items: [{ id: "m1", title: "Meeting" }] },
  { date: "2027-01-02", label: "Saturday, January 2", items: [] },
];

export function Agenda() {
  const [date, setDate] = useState("2027-01-01");
  const [itemId, setItemId] = useState("");
  return (
    <CalendarAgenda
      sections={sections}
      selectedDate={date}
      onSelectDate={setDate}
      getItemKey={item => item.id}
      renderItem={(item, section) => (
        <Button type="button" disabled={section.disabled}
          aria-pressed={item.id === itemId} onClick={() => setItemId(item.id)}>
          {item.title}
        </Button>
      )}
    />
  );
}
```

The package root exports `CalendarAgendaProps<T>` and `CalendarAgendaSection<T>`. Supply unique valid `YYYY-MM-DD` section dates and independently formatted labels. Invalid or repeated section dates throw a RangeError. The caller determines `today` and may share `selectedDate` and `onSelectDate` with CalendarGrid.

Up and Down move focus between enabled dates. Home and End focus the first and last enabled dates. Enter and Space request selection. Tab reaches custom item controls. Agenda and section `disabled` flags affect date buttons. Pass any applicable disabled state to your own controls in `renderItem`. Keys must be stable and unique within each date.

An `error` alert takes priority over `loading`. The `emptyMessage` prop defaults to “No items” for an empty agenda or empty date. Root div attributes including `className` are supported.
