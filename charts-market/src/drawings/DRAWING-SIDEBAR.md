# DrawingSidebar

`DrawingSidebar` is the opt-in MyCharts icon rail exported from
`aapaetsch-charts-market` and `aapaetsch-charts-market/drawings`. It is a companion
to `DrawingToolbar`; all existing toolbar defaults remain compatible. Use one
sidebar in place of the three product menus plus generic toolbar. It does not
own drawing geometry, financial results, persistence, history or shortcuts.

```tsx
import {DrawingSidebar, myChartsDrawingCatalog} from 'aapaetsch-charts-market/drawings';

<DrawingSidebar
  tools={myChartsDrawingCatalog.filter(tool => allowedIds.includes(tool.id))}
  drawingToolProfile="my-charts-v1"
  activeToolId={activeTool}
  onActiveToolChange={setActiveTool}
  keepDrawingMode={keepDrawing}
  onKeepDrawingModeChange={setKeepDrawing}
  canUndo={history.canUndo}
  canRedo={history.canRedo}
  onUndo={() => sendDrawingCommand({type:'undo'})}
  onRedo={() => sendDrawingCommand({type:'redo'})}
  onCancel={() => sendDrawingCommand({type:'cancel'})}
  canDelete={history.selectedIds.length > 0}
  onDelete={() => sendDrawingCommand({type:'delete'})}
  disabled={!activeChart || readOnly}
  theme="dark"
/>
```

For a composed `TechnicalChartView`, set `features.drawingRail=false`, forward
`activeToolId` to the existing controlled `state.activeDrawingTool`, forward
keep-drawing to `state.chrome.keepDrawingMode`, and use the existing
`drawingCommand={{id: uniqueRequestId, command}}` mailbox and
`onDrawingHistoryChange`. Keep `drawingToolProfile="my-charts-v1"` and the same
`drawingToolIds` allowlist on the chart. No additional chart prop is needed.
In a host-owned grid the sidebar accepts `className="sticky top-0 h-full
max-h-full"` and a bounded height via `style`; allocate its width once next to
the chart. The rail never changes width when a menu opens.

## Public types and props

The exact interfaces live in `drawing-sidebar.tsx`:

| API | Contract |
| --- | --- |
| `tools: readonly DrawingToolDefinition[]` | Required host allowlist; labels come from these entries. Only IDs in the supported profile can be enabled. No tools are inferred from renderer-private state. |
| `drawingToolProfile?: MarketDrawingToolProfile` | Optional explicit `my-charts-v1` (default). |
| `families?: readonly DrawingSidebarFamily[]` | Ordered family/section metadata, default `myChartsDrawingSidebarFamilies`. Families contain `id`, `label`, optional `defaultToolId` and ordered `sections`; sections contain `id`, `label`, `toolIds: readonly MyChartsDrawingId[]`. Use unique section IDs within a family. First occurrence owns a duplicate tool/family. Unsupported/absent tools and empty sections/families disappear. |
| `activeToolId?: string`, `onActiveToolChange(id: string \| undefined)` | Controlled tool; undefined is Pointer. An unknown/filtered active ID produces no enabled or pressed tool. The component does not rewrite the host's active ID when availability changes. |
| `rememberedTools?: DrawingSidebarRememberedTools` | Optional controlled `Readonly<Record<string, MyChartsDrawingId \| undefined>>`; omit for mount-local memory. No localStorage. |
| `onRememberedToolsChange?(next)` | Echo the full normalized map when controlled. Initial defaults, renderer active changes and catalog cleanup can notify; these are presentation state, never document writes. |
| `disabled?: boolean` | Default false. Disables cursor, creation, menus and every command; closes open menus. Host must apply the same read-only/inactive policy to the renderer. |
| `keepDrawingMode?`, `onKeepDrawingModeChange?(boolean)` | Rendered only when callback is supplied. Controlled toggle. |
| `canUndo?`, `canRedo?`, `onUndo?`, `onRedo?` | Only wired callbacks render; availability defaults false. No shortcuts are advertised or installed. |
| `canDelete?`, `onDelete?` | Selection deletion only; availability defaults false. |
| `onCancel?()` | Routes Escape from rail focus to the host's existing `{type:'cancel'}` drawing command, after a menu has closed. Omit to leave cancellation to chart focus. |
| `onRemoveAll?` | Optional separately named removal menu. Wire only when the host supports clearing drawings. |
| `theme?: 'light' \| 'dark' \| 'midnight'` | Omit for existing chart context / host variables. Explicit palettes apply to both rail and portaled menus. |
| `className?`, `style?`, `menuClassName?`, `menuStyle?` | Supported public styling boundary. CSS variable overrides in `style` also reach menus; `menuStyle` wins on menus. Use the kit's HSL variables, especially `--ring` for active-tool accent. No renderer-private CSS needed. |
| `portalContainer?: HTMLElement` | Explicit shared portal destination. Otherwise inherits chart portal context, then a containing `document.fullscreenElement`, then body. Fullscreen hosts should pass their container and rerender on fullscreenchange. |
| `id?`, `aria-label?`, `aria-describedby?`, `tabIndex?` | Root DOM/accessibility attributes; default label Drawing tools. |

`DrawingToolIcon` and `myChartsDrawingIconPaths` expose the original complete
42-ID icon mapping. `DrawingToolIconProps` extends SVG props with required
`toolId: MyChartsDrawingId`; glyphs are decorative by default. Existing shared
kit action icons retain their established rounded-outline family.

## Selection and keyboard contract

Default remembered tools are Trendline, Brush and Text, or the first supplied
entry if the default is absent. Main icons activate directly without opening a
menu. Chevrons open without selecting. A menu selection emits one active-tool
callback, updates the remembered icon, closes and returns focus to the chevron.
Renderer-driven active changes also update that family's memory. Removing a
remembered tool falls back to the first available family entry and discards the
obsolete memory; removing a family discards its memory. Remount to reset all
component-local memory. The controlled host must echo normalized memory maps.

Tab/Shift+Tab reach each main button and chevron. Enter/Space activate the focused
button. ArrowDown/Enter/Space on a chevron opens the shared menu; ArrowUp/Down,
Home/End and label typeahead navigate. Escape dismisses the open menu and stops
propagation before chart cancellation. Outside pointer dismissal preserves the
active tool. After dismissal, a second Escape from the returned chevron invokes `onCancel`
when wired to the existing chart cancel command. If omitted, focus the chart for
its existing Escape cancellation path. No global chart shortcuts are installed. There are no copied TradingView shortcut labels.

The desktop rail is 3.375rem wide with 2.25rem main controls and 2.5rem menu rows.
Narrow (<640px) and coarse-pointer targets use 2.75rem main controls and 1.75rem
chevrons in a 4.75rem rail. Icons are 1.5rem. Menus open to the right, use shared
collision handling and scroll internally inside available viewport height.
The rail itself scrolls if its host is shorter than its actions. Motion is
removed for reduced-motion preference. Active accent and neutral open-menu
state are separate; visible inset focus rings remain distinct.

## Validation boundary

The stories compose a real shared supplied-mode chart with synthetic bars and
existing command/history APIs. Local evidence is under
`.chart-drawing-sidebar-validation/`. Shared-fixture validation does not claim
product integration, publication or physical touchscreen/assistive-technology
acceptance. Product persistence/runtime and financial-result admission remain
host-owned and unchanged.
