import * as React from 'react';
import type {Meta,StoryObj} from '@storybook/react';
import {MarketChart,type MarketChartHandle} from '.';
import {technicalChartThemes} from '../technical-chart-view';
import type {IndicatorRenderSeries,MarketChartPresentation,MarketChartTheme,OhlcBar} from '../../core';

export default {title:'Market Charts/Axis Badge Density',component:MarketChart,parameters:{layout:'fullscreen',controls:{disable:true}}} satisfies Meta<typeof MarketChart>;
type Story=StoryObj<typeof MarketChart>;
type Density=NonNullable<MarketChartPresentation['badges']>['density'];
const colors={
 dark:{background:'#101820',text:'#f1f5f9',border:'#64748b',grid:'#334155',positive:'#4ade80',negative:'#f87171',primary:'#38bdf8'},
 light:{background:'#ffffff',text:'#172033',border:'#64748b',grid:'#e2e8f0',positive:'#15803d',negative:'#b91c1c',primary:'#0369a1'},
} satisfies Record<string,MarketChartTheme>;
const fixtures={
 ordinary:{reference:101.75,close:103.25,low:96,high:108,studies:[101.77,102.6,103.3,104.1]},
 negative:{reference:-1234567890123,close:-1234000000000,low:-1350000000000,high:-1100000000000,studies:[-1240000000000,-1230000000000,-1220000000000,-1210000000000]},
 tiny:{reference:0.0000123456789,close:0.000013,low:0.000008,high:0.000016,studies:[.000012,.0000125,.0000135,.000014]},
 zero:{reference:0,close:.3,low:-2,high:2,studies:[-.1,.1,.2,.4]},
 edges:{reference:98,close:108,low:98,high:108,studies:[98.01,98.02,107.98,107.99]},
};
const button='min-h-11 rounded border px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2';
interface DemoProps{theme?:keyof typeof colors;density?:Density|'omitted';scenario?:keyof typeof fixtures;short?:boolean;left?:boolean;notes?:boolean}
function Demo({theme='dark',density='compact',scenario:initialScenario='ordinary',short:initialShort=false,left:initialLeft=false,notes=false}:DemoProps){
 const [mode,setMode]=React.useState<Density>(density==='omitted'?undefined:density),[scenario,setScenario]=React.useState(initialScenario),[short,setShort]=React.useState(initialShort),[left,setLeft]=React.useState(initialLeft),[present,setPresent]=React.useState(true),api=React.useRef<MarketChartHandle>(null);
 const fixture=fixtures[scenario],palette=colors[theme],referenceColor=theme==='dark'?'#c4b5fd':'#6d28d9';
 const data=React.useMemo<OhlcBar[]>(()=>Array.from({length:24},(_,i)=>({time:1790000000+i*3600,open:fixture.reference,high:fixture.high,low:fixture.low,close:i===23?fixture.close:fixture.reference,volume:0})),[fixture]);
 const series=React.useMemo<IndicatorRenderSeries[]>(()=>fixture.studies.map((value,i)=>({id:'supplied-study-'+i,paneId:'supplied-study-'+i,placement:'overlay',style:'line',color:[theme==='dark'?'#fbbf24':'#a16207',theme==='dark'?'#60a5fa':'#1d4ed8',theme==='dark'?'#fb923c':'#c2410c',theme==='dark'?'#f472b6':'#be185d'][i],axisLabel:{kind:'moving-average',label:['20 EMA','50 MA','150 MA','200 MA'][i],status:'Synthetic supplied output'},points:data.map(bar=>({time:bar.time,value}))})),[fixture,data,theme]);
 return <main className={`${theme==='dark'?'dark ':''}min-h-screen p-3`} style={{...technicalChartThemes[theme],background:palette.background,color:palette.text}}>
  <h1 className="text-base font-semibold">{theme==='dark'?'Dark':'Light'} · {mode??'Omitted density'} · supplied price and Open</h1>
  <p className="mb-3 text-sm">Synthetic fixtures. Boxes share their measured paint, collision and hover bounds; controls retain 44px targets.</p>
  <div className="mb-3 flex flex-wrap items-end gap-2">
   <label className="flex flex-col text-xs">Badge density<select aria-label="Badge density" className={button} style={{background:palette.background}} value={mode??'omitted'} onChange={event=>setMode(event.target.value==='omitted'?undefined:event.target.value as Density)}><option value="compact">Compact</option><option value="comfortable">Comfortable</option><option value="omitted">Omitted (legacy)</option></select></label>
   <label className="flex flex-col text-xs">Supplied values<select aria-label="Supplied values" className={button} style={{background:palette.background}} value={scenario} onChange={event=>setScenario(event.target.value as keyof typeof fixtures)}>{Object.keys(fixtures).map(key=><option key={key} value={key}>{key}</option>)}</select></label>
   <button className={button} onClick={()=>setShort(value=>!value)}>{short?'Use normal card':'Use short card'}</button>
   <button className={button} onClick={()=>setLeft(value=>!value)}>{left?'Move axis right':'Move axis left'}</button>
   <button className={button} onClick={()=>setPresent(value=>!value)}>{present?'Remove Open':'Restore Open'}</button>
   <button className={button} onClick={()=>api.current?.setCrosshairPosition(data.at(-1)!.time,fixture.reference)}>Inspect Open</button>
   <button className={button} onClick={()=>api.current?.clearCrosshairPosition()}>Clear inspection</button>
  </div>
  <MarketChart ref={api} data={data} symbol="FIXTURE" interval="1h" chartType="line" height={short?176:340} showVolume={false} showControls={false} showSummary={false} showDrawingToolbar={false} dataTable="none" calculationMode="supplied" suppliedIndicatorSeries={series} themeRevision={theme}
   panes={[{id:'price',order:0,size:1,minimumSize:56,studyIds:series.map(item=>item.id),scaleSide:left?'left':'right'}]}
   scale={{mode:'normal',autoScale:scenario!=='edges',...(scenario==='edges'?{manualRange:{minimum:fixture.low,maximum:fixture.high}}:{})}}
   priceReferences={present?[{id:'open',price:fixture.reference,label:'Exact synthetic supplied session open',axisLabel:'Open',showPlotLabel:false,showAxisLabel:true,color:referenceColor}]:[]}
   presentation={{badges:{density:mode,style:'outline',fontSize:11,...(notes?{movingAverages:'all-visible'}:{})},axis:{fontSize:11},paneHeaderHeights:{price:0},crosshair:{labels:true,labelBackground:theme==='dark'?'#f8fafc':'#172033',labelColor:palette.background}}}/>
  <output aria-label="Synthetic supplied evidence" className="mt-2 block break-words text-xs">Exact supplied Open: {fixture.reference}. Close: {fixture.close}. Studies: {fixture.studies.join(', ')}. Missing Open is removed explicitly.</output>
 </main>;
}
export const CompactDark:Story={render:()=> <Demo/>};
export const CompactLight:Story={render:()=> <Demo theme="light"/>};
export const ComfortableDark:Story={render:()=> <Demo density="comfortable"/>};
export const ComfortableLight:Story={render:()=> <Demo theme="light" density="comfortable"/>};
export const OmittedDark:Story={render:()=> <Demo density="omitted"/>};
export const ShortCard:Story={render:()=> <Demo short/>};
export const LargeNegative:Story={render:()=> <Demo scenario="negative"/>};
export const TinyValues:Story={render:()=> <Demo scenario="tiny"/>};
export const Zero:Story={render:()=> <Demo scenario="zero"/>};
export const EdgeCollisions:Story={render:()=> <Demo scenario="edges" short/>};
export const LeftAxis:Story={render:()=> <Demo left/>};
export const ExistingEndpointNotes:Story={render:()=> <Demo notes/>};
