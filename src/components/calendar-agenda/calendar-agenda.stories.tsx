import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { Button } from "../button";
import { CalendarAgenda, type CalendarAgendaSection } from ".";

interface Item {
  id: string;
  label: string;
  group: string;
}

const sections: CalendarAgendaSection<Item>[] = [
  { date: "2026-12-30", label: "Wednesday, December 30", today: true,
    items: [{ id: "meeting", group: "Team", label: "Meeting" }] },
  { date: "2026-12-31", label: "Thursday, December 31", disabled: true, items: [] },
  { date: "2027-01-01", label: "Friday, January 1",
    items: [{ id: "review", group: "Design", label: "Review" }] },
];

function Example({ dates = sections, disabled, loading, error }: {
  dates?: readonly CalendarAgendaSection<Item>[];
  disabled?: boolean;
  loading?: boolean;
  error?: string;
}) {
  const [selectedDate, setSelectedDate] = React.useState("2027-01-01");
  const [selectedItem, setSelectedItem] = React.useState("");
  return (
    <CalendarAgenda
      className="mx-auto max-w-lg"
      sections={dates}
      selectedDate={selectedDate}
      onSelectDate={setSelectedDate}
      loading={loading}
      error={error}
      disabled={disabled}
      getItemKey={item => item.id}
      renderItem={(item, section) => (
        <Button
          type="button"
          disabled={disabled || section.disabled}
          aria-pressed={selectedItem === item.id}
          colorStyle={selectedItem === item.id ? "tonal" : "ghost"}
          className="h-auto min-h-11 w-full justify-between whitespace-normal p-2 text-start aria-pressed:underline"
          onClick={() => setSelectedItem(item.id)}
        >
          <span className="min-w-0">{item.label}</span>
          <span className="text-xs">{item.group}</span>
        </Button>
      )}
    />
  );
}

const meta = {
  title: "Components/CalendarAgenda",
  component: CalendarAgenda,
  parameters: { layout: "padded" },
} satisfies Meta<typeof CalendarAgenda>;
export default meta;
type Story = StoryObj<typeof Example>;

export const Default: Story = { render: () => <Example /> };
export const Disabled: Story = { render: () => <Example disabled /> };
export const Loading: Story = { render: () => <Example loading /> };
export const Empty: Story = { render: () => <Example dates={[]} /> };
export const ErrorState: Story = { render: () => <Example error="Unable to load the agenda." /> };

const denseDate = {
  ...sections[2],
  label: "Friday, January 1 — Planning and review sessions",
  items: Array.from({ length: 16 }, (_, i) => ({
    id: String(i),
    label: i === 0 ? "PlanningSessionWithAnUnbrokenReferenceNumber1234567890" : "Session " + (i + 1),
    group: ["Design", "Research", "Writing", "Team"][i % 4],
  })),
};

export const Dense: Story = {
  render: () => (
    <div className="dark mx-auto max-w-[21.875rem] bg-background p-3">
      <Example dates={[denseDate]} />
    </div>
  ),
};
