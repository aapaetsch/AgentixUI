import * as React from 'react';
import type {Meta,StoryObj} from '@storybook/react';
import {TechnicalChartView} from '../components/technical-chart-view';
import {createTechnicalChartViewState,type DrawingState,type OhlcBar} from '../core';
import {
  MY_CHARTS_DRAWING_PROFILE,MY_CHARTS_REGRESSION_METHOD,marketDrawingContentKey,marketDrawingGeometryKey,
  myChartsDrawingCatalog,type MarketDrawingRuntimeInputs,type MyChartsDrawingContent,type MyChartsDrawingId,
} from '.';

const epoch=Date.UTC(2026,9,28,12)/1000;
const hour=3600;
const bars:OhlcBar[]=Array.from({length:72},(_,index)=>{
  const base=100+(index%17)*.32+index*.09;
  return {time:epoch+index*hour,open:base,high:base+2,low:base-1,close:base+.46,volume:1000+index*20};
}).filter((_,index)=>index<29||index>34);
const gap={from:epoch+28*hour,to:epoch+35*hour};
const contextKey='fixture:listing:1h:CAD:raw:2026-10-28:revision-1';
const testMedia='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80"><rect width="120" height="80" fill="#164e63"/><path d="M12 65L42 40L70 49L107 16" stroke="#67e8f9" stroke-width="5" fill="none"/></svg>');
type Family='lines'|'shapes'|'annotations';
type Props={family:Family;initialTool:MyChartsDrawingId;board?:boolean;stale?:boolean;narrow?:boolean};

function fixture(id:MyChartsDrawingId):DrawingState {
  const tool=myChartsDrawingCatalog.find(entry=>entry.id===id)!;
  const point=(index:number,price:number)=>({time:epoch+index*hour,price,priceText:price.toFixed(3),utcTimeText:new Date((epoch+index*hour)*1000).toISOString()});
  const anchors=[point(21,104),point(51,112),point(42,103),point(63,110)].slice(0,tool.minimumAnchors);
  anchors[0]={...anchors[0],priceText:'104.000000000000000001',utcTimeText:anchors[0].utcTimeText.replace('.000Z','.000001Z')};
  if (id==='regression-trend') anchors.reverse();
  if (id==='path'||id==='polyline'||id==='brush'||id==='highlighter') anchors.push(point(57,108),point(73,113));
  const drawing:DrawingState={id:'fixture-'+id,type:id,version:tool.version,visible:true,locked:false,points:anchors,parameters:{...tool.defaultParameters}};
  if (id==='table') drawing.parameters.content={kind:'table',cells:[['Month','Observation'],['October','Synthetic'],['November','Pending']]};
  if (id==='image') drawing.parameters.content={kind:'image',assetRef:'fixture-image',alt:'Four-point cyan line on a dark teal rectangle'};
  if (id==='post') drawing.parameters.content={kind:'post',sourceRef:'fixture:post'};
  if (id==='idea') drawing.parameters.content={kind:'idea',title:'Synthetic research idea',body:'An authored idea with a long body. '.repeat(24),sourceRef:'fixture:idea'};
  if (id==='note') drawing.parameters.text='This note stays anchored as the viewport moves. '.repeat(12);
  return drawing;
}

function fixtureState(id:MyChartsDrawingId,board:boolean) {
  const state=createTechnicalChartViewState('price-only');
  const drawing=fixture(id);
  return {...state,drawings:[drawing],selectedDrawingIds:board?[]:[drawing.id]};
}

function MyChartsFixture({family,initialTool,board=false,stale=false,narrow=false}:Props) {
  const [state,setState]=React.useState(()=>fixtureState(initialTool,board));
  const [sampleId,setSampleId]=React.useState(initialTool);
  const [allowStaging,setAllowStaging]=React.useState(true);
  const [preview,setPreview]=React.useState<{id:string;key:string}>();
  const [intent,setIntent]=React.useState('');
  const familyTools=myChartsDrawingCatalog.filter(tool=>tool.category===family);
  const active=state.drawings.find(drawing=>drawing.id==='fixture-'+sampleId);
  const placement=state.activeDrawingTool?fixture(state.activeDrawingTool as MyChartsDrawingId).parameters.content as MyChartsDrawingContent|undefined:undefined;
  const runtime:MarketDrawingRuntimeInputs={
    creationContent:allowStaging&&placement?{contextKey,content:placement}:undefined,
    calculationContextKey:stale?'fixture:revised-retained-bars':contextKey,
    contentContextKey:stale?'fixture:other-account':contextKey,
    formatPrice:value=>`CAD ${value}`,
    onContentIntent:(id,action)=>{
      if (active?.id===id&&action==='load-preview') setPreview({id,key:marketDrawingContentKey(active)});
      setIntent(`${action} · ${id}`);
    },
  };
  if (active?.type==='regression-trend') {
    const original=fixture('regression-trend');
    const part=(indices:number[])=>indices.map(index=>({time:epoch+hour*index,fitted:104+index*.12,lower:102+index*.12,upper:106+index*.12}));
    runtime.regressionById={[original.id]:{
      status:'available',drawingId:original.id,geometryKey:marketDrawingGeometryKey(original),contextKey,
      method:MY_CHARTS_REGRESSION_METHOD,provenanceLabel:'Synthetic retained bars · close OLS',
      segments:[part([21,23,27,28]),part([35,39,43,47,51])],
    }};
  }
  if (active?.type==='image') {
    const original=fixture('image');
    runtime.contentById={[original.id]:{kind:'image',status:'ready',drawingId:original.id,contextKey,contentKey:marketDrawingContentKey(original),src:testMedia,alt:'Synthetic cyan chart line'}};
  }
  if (active&&(active.type==='post'||active.type==='idea')) {
    const original=fixture(active.type);
    const pending=active.type==='idea'?{status:'error' as const,message:'Fixture preview timed out'}:{status:'idle' as const};
    const view=preview?.id===active.id?{status:'ready' as const,title:'Local preview',description:'Structured fixture text'}:pending;
    runtime.contentById={[active.id]:{kind:active.type,drawingId:active.id,contextKey,contentKey:preview?.id===active.id?preview.key:marketDrawingContentKey(original),...view}};
  }
  return <div className="mx-auto space-y-2 p-2" style={{maxWidth:narrow?390:1024}}>
    <label className="flex min-h-11 items-center gap-2">Drawing specimen
      <select aria-label="Drawing specimen" value={sampleId} onChange={event=>{
        const id=event.target.value as MyChartsDrawingId;
        setSampleId(id);setState(fixtureState(id,board));setPreview(undefined);setIntent('');
      }}>{familyTools.map(tool=><option value={tool.id} key={tool.id}>{tool.label}</option>)}</select>
    </label>
    {family==='annotations'&&!board?<label className="flex min-h-11 items-center gap-2"><input type="checkbox"
      checked={allowStaging} onChange={event=>setAllowStaging(event.target.checked)}/>Stage host content</label>:null}
    <TechnicalChartView
      symbol="FIXTURE" interval="1h" data={bars} calculationMode="supplied" calculationIdentity={contextKey}
      state={state} onStateChange={setState} drawingToolProfile={MY_CHARTS_DRAWING_PROFILE}
      drawingToolIds={familyTools.map(tool=>tool.id)}
      drawingEditor={{active:!board,contextKey:stale?'fixture:stale-editor':contextKey,runtime,canAlertDrawing:item=>['trend-line','horizontal-line','rectangle'].includes(item.type),onAlertIntent:id=>setIntent(`alert · ${id}`)}}
      discontinuities={[gap]}
      timeAxis={{mode:'compressed',futureDisplay:{convention:'utc-calendar',intervalSeconds:hour,horizonMonths:12}}}
      appearance={{height:390,suppliedStatus:'host'}}
      features={{drawingRail:!board,header:!board,footer:!board,commands:!board,dataTable:false}}
    />
    {intent?<output>{intent}</output>:null}
  </div>;
}

const meta={title:'Charts Market/My Charts drawing tools',component:MyChartsFixture,parameters:{layout:'fullscreen'}} satisfies Meta<typeof MyChartsFixture>;
export default meta;
type Story=StoryObj<typeof meta>;
export const LinesAndChannels:Story={args:{family:'lines',initialTool:'regression-trend'}};
export const BrushesArrowsAndShapes:Story={args:{family:'shapes',initialTool:'arc'}};
export const TextNotesAndContent:Story={args:{family:'annotations',initialTool:'image',narrow:true}};
export const StaleRegression:Story={args:{family:'lines',initialTool:'regression-trend',stale:true}};
export const ReadOnlyBoard:Story={args:{family:'annotations',initialTool:'idea',board:true,narrow:true}};
