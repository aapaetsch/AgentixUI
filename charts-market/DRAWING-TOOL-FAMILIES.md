# My Charts drawing tools

Use `drawingToolProfile="my-charts-v1"` on `TechnicalChartView` or `MarketChart` to enable the shared 42-tool profile. `drawingToolIds` restricts the picker and the active placement tool. Saved drawings still resolve by their renderer ID when the picker omits that ID.

## Catalog and persisted drawings

The root and `/drawings` source entry points export `MY_CHARTS_DRAWING_PROFILE`, `myChartsDrawingCatalog`, `myChartsDrawingTool(id)`, `myChartsDrawingKindById`, and `myChartsDrawingIdByKind`. The [catalog source](src/drawings/my-charts-catalog.ts) enumerates every wire and renderer pair, including the existing `trend_line`, `horizontal_line`, `vertical_line`, and `rectangle` wire keys. The product adapter owns wire-kind persistence and admission.

```ts
import {
  MY_CHARTS_DRAWING_PROFILE,
  myChartsDrawingCatalog,
  myChartsDrawingIdByKind,
  type MyChartsDrawingId,
  type MyChartsDrawingKind,
  type MyChartsDrawingTool,
} from 'aapaetsch-charts-market/drawings';

const allowed = [
  myChartsDrawingIdByKind.trend_line,
  myChartsDrawingIdByKind.price_note,
  myChartsDrawingIdByKind.regression_trend,
] satisfies MyChartsDrawingId[];
const spec: MyChartsDrawingTool | undefined =
  myChartsDrawingCatalog.find(tool => tool.id === allowed[0]);
```

Each catalog entry has the stable `id`, `rendererId`, `wireKind`, `version`, `label`, `category`, `minimumAnchors`, `maximumAnchors`, `handleRoles`, `input`, `parameterSchema`, `defaultParameters`, `presentationFields`, and `contentFields`. The groups contain 13 lines and channels, 16 brushes, arrows and shapes, and 13 text, note and content tools.

Price note version 2 uses one anchor. Version 1 still uses its two ordered anchors. Regression version 2 declares the supplied-result profile. A version 1 Regression trend opened in this profile also requires admitted supplied samples. Omission of the profile follows the built-in catalog and renderer path.

Coordinates use the existing ordered `DrawingPoint[]`, including exact `utcTimeText` and `priceText` when available. The controlled editor emits exact decimal and UTC values in `DrawingChangeMetadata.exactCoordinates`. The Coordinates tab accepts explicit UTC with up to six fractional digits. Calendar-aware placement uses the engine ruler. The profile captures unsnapped authored points.

## Give the editor content before placement

Provide `drawingEditor.contextKey` for the current account and listing. The host stages validated authored content in `drawingEditor.runtime.creationContent` before chart placement. The context must equal the current editor context, and the content discriminator must equal the active tool ID. When `contextKey` is omitted, the editor uses `runtime.contentContextKey` for this binding. Set `creationContent` to `undefined` when the host cancels staging. Context or staged-content changes discard an unfinished content gesture.

```ts
import type {
  MarketDrawingCreationContent,
  MarketDrawingEditorOptions,
  MyChartsDrawingContent,
} from 'aapaetsch-charts-market/drawings';

const contextKey = 'account-4|listing-12';
const placement: MarketDrawingCreationContent = {
  contextKey,
  content: { kind: 'image', assetRef: 'asset-27', alt: 'Revenue by quarter' },
};

const drawingEditor: MarketDrawingEditorOptions = {
  active: true,
  contextKey,
  runtime: { creationContent: placement },
  canAlertDrawing: drawing =>
    ['trend-line', 'horizontal-line', 'rectangle'].includes(drawing.type),
  onAlertIntent: drawingId => openAlertInspector(drawingId),
};

// Pass drawingEditor, drawingToolProfile and drawingToolIds to TechnicalChartView.
// With controlled state.activeDrawingTool set to 'image', place the two box corners.
```

The editor copies only the typed authored content into `DrawingState.parameters.content` along with the final anchors in the single create transaction. Missing, invalid, cancelled, stale or mismatched content blocks pointer, touch and keyboard creation with a polite visible status. The host can stage a blank editable Table explicitly with `{kind:'table', cells:[['']]}`.

| Kind | Authored content |
| --- | --- |
| Table | A rectangular grid of 1–12 rows and 1–8 columns. Cells contain up to 120 Unicode code points of plain text. Edit cells in the Text tab with tabs between columns and a newline between rows. |
| Image | An authorized opaque `assetRef` and a plain `alt` string. The renderer falls back to runtime alt text or “Drawing image” for blank alt. Image fitting defaults to contain and can stretch to the two-anchor box. |
| Post | A nonblank host-admitted `sourceRef` used as a reference by host actions. |
| Idea | Plain `title` and `body` with an optional host-admitted `sourceRef`. Without a source reference, provide a nonblank title and body. |

Plain text settings and content strings use the existing limit of 2,000 Unicode code points per field. The host enforces the document-wide budget and validates asset ownership and canonical source references. Runtime media URLs, preview text, errors and callbacks remain in the runtime options. The shared chart requests preview work through `onContentIntent(drawingId, 'load-preview')` only after an explicit action. `'select-image'` and `'open-source'` also send the unchanged drawing ID and let the host act. A failed preview keeps the source action available. Inactive editors can display admitted content and suppress placement and contextual actions.

`MarketDrawingBoundContentView` extends the discriminated image or card view with `drawingId`, `contentKey`, and `contextKey`. Use `marketDrawingContentKey(drawing)` on the saved object and pass the current `contentContextKey` in the runtime. The renderer clears mismatches in kind, ID, authored content and host context. Supply an authorized media source with `{kind:'image', status:'ready', src, alt}`; supply preview title, description and site name as structured plain text.

## Supplied financial evidence

`MarketDrawingRuntimeInputs.regressionById` accepts `MarketDrawingRegressionResult`. Results bind to the drawing ID, `marketDrawingGeometryKey(drawing)`, the current `calculationContextKey`, and `MY_CHARTS_REGRESSION_METHOD` (`ols-close-bar-index-v1`). Put the admitted listing, interval, currency, basis, retained bar identity and revision in the context key. The geometry key is ordered and includes exact authored values, so reversing endpoints requires rebinding the result even though the renderer accepts sample times in ascending order.

An available result includes a `provenanceLabel` and ordered `segments` of `{time, fitted, upper, lower}` samples. Each time must be inside the inclusive endpoint window and strictly increase across all segments. Values must be finite and preserve lower, centre and upper order. The renderer displays runs of two or more projectable samples, splits at host gaps and failed projections, and keeps editable anchor markers and a status when no fit is displayable. It does not extrapolate samples or fill missing intervals. The method ID identifies host-supplied ordinary least squares of close on the admitted completed-bar sequence. The host must settle coverage, gaps, insufficient bars, band definition, endpoint inclusion and invalidation before admitting a result.

Info line uses `MarketDrawingSuppliedStatistics` with matching geometry and statistics context. Distance in CSS pixels and angle in degrees come from the current view. Price note and Price label pass the exact authored decimal to `runtime.formatPrice`, with the authored decimal as the fallback. Alert intents require the exact legacy renderer type, current visibility, active editor and the optional eligibility predicate. Locked eligible drawings retain the intent.

## Placement and limits

Two-point tools support drag and two placements. Multi-anchor tools place anchors in the listed order. In chart focus, arrow keys move the placement cursor, Space places a point, Enter completes a variable or freehand keyboard draft, Backspace removes a tentative vertex, and Escape cancels. Touch drafts offer Finish or Cancel as applicable. The Coordinates tab provides keyboard edits for selected anchors. Incomplete and degenerate drafts retain their editing state until corrected or cancelled.

The candidate captures up to 1,024 raw pointer samples, retaining the initial samples and updating the final sample at capacity. Completion simplifies in the projected plane and retains up to 256 original chart-space points, including both endpoints. Path and Polyline take 2–64 vertices. Closure requires at least three. Supplied regression accepts up to 4,096 samples. The consumer still needs to approve these budgets and the overflow behavior for adoption.

Use the per-entry schema for style minima, maxima, and defaults. Common line widths remain integer 1–5. Brush defaults to a 2px stroke and supports 1–12px. Highlighter defaults to 12px at 25% opacity and supports 1–32px via `strokeThickness`. Both support 5–100% opacity. Typography is 8–48px. Filled geometry uses the same projected primitives for paint and hit testing.

## Candidate review

Before dependency admission, obtain an immutable source commit and a sealed candidate archive with its exact package name and version, SHA-256 and SRI. Review its full file and source-map inventory, public declarations and exports, CSS diff, manifest and dependencies, MIT license and NOTICE, lifecycle and executable artifacts, advisory findings, and runtime network behavior. Collect package and subpath smoke receipts, build and browser evidence, and source-to-archive provenance. Compare the archive and source against the pinned package and record reproducibility evidence or differences. Publication, exact direct dependency and lock review, scripts-disabled resolution and installation, and installed-byte verification require separate authorization.

Product acceptance still owns saved revisions and stale writes, account and listing isolation beyond the renderer, source and media authorization, alert save and eligibility review, rollout and rollback with existing and new drawings, and physical-device accessibility and input checks.

## Offline verification

- React 19.2.8 and TypeScript 5.9.3 passed the chart source check and isolated story typecheck. Run `node node_modules/typescript/bin/tsc -p charts-market/tsconfig.json --noEmit --incremental false` and repeat with `-p .mycharts-drawing-tool-validation/tsconfig.stories.json`.
- The chart suite passed 734 tests in 76 files. The focused My Charts run passed 104 tests in two files. Run `node node_modules/vitest/vitest.mjs run --config .mycharts-drawing-tool-validation/vitest.config.mts --configLoader runner --no-cache --maxWorkers 6`. Append `my-charts` to filter the suite.
- Run `node .mycharts-drawing-tool-validation/browser.mjs` to exercise the portable Storybook fixtures in headless Chrome with browser networking blocked. Chrome 158 passed at 320, 390 and 820 CSS pixels. The browser check covers supplied and stale regression, exact alert type, picker search and keyboard cubic placement, content gating and Table creation, authorized image display, explicit Post preview, the read-only Board, and document overflow.
- The tests cover all catalog entries and placement modes, with representative controlled editing and undo/redo. Full per-tool interaction lifecycles, physical devices, the full contrast and enlargement matrix, and product integration and rollback acceptance remain open. The local run exercises Storybook fixtures directly. Storybook manager and static build receipts, package build, emitted declarations and package-module smoke checks remain release work.
