import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CalendarNavigation, type CalendarNavigationProps } from "./index";

function makeProps(): CalendarNavigationProps {
  return {
    periodLabel: "December 2026",
    view: "month",
    onPrevious: vi.fn(),
    onToday: vi.fn(),
    onNext: vi.fn(),
    onViewChange: vi.fn(),
  };
}

describe("CalendarNavigation", () => {
  it("requests period changes without changing the host label or submitting forms", async () => {
    const props = makeProps();
    const user = userEvent.setup();
    const submit = vi.fn();
    render(<form onSubmit={submit}><CalendarNavigation {...props} /></form>);
    await user.click(screen.getByRole("button", { name: "Previous month" }));
    await user.click(screen.getByRole("button", { name: "Today" }));
    await user.click(screen.getByRole("button", { name: "Next month" }));
    expect(props.onPrevious).toHaveBeenCalledTimes(1);
    expect(props.onToday).toHaveBeenCalledTimes(1);
    expect(props.onNext).toHaveBeenCalledTimes(1);
    expect(submit).not.toHaveBeenCalled();
    expect(screen.getByText(props.periodLabel)).toHaveAttribute("aria-live", "polite");
  });

  it("moves focus by arrow and requests a view only on activation", async () => {
    const props = makeProps();
    const user = userEvent.setup();
    const { rerender } = render(<CalendarNavigation {...props} />);
    const month = screen.getByRole("radio", { name: "Month", checked: true });
    const week = screen.getByRole("radio", { name: "Week" });
    await user.click(month);
    await user.keyboard("{ArrowRight}");
    await waitFor(() => expect(week).toHaveFocus());
    expect(props.onViewChange).not.toHaveBeenCalled();
    await user.keyboard("{Enter}");
    expect(props.onViewChange).toHaveBeenCalledWith("week");
    expect(month).toHaveAttribute("aria-checked", "true");
    rerender(<CalendarNavigation {...props} view="week" periodLabel="28 Dec – 3 Jan" />);
    expect(week).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("button", { name: "Previous week" })).toBeVisible();
    expect(screen.getByText("28 Dec – 3 Jan")).toBeVisible();
    await user.keyboard("{ArrowLeft}");
    await waitFor(() => expect(month).toHaveFocus());
    await user.keyboard(" ");
    expect(props.onViewChange).toHaveBeenLastCalledWith("month");
  });

  it("disables all five controls and preserves localized labels", () => {
    const { container } = render(
      <CalendarNavigation
        {...makeProps()}
        disabled
        labels={{ navigation: "Kalender", previous: "Zurück", next: "Weiter",
          today: "Heute", view: "Ansicht", month: "Monat", week: "Woche" }}
      />
    );
    expect(screen.getByRole("navigation", { name: "Kalender" })).toBeVisible();
    expect(screen.getByRole("radiogroup", { name: "Ansicht" })).toBeVisible();
    for (const name of ["Zurück", "Heute", "Weiter", "Monat", "Woche"]) {
      expect(screen.getByRole(/Monat|Woche/.test(name) ? "radio" : "button", { name })).toBeDisabled();
    }
    expect(container.querySelectorAll("button")).toHaveLength(5);
  });
});
