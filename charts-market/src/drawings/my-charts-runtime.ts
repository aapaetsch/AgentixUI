import type {DrawingState, MarketTime} from '../core';
import type {MyChartsDrawingContent} from './my-charts-catalog';

export const MY_CHARTS_REGRESSION_METHOD = 'ols-close-bar-index-v1' as const;

export interface MarketDrawingRetainedResultKey {
  drawingId: string;
  geometryKey: string;
  contextKey: string;
  method: string;
}

export interface MarketDrawingRegressionSample {
  time: MarketTime;
  fitted: number;
  upper: number;
  lower: number;
}

export type MarketDrawingRegressionResult = MarketDrawingRetainedResultKey & (
  | {status:'available';provenanceLabel:string;segments:readonly (readonly MarketDrawingRegressionSample[])[]}
  | {status:'loading'|'unavailable'|'error';message:string}
);

export type MarketDrawingContentView =
  | {kind:'image';status:'ready';src:string;alt:string}
  | {kind:'image';status:'loading'|'unavailable'|'error';message:string}
  | {kind:'post'|'idea';status:'idle'|'loading'|'unavailable'|'error';message?:string}
  | {kind:'post'|'idea';status:'ready';title:string;description?:string;siteName?:string};

export type MarketDrawingBoundContentView = MarketDrawingContentView & {
  drawingId: string;
  contentKey: string;
  contextKey: string;
};

export type MarketDrawingContentAction = 'select-image' | 'load-preview' | 'open-source';

/** Host-validated authored content for the active tool and editor context. */
export interface MarketDrawingCreationContent {
  contextKey: string;
  content: MyChartsDrawingContent;
}

export interface MarketDrawingRuntimeInputs {
  /** Provide before placement. Clear this value to cancel staged content. */
  creationContent?: MarketDrawingCreationContent;
  regressionById?: Readonly<Record<string,MarketDrawingRegressionResult>>;
  calculationContextKey?: string;
  contentById?: Readonly<Record<string,MarketDrawingBoundContentView>>;
  contentContextKey?: string;
  onContentIntent?: (drawingId:string,action:MarketDrawingContentAction)=>void;
  /** Format the exact authored decimal in the host's admitted currency and precision. */
  formatPrice?: (authoredDecimal:string)=>string;
}

/** Runtime result admission uses an ordered key over authored content. */
export function marketDrawingContentKey(drawing: Readonly<DrawingState>): string {
  const content=drawing.parameters.content as Record<string,unknown>|undefined;
  return JSON.stringify([drawing.type,drawing.version,content?.kind,content?.assetRef,content?.alt,content?.sourceRef,content?.title,content?.body]);
}

export function myChartsContentView(drawing: DrawingState, runtime?: MarketDrawingRuntimeInputs): MarketDrawingContentView | undefined {
  const view=runtime?.contentById?.[drawing.id];
  if (!view||!runtime?.contentContextKey||view.drawingId!==drawing.id||view.kind!==drawing.type
    ||view.contextKey!==runtime.contentContextKey||view.contentKey!==marketDrawingContentKey(drawing)) return undefined;
  return view;
}
