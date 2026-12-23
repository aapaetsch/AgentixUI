import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { CalendarGrid, type CalendarDay, type CalendarEntry, type CalendarView } from "./index";
import { CalendarAgenda } from "../calendar-agenda";
import { CalendarNavigation } from "../calendar-navigation";

const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const groups = [
  { label: "Design", color: "#7c65dd", count: 4 },
  { label: "Research", color: "#0d9488", count: 4 },
  { label: "Planning", color: "#d97706", count: 4 },
  { label: "Studio", color: "#3984db", count: 4 },
];
const dense = groups.flatMap(({ label, color }) =>
  Array.from({ length: 4 }, (_, i) => ({
    id: label + i, group: label, color, label: `${label} session ${i + 1}`,
  })),
);
function entry(label: string, group: number): CalendarEntry {
  return { id: label, label, group: groups[group].label, color: groups[group].color };
}
const samples: Record<string, Partial<CalendarDay>> = {
  "2026-09-02": { entries: [entry("Kickoff", 2)] },
  "2026-09-04": { tone: "positive", amount: "+125.00" },
  "2026-09-08": { entries: [entry("Meeting", 0)] },
  "2026-09-10": { entries: [entry("Interviews", 1), entry("Debrief", 2)] },
  "2026-09-11": { tone: "negative", amount: "−28.50" },
  "2026-09-14": { today: true, entries: [entry("Sketch review", 0)] },
  "2026-09-16": { entries: dense, counts: groups },
  "2026-09-18": { entries: [entry("Prototype", 3)] },
  "2026-09-21": { disabled: true },
  "2026-09-23": { entries: [entry("Workshop", 3), entry("Notes", 1)] },
  "2026-09-29": { entries: [entry("Retrospective", 2)] },
};

// The story plays the host, supplying complete periods and localized labels.
const dateLabel = new Intl.DateTimeFormat("en", { timeZone: "UTC", dateStyle: "full" });
const monthLabel = new Intl.DateTimeFormat("en", { timeZone: "UTC", month: "long", year: "numeric" });
function period(anchor: Date, view: CalendarView) {
  const first = new Date(anchor);
  if (view === "month") first.setUTCDate(1);
  first.setUTCDate(first.getUTCDate() - (first.getUTCDay() + 6) % 7);
  const result: CalendarDay[] = [];
  const current = new Date(first);
  do {
    const date = current.toISOString().slice(0, 10);
    result.push({ date, label: dateLabel.format(current), today: false, entries: [], counts: [],
      outsideMonth: view === "month" && current.getUTCMonth() !== anchor.getUTCMonth(), ...samples[date] });
    current.setUTCDate(current.getUTCDate() + 1);
  } while (result.length % 7 || (view === "month" && current.getUTCMonth() === anchor.getUTCMonth()));
  return result;
}
const start = new Date("2026-09-16T00:00:00Z");
const days = period(start, "month");

const meta = {
  title: "Components/CalendarGrid",
  component: CalendarGrid,
  args: { days, weekdays, selectedDate: "2026-09-16", view: "month", onSelectDate: () => {} },
} satisfies Meta<typeof CalendarGrid>;
export default meta;
type Story = StoryObj<typeof meta>;

function CalendarExample({ initialView = "month" }: { initialView?: CalendarView }) {
  const [date, setDate] = React.useState("2026-09-16");
  const [view, setView] = React.useState(initialView);
  const [anchor, setAnchor] = React.useState(start);
  const visible = period(anchor, view);
  const selected = visible.find(day => day.date === date);
  function move(direction: number) {
    const next = new Date(anchor);
    if (view === "week") next.setUTCDate(next.getUTCDate() + direction * 7);
    else next.setUTCMonth(next.getUTCMonth() + direction, 1);
    setAnchor(next);
  }
  return (
    <div className="mx-auto max-w-6xl space-y-4 bg-background text-foreground">
      <CalendarNavigation periodLabel={view === "month" ? monthLabel.format(anchor) : visible[0].label + " – " + visible[6].label}
        view={view} onViewChange={next => {
          if (selected) setAnchor(new Date(selected.date + "T00:00:00Z"));
          setView(next);
        }} onPrevious={() => move(-1)} onNext={() => move(1)}
        onToday={() => { setAnchor(start); setDate("2026-09-14"); }} />
      <CalendarGrid days={visible} weekdays={weekdays} selectedDate={date} onSelectDate={setDate} view={view} />
      <CalendarAgenda sections={selected ? [{ ...selected, items: selected.entries }] : []} selectedDate={date}
        onSelectDate={setDate} getItemKey={item => item.id}
        renderItem={item => (
          <span className="flex items-center gap-2">
            <span className="size-2 rounded-full" style={{ backgroundColor: item.color }} />
            {item.label}
          </span>
        )} />
    </div>
  );
}

export const Month: Story = { render: () => <CalendarExample /> };
export const Week: Story = { render: () => <CalendarExample initialView="week" /> };
export const DenseDark: Story = {
  render: () => <div className="dark bg-background p-2"><CalendarExample /></div>,
};
export const Sparse: Story = { args: { days: days.slice(7, 14), view: "week", selectedDate: "2026-09-08" } };
export const LongLabels: Story = { args: {
  weekdays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
  days: [{ ...days[0], entries: [entry("ExtraordinarilyLongUnbrokenMeetingNameWithNoWhitespace", 0)] },
    { ...days[1], amount: "CHF 123’456’789.00", tone: "positive" }, ...days.slice(2, 7)],
  view: "week",
} };
export const Loading: Story = { args: { loading: true } };
export const Empty: Story = { args: { days: [] } };
export const ErrorState: Story = { args: { error: "Calendar unavailable" } };
export const Disabled: Story = { args: { disabled: true } };
