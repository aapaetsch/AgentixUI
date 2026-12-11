import * as React from 'react';
import {act,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {TechnicalChartView} from '.';
import {createTechnicalChartViewState,parseTechnicalChartViewState,serializeTechnicalChartViewState,type DrawingState,type TechnicalChartViewState} from '../../core';
import {MY_CHARTS_DRAWING_PROFILE,myChartsDrawingTool,type MarketDrawingCreationContent} from '../../drawings';
import type {MarketChartHandle} from '../market-chart';

const epoch=Date.parse('2026-10-28T12:00:00Z')/1000;
const bars=Array.from({length:18},(_,index)=>({time:epoch+index*86400,open:101,high:120,low:87,close:103}));
const tools=['price-note','arc'];
const data=()=>createTechnicalChartViewState('price-only');

beforeEach(()=>{
  vi.stubGlobal('ResizeObserver',class{observe(){}unobserve(){}disconnect(){}});
  vi.spyOn(HTMLElement.prototype,'clientWidth','get').mockReturnValue(430);
  vi.spyOn(HTMLElement.prototype,'getBoundingClientRect').mockImplementation(function(this:HTMLElement){
    return new DOMRect(0,0,430,this.hasAttribute('data-chart-pane-header')?0:400);
  });
  vi.spyOn(SVGElement.prototype,'getBoundingClientRect').mockReturnValue(new DOMRect(0,0,430,400));
  vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue(new Proxy({measureText:(text:string)=>({width:text.length*6})},
    {get:(target,key)=>key in target?target[key as keyof typeof target]:vi.fn()}) as unknown as CanvasRenderingContext2D);
});
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();});

it('forwards the profile with restricted tool IDs and retains one create, exact edit, undo and redo through controlled echoes',async()=>{
  const api=React.createRef<MarketChartHandle>();
  const onChange=vi.fn();
  function Chart(){
    const [state,setState]=React.useState<TechnicalChartViewState>(()=>({...data(),activeDrawingTool:'price-note'}));
    return <TechnicalChartView symbol="TEST" interval="1D" data={bars} state={state}
      onStateChange={(next,metadata)=>{onChange(next,metadata);setState(next);}} chartApiRef={api}
      calculationMode="supplied" calculationIdentity="fixture" drawingToolProfile={MY_CHARTS_DRAWING_PROFILE}
      drawingToolIds={tools} drawingEditor={{active:true,contextKey:'account|listing'}}
      timeAxis={{mode:'compressed',futureDisplay:{convention:'utc-calendar',intervalSeconds:86400,horizonMonths:12}}}
      appearance={{height:400,suppliedStatus:'host'}} features={{header:false,commands:false,footer:false,dataTable:false}}/>;
  }
  render(<Chart/>);
  await screen.findByLabelText('Chart drawings');
  const chart=screen.getByLabelText(/^TEST, 1D,/ );
  act(()=>chart.focus());
  fireEvent.keyDown(chart,{key:'Enter'});
  const created=onChange.mock.calls.filter(([,metadata])=>metadata.drawing?.type==='create');
  expect(created).toHaveLength(1);
  expect(created[0][0].drawings[0]).toMatchObject({type:'price-note',version:2,points:[expect.objectContaining({priceText:expect.any(String),utcTimeText:expect.any(String)})]});
  fireEvent.click(await screen.findByRole('button',{name:'Drawing settings'}));
  fireEvent.mouseDown(screen.getByRole('tab',{name:'Coordinates'}),{button:0,ctrlKey:false});
  fireEvent.change(screen.getByRole('textbox',{name:'Price 1'}),{target:{value:'104.000000000000000001'}});
  fireEvent.change(screen.getByRole('textbox',{name:'Exact UTC timestamp 1'}),{target:{value:'2026-11-01T12:00:00.000042Z'}});
  fireEvent.click(screen.getByRole('button',{name:'OK'}));
  await waitFor(()=>expect(onChange.mock.calls.filter(([,metadata])=>metadata.drawing?.type==='style')).toHaveLength(1));
  expect(onChange.mock.lastCall?.[1].drawing.exactCoordinates[0]).toMatchObject({price:'104.000000000000000001',utcTime:'2026-11-01T12:00:00.000042Z',pointIndex:0});
  act(()=>api.current?.executeDrawingCommand({type:'undo'}));
  expect(onChange.mock.lastCall?.[0].drawings).toEqual(created[0][0].drawings);
  act(()=>api.current?.executeDrawingCommand({type:'redo'}));
  expect(onChange.mock.lastCall?.[0].drawings[0].points[0].priceText).toBe('104.000000000000000001');
});

it('stages complete Table content through the public editor prop and adds exactly one undo step',async()=>{
  const api=React.createRef<MarketChartHandle>(),onChange=vi.fn();
  function Chart({creationContent}:{creationContent?:MarketDrawingCreationContent}){
    const [state,setState]=React.useState<TechnicalChartViewState>(()=>({...data(),activeDrawingTool:'table'}));
    return <TechnicalChartView symbol="STAGED" interval="1D" data={bars} state={state}
      onStateChange={(next,metadata)=>{onChange(next,metadata);setState(next);}} chartApiRef={api}
      calculationMode="supplied" calculationIdentity="fixture" drawingToolProfile={MY_CHARTS_DRAWING_PROFILE}
      drawingToolIds={['table']} drawingEditor={{active:true,contextKey:'account',runtime:{creationContent}}}
      appearance={{height:400,suppliedStatus:'host'}} features={{header:false,commands:false,footer:false,dataTable:false}}/>;
  }
  const view=render(<Chart/>);
  await screen.findByText('Provide valid Table content before placing this drawing.');
  const chart=screen.getByLabelText(/^STAGED, 1D,/);
  act(()=>chart.focus());
  fireEvent.keyDown(chart,{key:'Enter'});
  act(()=>api.current?.executeDrawingCommand({type:'undo'}));
  expect(onChange).not.toHaveBeenCalled();
  const content={kind:'table' as const,cells:[['Month','Count'],['December','2']]};
  view.rerender(<Chart creationContent={{contextKey:'account',content}}/>);
  fireEvent.keyDown(chart,{key:'Enter'});
  const created=onChange.mock.calls.filter(([,metadata])=>metadata.drawing?.type==='create');
  expect(created).toHaveLength(1);
  expect(created[0][0].drawings[0].parameters.content).toEqual(content);
  expect(created[0][0].drawings[0].parameters.content).not.toBe(content);
  expect(screen.getByRole('table',{name:'Drawing table'})).toBeInTheDocument();
  act(()=>api.current?.executeDrawingCommand({type:'undo'}));
  expect(onChange.mock.lastCall?.[1].drawing.type).toBe('undo');
  expect(onChange.mock.lastCall?.[0].drawings).toHaveLength(0);
  const calls=onChange.mock.calls.length;
  act(()=>api.current?.executeDrawingCommand({type:'undo'}));
  expect(onChange).toHaveBeenCalledTimes(calls);
  act(()=>api.current?.executeDrawingCommand({type:'redo'}));
  expect(onChange.mock.lastCall?.[0].drawings[0].parameters.content).toEqual(content);
});

it('resets history on an account change even when identical drawing bytes are controlled',async()=>{
  const api=React.createRef<MarketChartHandle>(),onChange=vi.fn();
  const fixture:DrawingState={id:'id',type:'price-note',version:2,visible:true,locked:false,parameters:{},points:[{time:epoch,price:100}]};
  function Chart({account}:{account:string}){
    const [state,setState]=React.useState(()=>({...data(),drawings:[fixture],selectedDrawingIds:[fixture.id]}));
    return <TechnicalChartView symbol="TEST" interval="1D" data={bars} state={state}
      onStateChange={(next,metadata)=>{onChange(next,metadata);setState(next);}} chartApiRef={api}
      calculationMode="supplied" calculationIdentity="fixture" drawingToolProfile={MY_CHARTS_DRAWING_PROFILE}
      drawingEditor={{active:true,contextKey:account}} appearance={{height:400,suppliedStatus:'host'}}/>;
  }
  const view=render(<Chart account="first"/>);
  await screen.findByLabelText('Chart drawings');
  act(()=>api.current?.executeDrawingCommand({type:'style',parameters:{color:'#234567'}}));
  expect(onChange.mock.calls.filter(([,metadata])=>metadata.drawing?.type==='style')).toHaveLength(1);
  view.rerender(<Chart account="second"/>);
  act(()=>api.current?.executeDrawingCommand({type:'undo'}));
  expect(onChange.mock.calls.filter(([,metadata])=>metadata.drawing?.type==='undo')).toHaveLength(0);
});

it('keeps future tool IDs and authored text through older shared document load and save',()=>{
  const tool=myChartsDrawingTool('double-curve')!;
  const newer:DrawingState={id:'future',type:tool.id,version:tool.version,points:bars.slice(0,4).map(bar=>({time:bar.time,price:100,priceText:'100.0000000000001'})),
    parameters:{...tool.defaultParameters},visible:true,locked:false};
  const state={...data(),drawings:[newer]};
  const serialized=serializeTechnicalChartViewState(state);
  expect(parseTechnicalChartViewState(serialized)?.drawings).toEqual([newer]);
});
