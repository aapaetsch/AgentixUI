import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CalendarAgenda, type CalendarAgendaProps } from ".";

const props: CalendarAgendaProps<string> = {
  sections: [
    { date: "2027-01-01", label: "1 janvier", today: true, items: ["Meeting"] },
    { date: "2026-12-31", label: "31 décembre", disabled: true, items: [] },
    { date: "2026-12-30", label: "30 décembre", items: ["Review"] },
  ],
  selectedDate: "2027-01-01",
  onSelectDate: () => undefined,
  renderItem: item => item,
  getItemKey: item => item,
};

describe("CalendarAgenda", () => {
  it("moves in supplied order, skips disabled headings and waits for the controlled selection", async () => {
    const user = userEvent.setup();
    const onSelectDate = vi.fn();
    const { rerender } = render(<CalendarAgenda {...props} onSelectDate={onSelectDate} />);
    const [first, middle, last] = screen.getAllByRole("button");
    expect(first).toHaveAttribute("aria-current", "date");
    expect(middle).toBeDisabled();
    await user.tab();
    await user.keyboard("{ArrowDown}");
    expect(last).toHaveFocus();
    await user.keyboard("{ArrowUp}");
    expect(first).toHaveFocus();
    await user.keyboard("{End}");
    expect(onSelectDate).not.toHaveBeenCalled();
    await user.keyboard("{Enter}");
    expect(onSelectDate).toHaveBeenCalledWith("2026-12-30");
    expect(first).toHaveAttribute("aria-pressed", "true");
    rerender(<CalendarAgenda {...props} selectedDate="2026-12-30" />);
    expect(last).toHaveAttribute("aria-pressed", "true");
    await user.keyboard("{Home}");
    expect(first).toHaveFocus();
  });

  it("keeps every item independently actionable without selecting its date", async () => {
    const user = userEvent.setup();
    const onSelectDate = vi.fn();
    const onItem = vi.fn();
    const items = Array.from({ length: 16 }, (_, index) => String(index + 1));
    render(
      <CalendarAgenda
        {...props}
        disabled
        sections={[{ ...props.sections[0], items }]}
        onSelectDate={onSelectDate}
        renderItem={(item, section) => (
          <button onClick={() => onItem(item, section.date)}>Item {item}</button>
        )}
      />
    );
    expect(screen.getByRole("button", { current: "date" })).toBeDisabled();
    expect(screen.getAllByRole("listitem").map(row => row.textContent)).toEqual(items.map(id => "Item " + id));
    await user.click(screen.getByRole("button", { name: "Item 16" }));
    expect(onItem).toHaveBeenCalledWith("16", "2027-01-01");
    expect(onSelectDate).not.toHaveBeenCalled();
  });

  it("announces loading, error and empty states and preserves empty dates", () => {
    const { rerender } = render(<CalendarAgenda {...props} loading />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading agenda");
    rerender(<CalendarAgenda {...props} error="Unavailable" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Unavailable");
    rerender(<CalendarAgenda {...props} sections={[]} emptyMessage="Nothing planned" />);
    expect(screen.getByRole("status")).toHaveTextContent("Nothing planned");
    rerender(<CalendarAgenda {...props} />);
    expect(screen.getByText("No items")).toBeVisible();
  });

  it("rejects duplicate section dates", () => {
    expect(() => render(
      <CalendarAgenda {...props} sections={[props.sections[0], props.sections[0]]} />
    )).toThrow(RangeError);
  });
});
