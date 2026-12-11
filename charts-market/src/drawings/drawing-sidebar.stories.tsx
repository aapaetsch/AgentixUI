import * as React from 'react';
import type {Meta,StoryObj} from '@storybook/react';
import {DrawingSidebar} from './drawing-sidebar';
import {myChartsDrawingCatalog} from './my-charts-catalog';
import {TechnicalChartView} from '../components/technical-chart-view';
import {createTechnicalChartViewState} from '../core';
import {technicalChartThemes,type TechnicalChartTheme} from '../components/technical-chart-view/scoped-theme';

const epoch=Date.UTC(2026,10,1)/1000;
const bars=Array.from({length:96},(_,i)=>({time:epoch+i*3600,open:100+i*.1+Math.sin(i)*2,close:101+i*.1+Math.sin(i)*2,high:103+i*.1+Math.sin(i)*2,low:98+i*.1+Math.sin(i)*2,volume:1000+i*10}));
type Props={theme?:TechnicalChartTheme;disabled?:boolean;restricted?:boolean;custom?:boolean};

/** Synthetic supplied-only composition. Sidebar selection never enters drawing history. */
export function DrawingSidebarFixture({theme='light',disabled=false,restricted=false,custom=false}:Props){
  const [state,setState]=React.useState(()=>createTechnicalChartViewState('price-only'));
  const [history,setHistory]=React.useState({canUndo:false,canRedo:false});
  const [command,setCommand]=React.useState<{id:string;command:{type:'undo'|'redo'|'delete'|'cancel'}}>();
  const [writes,setWrites]=React.useState(0);
  const documentKey=React.useRef(JSON.stringify(state.drawings));
  const root=React.useRef<HTMLDivElement>(null);
  const [fullscreen,setFullscreen]=React.useState(false);
  const [chartHeight,setChartHeight]=React.useState(360);
  const tools=restricted?myChartsDrawingCatalog.filter(t=>['ray','rectangle','idea'].includes(t.id)):myChartsDrawingCatalog;
  const palette={...technicalChartThemes[theme],...(custom?{'--ring':'185 75% 35%','--accent':'185 30% 93%','--popover':'185 25% 98%'}:{})} as React.CSSProperties;
  React.useEffect(()=>{
    const resize=()=>setChartHeight(Math.max(200,window.innerHeight-92));
    resize();window.addEventListener('resize',resize);
    const listener=()=>setFullscreen(document.fullscreenElement===root.current);
    document.addEventListener('fullscreenchange',listener);return()=>{document.removeEventListener('fullscreenchange',listener);window.removeEventListener('resize',resize);};
  },[]);
  const update=(next:typeof state)=>{
    const nextKey=JSON.stringify(next.drawings);
    if(nextKey!==documentKey.current){documentKey.current=nextKey;setWrites(n=>n+1);}
    setState(next);
  };
  return <div ref={root} style={palette} className="flex h-[100dvh] min-h-0 flex-col bg-background text-foreground">
    <header className="flex min-h-11 shrink-0 items-center justify-between gap-2 border-b border-border px-3 text-xs"><span>MyCharts · synthetic supplied fixture</span><button className="min-h-11 px-2" type="button" onClick={()=>{if(document.fullscreenElement)void document.exitFullscreen();else void root.current?.requestFullscreen();}}>{fullscreen?'Exit fullscreen':'Fullscreen'}</button></header>
    <div className="flex min-h-0 flex-1">
      <DrawingSidebar tools={tools} activeToolId={state.activeDrawingTool} onActiveToolChange={id=>setState(s=>({...s,activeDrawingTool:id}))} disabled={disabled} theme={theme} style={palette} portalContainer={fullscreen?root.current??undefined:undefined} className="h-full max-h-full"
        keepDrawingMode={state.chrome.keepDrawingMode} onKeepDrawingModeChange={enabled=>setState(s=>({...s,chrome:{...s.chrome,keepDrawingMode:enabled}}))}
        onCancel={()=>setCommand({id:crypto.randomUUID(),command:{type:'cancel'}})}
        {...history} onUndo={()=>setCommand({id:crypto.randomUUID(),command:{type:'undo'}})} onRedo={()=>setCommand({id:crypto.randomUUID(),command:{type:'redo'}})} canDelete={state.selectedDrawingIds.length>0} onDelete={()=>setCommand({id:crypto.randomUUID(),command:{type:'delete'}})}/>
      <main className="min-w-0 flex-1" aria-label="Synthetic chart workspace">
        <TechnicalChartView symbol="FIXTURE" interval="1h" theme={theme} data={bars} state={state} onStateChange={update} drawingToolProfile="my-charts-v1" drawingToolIds={tools.map(t=>t.id)} drawingEditor={{active:!disabled,contextKey:'fixture:sidebar'}}
          drawingCommand={command} onDrawingHistoryChange={setHistory} calculationMode="supplied" calculationIdentity="fixture:sidebar" appearance={{height:chartHeight,suppliedStatus:'host'}} features={{drawingRail:false,header:false,footer:false,commands:false,dataTable:false}}/>
        <output className="block px-3 py-2 text-xs text-muted-foreground" aria-live="polite">Active: {state.activeDrawingTool??'Pointer'} · Document writes: {writes} · Selected: {state.selectedDrawingIds.length}</output>
      </main>
    </div>
  </div>;
}

const meta={title:'Charts/Market/Drawings/Drawing Sidebar',component:DrawingSidebarFixture,excludeStories:['DrawingSidebarFixture'],parameters:{layout:'fullscreen'},tags:['autodocs']} satisfies Meta<typeof DrawingSidebarFixture>;
export default meta;
type Story=StoryObj<typeof meta>;
export const Light:Story={};
export const Dark:Story={args:{theme:'dark'}};
export const Midnight:Story={args:{theme:'midnight'}};
export const CustomTheme:Story={args:{custom:true}};
export const ReadOnly:Story={args:{disabled:true}};
export const RestrictedCatalog:Story={args:{restricted:true}};
