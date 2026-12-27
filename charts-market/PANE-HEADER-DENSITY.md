# Compact unified pane headers

Opt in on TechnicalChartView when using instrumentReadout:

```tsx
<TechnicalChartView
  {...chartProps}
  instrumentReadout={{ name: 'Synthetic Instruments', period: '1D', currency: 'USD' }}
  appearance={{ height: 540, paneHeaderDensity: 'compact' }}
/>
```

The public appearance.paneHeaderDensity option accepts 'default' | 'compact'. Omission
and 'default' retain existing geometry. Compact applies only to unified headers
(with instrumentReadout); Board readoutSpacing and non-unified charts remain
independent. This is runtime presentation, outside saved pane weights, viewports,
calculation keys, supplied values, admission and financial identities.

At a 16px root font, compact menu, earnings and reorder targets are 28 CSS pixels
for the primary fine pointer. A primary coarse pointer retains 44px targets and a
visible menu trigger. Controls occupy the header, without negative reorder margins.
Narrow price identity padding follows the same responsive control size. Text sizes
are unchanged. Identity and study captions wrap; complete OHLC/value text remains
available in existing accessible labels and titles. Headers grow with their actual
contents; 28px is a single-line oscillator target, never a fixed maximum. Font
scaling and long/wrapped content can require more height.

The existing ResizeObserver measures the entire header. Its rounded-up height
continues through presentation.paneHeaderHeights to scales, grid, clipping,
reference labels and pointer inspection. Runtime pane minima retain the existing
bottom allowance and at least 48px of plot body. Unified collapsed allocation also
follows the measured header (at least 28px), including 44px coarse controls; authored
minimums and saved sizes remain untouched. Hosts must honor existing available-height
overflow feedback when many panes or wrapped labels exceed their slot.

Use the existing pane menu for collapse/expand, maximize/restore and editing.
Workspace reorder supports pointer drag and ArrowUp/ArrowDown. Existing resize,
earnings details and keyboard focus return remain available. No provider data,
indicator formulas, selectors into host DOM, new dependencies or CSS patches are
required. See the Pane Header Density Storybook comparison and synthetic fixtures.

Validation and the sealed local candidate are recorded under
.mycharts-pane-header-density-validation/ in the repository root. Publication and
exact consumer version/lock/install adoption require their separate reviews.
