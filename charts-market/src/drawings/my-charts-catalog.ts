import type {
  DrawingCoordinate, DrawingInputLifecycle, DrawingParameterSchema, DrawingState,
  DrawingToolDefinition, SerializableParameters,
} from '../core';
import {marketTimeKey} from '../core';

export const MY_CHARTS_DRAWING_PROFILE = 'my-charts-v1' as const;
export type MarketDrawingToolProfile = typeof MY_CHARTS_DRAWING_PROFILE;

export const MY_CHARTS_DRAWING_LIMITS = {
  rawStrokePoints: 1024, strokePoints: 256, pathPoints: 64, regressionSamples: 4096,
  tableRows: 12, tableColumns: 8, tableCellCharacters: 120, textCharacters: 2000,
} as const;

const lines = [
  ['trend_line', 'trend-line', 'Trendline', ['Start', 'End']],
  ['ray', 'ray', 'Ray', ['Origin', 'Direction']],
  ['info_line', 'info-line', 'Info line', ['Start', 'End']],
  ['extended_line', 'extended-line', 'Extended line', ['Start', 'End']],
  ['trend_angle', 'trend-angle', 'Trend angle', ['Start', 'End']],
  ['horizontal_line', 'horizontal-line', 'Horizontal line', ['Price']],
  ['horizontal_ray', 'horizontal-ray', 'Horizontal ray', ['Origin']],
  ['vertical_line', 'vertical-line', 'Vertical line', ['Time']],
  ['cross_line', 'cross-line', 'Crossline', ['Intersection']],
  ['parallel_channel', 'parallel-channel', 'Parallel channel', ['Baseline start', 'Baseline end', 'Parallel guide']],
  ['regression_trend', 'regression-trend', 'Regression trend', ['Window start', 'Window end']],
  ['flat_top_bottom', 'flat-top-bottom', 'Flat top/bottom', ['Sloped start', 'Sloped end', 'Flat price']],
  ['disjoint_channel', 'disjoint-channel', 'Disjoint channel', ['First start', 'First end', 'Second start', 'Second end']],
] as const;

const shapes = [
  ['brush', 'brush', 'Brush', ['Stroke start', 'Stroke end']],
  ['highlighter', 'highlighter', 'Highlighter', ['Stroke start', 'Stroke end']],
  ['arrow_marker', 'arrow-marker', 'Arrow marker', ['Tail', 'Tip']],
  ['arrow', 'arrow', 'Arrow', ['Tail', 'Tip']],
  ['arrow_mark_up', 'arrow-mark-up', 'Arrow mark up', ['Tip']],
  ['arrow_mark_down', 'arrow-mark-down', 'Arrow mark down', ['Tip']],
  ['rectangle', 'rectangle', 'Rectangle', ['First corner', 'Opposite corner']],
  ['rotated_rectangle', 'rotated-rectangle', 'Rotated rectangle', ['Edge start', 'Edge end', 'Width']],
  ['path', 'path', 'Path', ['Vertex']],
  ['circle', 'circle', 'Circle', ['Centre', 'Radius']],
  ['ellipse', 'ellipse', 'Ellipse', ['First corner', 'Opposite corner']],
  ['polyline', 'polyline', 'Polyline', ['Vertex']],
  ['triangle', 'triangle', 'Triangle', ['First vertex', 'Second vertex', 'Third vertex']],
  ['arc', 'arc', 'Arc', ['Start', 'End', 'Bend']],
  ['curve', 'curve', 'Curve', ['Start', 'End', 'Quadratic control']],
  ['double_curve', 'double-curve', 'Double curve', ['Start', 'End', 'First control', 'Second control']],
] as const;

const annotations = [
  ['text', 'text', 'Text', ['Text position']],
  ['note', 'note', 'Note', ['Note position']],
  ['price_note', 'price-note', 'Price note', ['Price']],
  ['pin', 'pin', 'Pin', ['Tip']],
  ['table', 'table', 'Table', ['Table position']],
  ['callout', 'callout', 'Callout', ['Pointer', 'Text position']],
  ['comment', 'comment', 'Comment', ['Comment position']],
  ['price_label', 'price-label', 'Price label', ['Price']],
  ['signpost', 'signpost', 'Signpost', ['Base']],
  ['flag_mark', 'flag-mark', 'Flag mark', ['Base']],
  ['image', 'image', 'Image', ['First corner', 'Opposite corner']],
  ['post', 'post', 'Post', ['Card position']],
  ['idea', 'idea', 'Idea', ['Card position']],
] as const;

type CatalogRow = (typeof lines | typeof shapes | typeof annotations)[number];
export type MyChartsDrawingId = CatalogRow[1];
export type MyChartsDrawingKind = CatalogRow[0];
export type MyChartsDrawingKindById = {[Row in CatalogRow as Row[1]]: Row[0]};
export type MyChartsDrawingIdByKind = {[Row in CatalogRow as Row[0]]: Row[1]};

type Family = 'lines' | 'shapes' | 'annotations';
export interface MyChartsDrawingTool extends DrawingToolDefinition {
  id: MyChartsDrawingId;
  rendererId: MyChartsDrawingId;
  wireKind: MyChartsDrawingKind;
  category: Family;
  version: 1 | 2;
  minimumAnchors: number;
  maximumAnchors: number;
  handleRoles: readonly string[];
  input: DrawingInputLifecycle;
  parameterSchema: DrawingParameterSchema;
  presentationFields: readonly string[];
  contentFields: readonly string[];
}

const common: DrawingParameterSchema = {
  color: {type:'color',label:'Color'},
  lineWidth: {type:'number',label:'Width',minimum:1,maximum:5,step:1},
  dashStyle: {type:'select',label:'Line style',options:['solid','dashed','dotted'].map(value=>({label:value,value}))},
};
const fill: DrawingParameterSchema = {
  fill: {type:'boolean',label:'Fill'},
  fillOpacity: {type:'number',label:'Fill opacity',minimum:0,maximum:0.5,step:0.05},
};
const extensions: DrawingParameterSchema = {
  extendLeft: {type:'boolean',label:'Extend left'}, extendRight: {type:'boolean',label:'Extend right'},
};
const channel: DrawingParameterSchema = {
  ...fill, showBoundaries:{type:'boolean',label:'Boundaries'}, showMidline:{type:'boolean',label:'Centre line'},
};
const marker: DrawingParameterSchema = {
  markerSize:{type:'number',label:'Marker size',minimum:6,maximum:36,step:1},
};
const filledShapes: readonly MyChartsDrawingId[] = ['rectangle','rotated-rectangle','circle','ellipse','triangle'];
const channelIds: readonly MyChartsDrawingId[] = ['parallel-channel','regression-trend','flat-top-bottom','disjoint-channel'];
const markerIds: readonly MyChartsDrawingId[] = ['arrow-marker','arrow','arrow-mark-up','arrow-mark-down','path','pin','flag-mark','signpost'];
const textIds: readonly MyChartsDrawingId[] = ['text','note','price-note','callout','comment','signpost'];
const textFields = ['text.value','text.color','text.fontSize','text.bold','text.italic','text.verticalAlignment','text.horizontalAlignment'];
const statisticsFields = ['statistics','statisticsPosition','alwaysShowStatistics'];

function catalogEntry(row: CatalogRow, category: Family): MyChartsDrawingTool {
  const [wireKind,id,label,handleRoles] = row;
  const count = handleRoles.length;
  const stroke = id === 'brush' || id === 'highlighter';
  const path = id === 'path' || id === 'polyline';
  const input: DrawingInputLifecycle = stroke
    ? {mode:'freehand',minimumPoints:2,maximumPoints:MY_CHARTS_DRAWING_LIMITS.strokePoints}
    : path ? {mode:'variable',minimumPoints:2,maximumPoints:MY_CHARTS_DRAWING_LIMITS.pathPoints}
    : {mode:count===1?'point':count===2?'drag':'multi-click',points:count};
  const styles = {...common};
  const defaults: SerializableParameters = {color:'#64748b',lineWidth:1,dashStyle:'solid'};
  if (filledShapes.includes(id) || channelIds.includes(id) || id==='polyline') {
    Object.assign(styles,fill);
    Object.assign(defaults,{fillOpacity: channelIds.includes(id)?0.1:0.12});
  }
  if (channelIds.includes(id)) {
    Object.assign(styles,channel);
    Object.assign(defaults,{fill:true,showBoundaries:true,showMidline:true});
  }
  if (id==='parallel-channel'||id==='trend-line'||id==='horizontal-line') {
    Object.assign(styles,extensions);
    if (id==='parallel-channel') Object.assign(defaults,{extendLeft:false,extendRight:false});
  }
  if (markerIds.includes(id)) {
    Object.assign(styles,marker);
    defaults.markerSize=id==='arrow'||id==='path'?9:18;
  }
  if (stroke) {
    const highlighter=id==='highlighter';
    Object.assign(styles,{
      strokeThickness:{type:'number',label:'Stroke thickness',minimum:1,maximum:highlighter?32:12,step:1},
      opacity:{type:'number',label:'Stroke opacity',minimum:0.05,maximum:1,step:0.05},
    });
    Object.assign(defaults,{strokeThickness:highlighter?12:2,opacity:highlighter?0.25:1});
  }
  if (id==='polyline') {
    styles.closed={type:'boolean',label:'Close polyline'};
    defaults.closed=false;
  }
  if (textIds.includes(id)) defaults.text=label;
  if (id==='image') {
    styles.preserveAspect={type:'boolean',label:'Preserve image aspect ratio'};
    defaults.preserveAspect=true;
  }
  const presentationFields = ['visibility'];
  if (textIds.includes(id)||['trend-line','horizontal-line','vertical-line','rectangle'].includes(id)) presentationFields.push(...textFields);
  if (['trend-line','info-line','rectangle'].includes(id)) presentationFields.push('middlePoint',...statisticsFields);
  if (id==='trend-line') presentationFields.push('startCap','endCap');
  if (['trend-line','horizontal-line','rectangle','info-line'].includes(id)) presentationFields.push('priceLabels');
  if (id==='info-line') defaults.presentation={statistics:['price_range','percent_change','bars_range','date_time_range'],alwaysShowStatistics:true};
  const contentFields = id==='table'?['cells']:id==='image'?['assetRef','alt']:id==='post'?['sourceRef']:id==='idea'?['title','body','sourceRef']:[];
  return {
    id, rendererId:id, wireKind, category, label,
    version:id==='price-note'||id==='regression-trend'?2:1,
    minimumAnchors:input.minimumPoints??count, maximumAnchors:input.maximumPoints??count,
    handleRoles, input, parameterSchema:styles, defaultParameters:defaults, presentationFields, contentFields,
  };
}

export const myChartsDrawingCatalog: readonly MyChartsDrawingTool[] = [
  ...lines.map(row=>catalogEntry(row,'lines')), ...shapes.map(row=>catalogEntry(row,'shapes')),
  ...annotations.map(row=>catalogEntry(row,'annotations')),
];

const byId = new Map<string,MyChartsDrawingTool>(myChartsDrawingCatalog.map(tool=>[tool.id,tool]));
export function myChartsDrawingTool(id: string): MyChartsDrawingTool | undefined {return byId.get(id);}

export const myChartsDrawingKindById = Object.freeze(Object.fromEntries(
  myChartsDrawingCatalog.map(tool=>[tool.id,tool.wireKind]),
)) as Readonly<MyChartsDrawingKindById>;
export const myChartsDrawingIdByKind = Object.freeze(Object.fromEntries(
  myChartsDrawingCatalog.map(tool=>[tool.wireKind,tool.id]),
)) as Readonly<MyChartsDrawingIdByKind>;

export function myChartsMaximumAnchors(drawing: Pick<DrawingState,'type'|'version'>): number|undefined {
  return drawing.type==='price-note'&&drawing.version===1?2:myChartsDrawingTool(drawing.type)?.maximumAnchors;
}

export function myChartsHandleRole(tool: MyChartsDrawingTool, index: number, count: number): string {
  if (tool.input.mode==='variable') return `Vertex ${index+1}`;
  if (tool.input.mode==='freehand') return index===0?'Stroke start':index===count-1?'Stroke end':`Stroke sample ${index+1}`;
  return tool.handleRoles[index]??`Anchor ${index+1}`;
}

export type MyChartsDrawingContent =
  | {kind:'table';cells:string[][]}
  | {kind:'image';assetRef:string;alt:string}
  | {kind:'post';sourceRef:string}
  | {kind:'idea';title:string;body:string;sourceRef?:string};

export type MyChartsDrawingParameters = SerializableParameters & {
  content?: MyChartsDrawingContent;
  strokeThickness?: number;
  opacity?: number;
  fill?: boolean;
  fillOpacity?: number;
  showBoundaries?: boolean;
  showMidline?: boolean;
  markerSize?: number;
  closed?: boolean;
  preserveAspect?: boolean;
};

const isText = (value: unknown, limit: number): value is string =>
  typeof value==='string'&&value.length<=limit*2&&Array.from(value).length<=limit;

function hasContentReference(value: unknown): value is string {
  return isText(value,MY_CHARTS_DRAWING_LIMITS.textCharacters)&&value.trim().length>0;
}

export function validMyChartsDrawingContent(type: string, value: unknown): value is MyChartsDrawingContent {
  if (!value||typeof value!=='object'||!('kind' in value)||value.kind!==type) return false;
  const content=value as MyChartsDrawingContent;
  const allowed=type==='table'?['kind','cells']:type==='image'?['kind','assetRef','alt']
    :type==='post'?['kind','sourceRef']:type==='idea'?['kind','title','body','sourceRef']:[];
  if (Object.keys(content).some(key=>!allowed.includes(key))) return false;
  if (content.kind==='image') return hasContentReference(content.assetRef)&&isText(content.alt,MY_CHARTS_DRAWING_LIMITS.textCharacters);
  if (content.kind==='post') return hasContentReference(content.sourceRef);
  if (content.kind==='idea') return (content.sourceRef===undefined||hasContentReference(content.sourceRef))
    &&isText(content.title,MY_CHARTS_DRAWING_LIMITS.textCharacters)&&isText(content.body,MY_CHARTS_DRAWING_LIMITS.textCharacters)
    &&(hasContentReference(content.sourceRef)||Boolean(content.title.trim()&&content.body.trim()));
  if (content.kind==='table') {
    const width=content.cells?.[0]?.length;
    return Array.isArray(content.cells)&&content.cells.length>0&&content.cells.length<=MY_CHARTS_DRAWING_LIMITS.tableRows
      &&width>0&&width<=MY_CHARTS_DRAWING_LIMITS.tableColumns
      &&Array.from(content.cells).every(row=>Array.isArray(row)&&row.length===width&&Array.from(row).every(cell=>isText(cell,MY_CHARTS_DRAWING_LIMITS.tableCellCharacters)));
  }
  return false;
}

export function validateMyChartsDrawing(drawing: DrawingState, projected?: readonly (DrawingCoordinate|null)[]): string | null {
  const tool=myChartsDrawingTool(drawing.type);
  if (!tool) return null;
  const legacyPriceNote=drawing.type==='price-note'&&drawing.version===1;
  const min=legacyPriceNote?2:tool.minimumAnchors, max=myChartsMaximumAnchors(drawing)!;
  if (drawing.points.length<min||drawing.points.length>max) return `Place ${min===max?min:`${min}–${max}`} anchors.`;
  if (drawing.points.some(point=>!Number.isFinite(marketTimeKey(point.time))||!Number.isFinite(point.price))) return 'Enter finite anchor coordinates.';
  if ((tool.contentFields.length||drawing.parameters.content!==undefined)
    &&!validMyChartsDrawingContent(drawing.type,drawing.parameters.content)) return 'Provide valid drawing content within the supported limits.';
  const width=drawing.parameters.lineWidth;
  if (width!==undefined&&!(drawing.type==='highlighter'&&width===12&&drawing.parameters.strokeThickness===undefined)
    &&(typeof width!=='number'||!Number.isInteger(width)||width<1||width>5)) return 'Enter a line width from 1 to 5.';
  for (const [key,field] of Object.entries(tool.parameterSchema)) {
    const value=drawing.parameters[key];
    if (value===undefined||key==='lineWidth'&&drawing.type==='highlighter'&&drawing.parameters.strokeThickness===undefined&&value===12) continue;
    if (field.type==='number'&&(typeof value!=='number'||!Number.isFinite(value)||value<(field.minimum??-Infinity)||value>(field.maximum??Infinity))
      ||field.type==='boolean'&&typeof value!=='boolean'
      ||field.type==='select'&&!field.options?.some(option=>option.value===value)
      ||field.type==='color'&&(typeof value!=='string'||!/^#[\da-f]{3}(?:[\da-f]{3})?$/i.test(value))) return `Enter a valid ${field.label.toLowerCase()}.`;
  }
  if (drawing.parameters.text!==undefined&&!isText(drawing.parameters.text,MY_CHARTS_DRAWING_LIMITS.textCharacters)) return 'Drawing text exceeds 2,000 characters.';
  if (drawing.parameters.closed===true&&drawing.points.length<3) return 'A closed polyline needs three anchors.';
  const [a,b]=drawing.points;
  if (drawing.type==='regression-trend'&&marketTimeKey(a.time)===marketTimeKey(b.time)) return 'Choose two distinct window times.';
  if (min>1&&drawing.points.every(point=>marketTimeKey(point.time)===marketTimeKey(a.time)&&point.price===a.price)) return 'Separate the drawing anchors.';
  const [first,second,third]=projected??[];
  if (first&&second&&['rectangle','ellipse','image'].includes(drawing.type)&&(first.x===second.x||first.y===second.y)) return 'The drawing needs both width and height.';
  if (first&&second&&third&&drawing.type==='flat-top-bottom'&&first.x===second.x) return 'Choose two distinct baseline times.';
  if (first&&second&&third&&['arc','rotated-rectangle','triangle'].includes(drawing.type)) {
    const area=(second.x-first.x)*(third.y-first.y)-(second.y-first.y)*(third.x-first.x);
    if (Math.abs(area)<0.000001) return 'The anchors need to span an area.';
  }
  return null;
}
