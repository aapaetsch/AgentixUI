# CalendarNavigation

Import from the package root. The host supplies the period text and active view and handles every request. For example, a host can provide separate handlers for stepping through periods and returning to today.

```tsx
import { CalendarNavigation, type CalendarNavigationProps } from "aapaetsch-ui-kit";

function PeriodHeader(props: CalendarNavigationProps) {
  return <CalendarNavigation {...props} labels={{ today: "Go to today" }} />;
}
```

| Prop | Purpose |
| --- | --- |
| `periodLabel: string` | Localized text, announced politely on update |
| `view: CalendarView` | `"month"` or `"week"` |
| `onPrevious`, `onToday`, `onNext` | Required zero-argument callbacks |
| `onViewChange(view: CalendarView)` | Requests a different view |
| `disabled?: boolean` | Disables all five actions |
| `labels?: CalendarNavigationLabels` | Optional overrides for `navigation`, `previous`, `next`, `today`, `view`, `month`, `week` |

Pass native navigation attributes, including `className` and `dir`, to the root. Provide complete previous and next labels when localizing, since the English defaults include the view name. Use arrow keys to focus a view and Space or Enter to request it. Pressing the active view preserves the selection. The controls wrap within their container.
