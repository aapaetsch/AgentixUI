import * as React from 'react';
import {cn} from 'aapaetsch-ui-kit';
import type {MyChartsDrawingId} from './my-charts-catalog';

/** Original rounded-outline drawing glyphs. Coordinates are icon geometry only. */
export const myChartsDrawingIconPaths = {
  'trend-line':'M5 19 19 5 M3 17h4v4H3z M17 3h4v4h-4z',
  ray:'M3 21 21 3 M5 15h4v4H5z M17 3h4v4',
  'info-line':'M4 19 18 5 M3 17h3v3H3z M17 4h3v3h-3z M13 16h8v5h-8z M16 18h2',
  'extended-line':'M2 22 22 2 M7 14h3v3H7z M14 7h3v3h-3z',
  'trend-angle':'M4 19 20 5 M4 19h17 M11 19a7 7 0 0 0-2-5',
  'horizontal-line':'M2 12h7m6 0h7 M9 10h6v4H9z',
  'horizontal-ray':'M4 12h18 M2 10h4v4H2z',
  'vertical-line':'M12 2v7m0 6v7 M10 9h4v6h-4z',
  'cross-line':'M12 2v7m0 6v7 M2 12h7m6 0h7 M9 9h6v6H9z',
  'parallel-channel':'M3 16 17 2 M7 22 21 8 M6 13h3v3H6z M15 10h3v3h-3z',
  'regression-trend':'M3 14 18 3 21 10 6 21z M5 17 20 6 M9 15v1 M13 10v1 M16 9v1',
  'flat-top-bottom':'M3 6h18 M3 20 21 11 M3 17v3h3 M18 6h3v3',
  'disjoint-channel':'M3 7 20 3 M3 15 20 21 M3 5v4 M20 1v4 M3 13v4 M20 19v4',
  brush:'M3 19c5 3 4-5 7-5s3 5 7 1 2-8 4-11 M3 19l-1 3 4-1',
  highlighter:'M5 15 16 4l4 4L9 19z M4 16l4 4 M2 22h13 M15 5l4 4',
  'arrow-marker':'M3 18 20 4l-4 15-4-7z',
  arrow:'M3 21 20 4 M10 4h10v10',
  'arrow-mark-up':'M12 3 3 12h6v9h6v-9h6z',
  'arrow-mark-down':'M12 21 3 12h6V3h6v9h6z',
  rectangle:'M3 5h18v14H3z',
  'rotated-rectangle':'m3 11 12-8 6 10-12 8z',
  path:'M3 19 8 5l7 12 6-13 M17 5l4-1 1 4',
  circle:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
  ellipse:'M22 12a10 6 0 1 1-20 0 10 6 0 0 1 20 0z',
  polyline:'M3 18 8 5l7 12 6-10 M2 17h2v2H2z M7 4h2v2H7z M14 16h2v2h-2z M20 6h2v2h-2z',
  triangle:'M12 3 22 20H2z',
  arc:'M3 19a9 14 0 0 1 18 0 M2 18h2v2H2z M20 18h2v2h-2z',
  curve:'M3 20Q3 3 21 4 M2 19h2v2H2z M20 3h2v2h-2z M3 4h5 M3 4v5',
  'double-curve':'M3 19C3-4 21 28 21 5 M2 18h2v2H2z M20 4h2v2h-2z',
  text:'M4 6V3h16v3 M12 3v18 M8 21h8',
  note:'M5 3h14v13l-5 5H5z M14 21v-5h5 M8 7h8 M8 11h6',
  'price-note':'M5 3h14v14l-5 4H5z M8 8h8 M8 12h5 M17 16h5 M20 14v4',
  pin:'M12 22v-7 M7 3h10l-1 6 3 5H5l3-5z',
  table:'M3 4h18v16H3z M3 9h18 M3 14h18 M9 4v16 M15 4v16',
  callout:'M9 4h12v11H10l-8 6 3-9V4z M8 8h9 M8 11h6',
  comment:'M3 4h18v13H9l-6 4z M7 9h10 M7 13h6',
  'price-label':'M3 8h13l6 4-6 4H3z M7 10v4 M10 10v4',
  signpost:'M12 2v20 M3 5h15l4 4-4 4H3z M7 9h8',
  'flag-mark':'M5 22V3h14l-3 5 3 5H5',
  image:'M3 4h18v16H3z M3 18l6-7 5 5 3-3 4 5 M16 8h1',
  post:'M3 3h18v18H3z M7 7h10 M7 11h10 M7 15h5 M15 15l3 3 M18 15l-3 3',
  idea:'M9 18h6 M10 21h4 M8 14a7 7 0 1 1 8 0l-1 2H9z M12 6v4 M10 8h4',
} as const satisfies Record<MyChartsDrawingId,string>;

export interface DrawingToolIconProps extends React.SVGProps<SVGSVGElement> {
  /** A supported MyCharts catalog ID. Decorative by default; label the control. */
  toolId: MyChartsDrawingId;
}

export function DrawingToolIcon({toolId,className,...props}:DrawingToolIconProps) {
  return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...props} className={cn('size-6 shrink-0',className)}><path d={myChartsDrawingIconPaths[toolId]}/></svg>;
}
