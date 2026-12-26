import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react";
import type { CalendarView } from "../calendar-grid";
import { CalendarNavigation, type CalendarNavigationProps } from "./index";

const periods = {
  month: ["November 2026", "December 2026", "January 2027"],
  week: ["21 – 27 December 2026", "28 December 2026 – 3 January 2027", "4 – 10 January 2027"],
};

const germanPeriods = {
  month: ["November 2026", "Dezember 2026", "Januar 2027"],
  week: ["21. – 27. Dezember 2026", "Montag, 28. Dezember 2026 bis Sonntag, 3. Januar 2027", "4. – 10. Januar 2027"],
};

function Example({ view: initialView, periodLabel, ...props }: CalendarNavigationProps) {
  const labels = props.lang === "de" ? germanPeriods : periods;
  const [view, setView] = React.useState<CalendarView>(initialView);
  const [index, setIndex] = React.useState(1);
  return (
    <CalendarNavigation
      {...props}
      view={view}
      periodLabel={index === 1 && view === initialView ? periodLabel : labels[view][index]}
      onPrevious={() => setIndex((i) => (i + 2) % 3)}
      onNext={() => setIndex((i) => (i + 1) % 3)}
      onToday={() => setIndex(1)}
      onViewChange={setView}
    />
  );
}

const meta: Meta<typeof CalendarNavigation> = {
  title: "Components/CalendarNavigation",
  component: CalendarNavigation,
  tags: ["autodocs"],
  args: { view: "month", periodLabel: periods.month[1] },
  render: (args) => <Example key={args.view} {...args} />,
};
export default meta;
type Story = StoryObj<typeof CalendarNavigation>;

export const Month: Story = {};
export const Week: Story = { args: { view: "week", periodLabel: periods.week[1] } };
export const Disabled: Story = { args: { disabled: true } };
export const Narrow: Story = {
  decorators: [(Story) => <div className="max-w-[21.875rem]"><Story /></div>],
  args: {
    view: "week",
    lang: "de",
    periodLabel: germanPeriods.week[1],
    labels: {
      navigation: "Kalender", previous: "Zurück", next: "Weiter", today: "Heute",
      view: "Ansicht", month: "Monatsansicht", week: "Wochenansicht",
    },
  },
};
