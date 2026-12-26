import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CalendarGrid, type CalendarGridProps, type CalendarDay } from "./index";
import { assertCalendarDates } from "./calendar-dates";

const dates = [
  "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03",
  "2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07", "2027-01-08", "2027-01-09", "2027-01-10",
];
function day(date: string): CalendarDay {
  return { date, label: "Day " + date.slice(-2), outsideMonth: date.startsWith("2026"),
    today: date === dates[4], entries: [], counts: [] };
}
const props: CalendarGridProps = {
  weekdays: ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"],
  days: dates.map(day), selectedDate: dates[3], view: "month", onSelectDate: () => {},
};
const cell = (index: number) => screen.getByRole("button", { name: new RegExp(dates[index]) });

describe("CalendarGrid", () => {
  it("moves focus across weeks and year boundaries, leaving selection to the caller", async () => {
    const user = userEvent.setup();
    const onSelectDate = vi.fn();
    const { rerender } = render(<CalendarGrid {...props} onSelectDate={onSelectDate} />);
    expect(screen.getAllByRole("columnheader")).toHaveLength(7);
    expect(cell(4)).toHaveAttribute("aria-current", "date");
    await user.tab();
    expect(cell(3)).toHaveFocus();
    await user.keyboard("{ArrowRight}{ArrowDown}");
    expect(cell(11)).toHaveFocus();
    await user.keyboard("{ArrowUp}{ArrowLeft}{ArrowRight}");
    expect(cell(4)).toHaveFocus();
    expect(onSelectDate).not.toHaveBeenCalled();
    await user.keyboard("{Enter} ");
    expect(onSelectDate.mock.calls).toEqual([[dates[4]], [dates[4]]]);
    expect(within(screen.getByRole("gridcell", { selected: true })).getByRole("button")).toBe(cell(3));
    rerender(<CalendarGrid {...props} selectedDate={dates[4]} />);
    expect(within(screen.getByRole("gridcell", { selected: true })).getByRole("button")).toBe(cell(4));
    expect(cell(4)).toHaveFocus();
  });

  it("skips disabled cells, stays within a partial week and restores a single tab stop", async () => {
    const user = userEvent.setup();
    const days = props.days.slice(0, 6).map((value, i) => ({ ...value, disabled: i === 3 }));
    const onSelectDate = vi.fn();
    const { rerender } = render(<CalendarGrid {...props} days={days} view="week" onSelectDate={onSelectDate} />);
    await user.tab();
    expect(cell(4)).toHaveFocus();
    await user.keyboard("{ArrowLeft}{ArrowUp}");
    expect(cell(2)).toHaveFocus();
    await user.keyboard("{ArrowRight}{ArrowRight}{ArrowRight}");
    expect(cell(5)).toHaveFocus();
    await user.tab();
    expect(cell(4)).toHaveAttribute("tabindex", "0");
    await user.click(cell(3));
    expect(onSelectDate).not.toHaveBeenCalled();
    await user.click(cell(0));
    expect(onSelectDate).toHaveBeenCalledWith(dates[0]);
    rerender(<CalendarGrid {...props} disabled />);
    expect(screen.getAllByRole("button").every(button => button.hasAttribute("disabled"))).toBe(true);
  });

  it("preserves ISO keys, supplied labels and opaque amounts around leap day and DST", () => {
    const days = ["2024-02-29", "2026-03-08", "2026-11-01"].map(date => ({
      ...day(date), label: "日曜日", tone: "negative" as const, amount: "CHF +1’234.50",
    }));
    const { container } = render(<CalendarGrid {...props} days={days} />);
    expect(Array.from(container.querySelectorAll("time"), node => node.dateTime)).toEqual(days.map(d => d.date));
    expect(screen.getAllByRole("button", { name: /日曜日.*negative.*CHF \+1’234.50/ })).toHaveLength(3);
    expect(screen.getAllByText("CHF +1’234.50")).toHaveLength(3);
    expect(screen.getAllByText("↓")).toHaveLength(3);
  });

  it("exposes every event and every group even with missing or incomplete totals", () => {
    const entries = Array.from({ length: 16 }, (_, i) => ({
      id: String(i), group: "Group " + i % 4, color: "red", label: "Workshop " + i,
    }));
    const dense = { ...day(dates[0]), entries };
    const { rerender } = render(<CalendarGrid {...props} days={[dense]} />);
    for (const { label } of entries) expect(cell(0).getAttribute("aria-label")).toContain(label);
    expect(within(cell(0)).getAllByText("4")).toHaveLength(4);
    const counts = [{ label: "Combined", count: 16, color: "blue" }];
    rerender(<CalendarGrid {...props} days={[{ ...dense, counts }]} />);
    expect(cell(0)).toHaveAccessibleName(/Combined 16/);
    rerender(<CalendarGrid {...props} days={[{ ...dense, counts: [{ ...counts[0], count: 4 }] }]} />);
    expect(cell(0)).toHaveAccessibleName(/Group 3 4/);
    rerender(<CalendarGrid {...props} days={[{ ...dense, entries: [], counts }]} />);
    expect(within(cell(0)).getByText("16")).toBeInTheDocument();
  });

  it("rejects duplicates, timestamps, impossible dates and malformed weekday lists", () => {
    expect(() => renderToStaticMarkup(<CalendarGrid {...props} days={[day(dates[1]), day(dates[1])]} />))
      .toThrow(/Duplicate calendar date/);
    for (const date of ["2026-02-29", "2026-01-01T00:00Z", "03/08/26", "2026-13-01"]) {
      expect(() => assertCalendarDates([{ date }])).toThrow(RangeError);
    }
    expect(() => renderToStaticMarkup(<CalendarGrid {...props} weekdays={["Mon"]} />)).toThrow(/seven/);
  });

  it("announces empty, loading and error states without active cells", () => {
    const { rerender } = render(<CalendarGrid {...props} days={[]} emptyMessage="Nothing here" />);
    expect(screen.getByRole("status")).toHaveTextContent("Nothing here");
    rerender(<CalendarGrid {...props} loading />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading");
    rerender(<CalendarGrid {...props} error="Offline" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Offline");
    expect(screen.queryByRole("button")).toBeNull();
  });
});
