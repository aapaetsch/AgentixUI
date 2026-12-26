import * as React from 'react';
import {TechnicalChartView,technicalChartThemes,type TechnicalChartAppearance,type TechnicalChartTheme} from '.';
import {createMarketChartEngine} from '../../engine';
import {createCalculationRequests,type MarketChartEngine,type MarketChartEngineFactory,type MarketRenderLayerContext,type TechnicalChartViewState,type SuppliedCalculationResults} from '../../core';
import {suppliedStudyDefinitions} from '../../indicators';
import {instrumentBars,instrumentState,instrumentObservations} from './instrument-readout-fixture';

export type DensityStudy='rsi'|'macd'|'stochastic'|'adx'|'all';
export const densityBars=instrumentBars;
export const densityDefinitions=suppliedStudyDefinitions;
export function densityState(study:DensityStudy='rsi',overlays=false,volume=true):TechnicalChartViewState {
 const state=instrumentState(false);
 if(!overlays){state.indicators=[];state.panes[0].studyIds=[];}
 state.panes[0]={...state.panes[0],showVolume:volume,size:2.8,minimumSize:100};
 for(const id of study==='all'?['rsi','macd','stochastic','adx']: [study]){
  const definition=densityDefinitions.find(item=>item.id===id)!;
  state.indicators.push({id:'density-'+id,definitionId:id,version:definition.version,parameters:{...definition.defaultParameters},visible:true});
  state.panes.push({id,order:state.panes.length,size:1.4,minimumSize:90,studyIds:['density-'+id],showVolume:false});
 }
 state.viewport={logicalRange:{from:-1,to:9},rightOffsetBars:0};
 return state;
}
/** Literal producer fixtures, including null/zero. No financial indicator callbacks. */
export function densityResults(state:TechnicalChartViewState,partial=false):SuppliedCalculationResults {
 return Object.fromEntries(createCalculationRequests('instrument-synthetic','SYNTHETIC','1D',state).map(request=>{
  const instance=state.indicators.find(item=>item.id===request.instanceId)!;
  const definition=densityDefinitions.find(item=>item.id===instance.definitionId)!;
  return [request.instanceId,{kind:'indicator',requestKey:request.requestKey,status:partial?'partial':'available',stale:partial,warning:partial?'Synthetic stale supplied value; complete evidence remains available.':undefined,provenanceLabel:'Literal synthetic pane-density fixture',points:densityBars.map((bar,index)=>({time:bar.time,values:Object.fromEntries(definition.lines.map((line,column)=>[line.id,partial&&index===7?null:instance.definitionId==='macd'?[-1,0,1,2][(index+column)%4]:[0,35,45,55][(index+column)%4]]))}))}];
 }));
}
export const densityFixtures=new Map<string,{engine:MarketChartEngine;state:TechnicalChartViewState;results:SuppliedCalculationResults;changes:unknown[];requests:unknown[];context?:MarketRenderLayerContext}>();
export interface DensityDemoProps {label?:string;omitDensity?:boolean;density?:TechnicalChartAppearance['paneHeaderDensity'];theme?:TechnicalChartTheme;study?:DensityStudy;long?:boolean;overlays?:boolean;volume?:boolean;earnings?:boolean;partial?:boolean;workspace?:boolean;unified?:boolean;height?:number}
export function PaneHeaderDensityDemo({label='Compact',density='compact',omitDensity=false,theme='light',study='rsi',long=false,overlays=false,volume=true,earnings=true,partial=false,workspace=true,unified=true,height=540}:DensityDemoProps){
 const [state,setState]=React.useState(()=>densityState(study,overlays,volume));
 const results=React.useMemo(()=>densityResults(state,partial),[state,partial]);
 const record=React.useRef<{engine:MarketChartEngine;state:TechnicalChartViewState;results:SuppliedCalculationResults;changes:unknown[];requests:unknown[];context?:MarketRenderLayerContext}|null>(null);
 const factory=React.useCallback<MarketChartEngineFactory>((host,options)=>{
  const engine=createMarketChartEngine(host,options);record.current={engine,state,results,changes:[],requests:[]};densityFixtures.set(label,record.current);
  const setLayers=engine.setRenderLayers.bind(engine);engine.setRenderLayers=layers=>setLayers([...layers,{id:'density-layout-observer',zIndex:1000,draw:context=>{if(record.current)record.current.context=context;}}]);engine.setRenderLayers(options.renderLayers??[]);return engine;
 },[label]);
 React.useLayoutEffect(()=>{if(record.current){record.current.state=state;record.current.results=results;}},[state,results]);
 return <article aria-label={label} style={technicalChartThemes[theme]} className="min-w-0 bg-background p-2 text-foreground">
  <h2 className="mb-1 text-sm">{label} · synthetic supplied observations</h2>
  <TechnicalChartView symbol="SYNTHETIC" interval="1D" data={densityBars} dataIdentity="instrument-synthetic" calculationIdentity="instrument-synthetic" calculationMode="supplied" availableIndicators={long?densityDefinitions.map(definition=>definition.id==='rsi'?{...definition,label:'Relative Strength Index with a deliberately long supplied study label'}:definition):densityDefinitions} suppliedResults={results} engineFactory={factory} state={state} onStateChange={(next,metadata)=>{record.current?.changes.push(metadata);setState(next);}} onCalculationRequest={request=>record.current?.requests.push(request)} theme={theme}
   interactions={workspace?{mode:'workspace',contextKey:label}:undefined}
   instrumentReadout={unified?{name:long?'Synthetic International Instrument Systems and Research Corporation with a deliberately long readable company name':'Synthetic Instruments',period:'1D',exchange:'XNAS',currency:'USD',exactValues:{identity:'instrument-synthetic',source:densityBars,observations:instrumentObservations().map(({studies:_studies,...row})=>row)}}:undefined}
   earnings={earnings?[{id:'density-earnings',time:densityBars[4].time,barTime:densityBars[4].time,label:'Synthetic earnings report',reportedEps:1.23}]:[]}
   priceReferences={[{id:'density-open',price:33,label:'Synthetic supplied open',axisLabel:'Open',showAxisLabel:true}]}
   appearance={{height,heightMode:'available',minimumPlotHeight:120,paneHeaderDensity:omitDensity?undefined:density,legends:'compact',suppliedStatus:partial?'compact':'host',suppliedDetails:true,grid:{vertical:true},badges:{density:'compact'}}}
   features={{header:false,commands:false,footer:false,drawingRail:false,dataTable:false}}/>
 </article>;
}
