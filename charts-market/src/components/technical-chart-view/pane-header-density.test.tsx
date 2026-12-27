import * as React from 'react';
import {act,cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import userEvent from '@testing-library/user-event';
import {TechnicalChartView,type TechnicalChartAppearance} from '.';
import {createMarketChartEngine} from '../../engine';
import {PaneLayout} from '../../engine/pane-layout';
import {createCalculationRequests,serializeTechnicalChartViewState,type MarketChartEngine,type MarketChartEngineFactory} from '../../core';
import {densityBars,densityDefinitions,densityResults,densityState} from './pane-header-density-fixture';

let touch=false,wrapped=40;
const observers=new Map<Element,ResizeObserverCallback>(),clips=vi.fn(),grid=vi.fn();
beforeEach(()=>{
 touch=false;wrapped=40;observers.clear();clips.mockClear();grid.mockClear();
 vi.spyOn(HTMLElement.prototype,'clientWidth','get').mockReturnValue(800);
 vi.spyOn(HTMLElement.prototype,'getBoundingClientRect').mockImplementation(function(this:HTMLElement){
  const compact=this.className.includes('--chart-pane-control-size');
  const height=this.hasAttribute('data-chart-pane-header')?this.getAttribute('aria-label')?.startsWith('SYNTHETIC')?compact?wrapped:44:compact?touch?44:28:44:0;
  return new DOMRect(0,0,800,height);
 });
 vi.stubGlobal('ResizeObserver',class{constructor(private callback:ResizeObserverCallback){}observe(element:Element){observers.set(element,this.callback);}disconnect(){}});
 const methods=new Map<PropertyKey,unknown>([['rect',clips],['moveTo',grid],['measureText',(text:string)=>({width:text.length*6})]]);
 vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue(new Proxy({},{get:(_target,key)=>{if(!methods.has(key))methods.set(key,vi.fn());return methods.get(key);},set:(_target,key,value)=>{methods.set(key,value);return true;}}) as CanvasRenderingContext2D);
});
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.unstubAllGlobals();});
function setup(density?:TechnicalChartAppearance['paneHeaderDensity']){
 const state=densityState(),results=densityResults(state),changed=vi.fn(),requests=vi.fn();let engine:MarketChartEngine;
 const factory=vi.fn<MarketChartEngineFactory>((host,options)=>engine=createMarketChartEngine(host,options));
 const tile=(value?:TechnicalChartAppearance['paneHeaderDensity'])=><TechnicalChartView symbol="SYNTHETIC" interval="1D" data={densityBars} dataIdentity="instrument-synthetic" calculationMode="supplied" calculationIdentity="instrument-synthetic" suppliedResults={results} availableIndicators={densityDefinitions} state={state} onStateChange={changed} onCalculationRequest={requests} engineFactory={factory} earnings={[{id:'density-test-earnings',time:densityBars[4].time,label:'Synthetic earnings'}]} instrumentReadout={{name:'Synthetic Instruments'}} appearance={{height:430,paneHeaderDensity:value,suppliedStatus:'host',grid:{vertical:true}}} features={{header:false,commands:false,drawingRail:false,footer:false,dataTable:false}}/>;
 const view=render(tile(density));return {view,state,results,changed,requests,factory,engine:()=>engine,change:(value?:TechnicalChartAppearance['paneHeaderDensity'])=>view.rerender(tile(value))};
}
const flushBounds=()=>act(()=>{for(const [element,callback]of observers)if(element.hasAttribute('data-chart-pane-header'))callback([{target:element} as ResizeObserverEntry],{} as ResizeObserver);});
describe('opt-in unified pane header density',()=>{
 it('keeps omitted and explicit default geometry, state, observations and request identity unchanged across density switches',async()=>{
  const chart=setup(),saved=serializeTechnicalChartViewState(chart.state),bytes=JSON.stringify(chart.results),keys=createCalculationRequests('instrument-synthetic','SYNTHETIC','1D',chart.state);
  await screen.findByRole('listitem',{name:/RSI/});const engine=chart.engine();await waitFor(()=>expect(engine.coordinateFor({time:densityBars[4].time,price:engine.getSnapshot().scales.price.maximum})?.y).toBe(44));
  const before=engine.getSnapshot(),requestCount=chart.requests.mock.calls.length;
  chart.change('default');flushBounds();await waitFor(()=>expect(engine.getSnapshot().panes).toEqual(before.panes));expect(engine.getSnapshot().scales).toEqual(before.scales);
  chart.change('compact');flushBounds();await waitFor(()=>expect(engine.coordinateFor({time:densityBars[4].time,price:engine.getSnapshot().scales.price.maximum})?.y).toBe(40));
  chart.change();flushBounds();await waitFor(()=>expect(engine.getSnapshot().panes).toEqual(before.panes));
  expect(chart.factory).toHaveBeenCalledTimes(1);expect(chart.requests).toHaveBeenCalledTimes(requestCount);expect(chart.changed).not.toHaveBeenCalled();expect(serializeTechnicalChartViewState(chart.state)).toBe(saved);expect(JSON.stringify(chart.results)).toBe(bytes);expect(createCalculationRequests('instrument-synthetic','SYNTHETIC','1D',chart.state)).toEqual(keys);
 });
 it('shares measured wrapped/coarse edges with scales, grid, clips and exact-bar pointer inspection',async()=>{
  const chart=setup('compact');await screen.findByRole('listitem',{name:/RSI/});const engine=chart.engine(),plotTop=()=>engine.coordinateFor({time:densityBars[4].time,price:engine.getSnapshot().scales.price.maximum})?.y;
  await waitFor(()=>expect(plotTop()).toBe(40));await waitFor(()=>expect(clips.mock.calls.some(([,y])=>y===40)).toBe(true));expect(grid.mock.calls.some(([,y])=>y===40)).toBe(true);
  const canvas=screen.getByRole('img',{name:'Interactive market price chart'}),x=engine.coordinateForTime!(densityBars[4].time)!;
  fireEvent(canvas,new MouseEvent('pointermove',{clientX:x,clientY:39}));expect(engine.getSnapshot().crosshair).toBeNull();fireEvent(canvas,new MouseEvent('pointermove',{clientX:x,clientY:41}));expect(engine.getSnapshot().crosshair?.bar).toEqual(densityBars[4]);
  wrapped=123;touch=true;flushBounds();await waitFor(()=>expect(plotTop()).toBe(123));expect(screen.getByRole('application',{name:'Chart drawings'}).querySelector('clipPath rect')).toHaveAttribute('y','123');
  const oscillator=engine.getSnapshot().panes.find(pane=>pane.id==='rsi')!;await waitFor(()=>expect(clips.mock.calls.some(([,y])=>y===oscillator.top+44)).toBe(true));
  expect(chart.state.panes.map(pane=>pane.minimumSize)).toEqual([100,90]);expect(chart.changed).not.toHaveBeenCalled();
 });
 it('returns keyboard focus to the unified earnings control after details close',async()=>{
  setup('compact');await screen.findByRole('listitem',{name:/RSI/});const user=userEvent.setup(),trigger=screen.getByRole('button',{name:'Earnings events'});await user.click(trigger);expect(await screen.findByRole('dialog')).toBeVisible();await user.keyboard('{Escape}');await waitFor(()=>expect(trigger).toHaveFocus());
 });
 it.each([false,true])('allocates measured collapsed headers in standard/workspace layout (workspace=%s)',workspace=>{
  const layout=new PaneLayout(800,400);layout.setWorkspace(workspace);const panes=densityState().panes.map(pane=>({...pane,collapsed:pane.id==='price'}));
  layout.setDefinitions(panes);expect(layout.panes[0].height).toBe(28);
  layout.setDefinitions(panes,{price:44});expect(layout.panes[0].height).toBe(44);expect(layout.panes[1].top).toBe(44);
  layout.setDefinitions(panes);expect(layout.panes[0].height).toBe(28);expect(panes[0].minimumSize).toBe(100);
 });
});
