import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import type {DrawingPoint,DrawingRendererContext,DrawingState,MarketChartEngine} from '../core';
import {
  DrawingLayer, MY_CHARTS_DRAWING_LIMITS, MY_CHARTS_DRAWING_PROFILE, MY_CHARTS_REGRESSION_METHOD,
  builtInDrawingTools, marketDrawingContentKey, marketDrawingGeometryKey, myChartsDrawingCatalog,
  myChartsDrawingIdByKind, myChartsDrawingKindById, myChartsDrawingTool, validateMyChartsDrawing,
  type MarketDrawingRuntimeInputs, type MyChartsDrawingContent, type MyChartsDrawingId,
} from '.';
import {createMyChartsDrawingRenderers} from './my-charts-renderers';
import {hitTestPrimitives} from './geometry';

const points=[{time:24,price:40},{time:94,price:82},{time:66,price:25},{time:119,price:91}];
const authoredContent:Partial<Record<MyChartsDrawingId,MyChartsDrawingContent>>={
  table:{kind:'table',cells:[['']]},
  image:{kind:'image',assetRef:'fixture:asset',alt:'Local image'},
  post:{kind:'post',sourceRef:'fixture:post'},
  idea:{kind:'idea',title:'Authored title',body:'Authored body'},
};
function object(type:MyChartsDrawingId, anchors?:DrawingPoint[]):DrawingState {
  const tool=myChartsDrawingTool(type)!;
  return {id:'authored',type,version:tool.version,points:anchors??points.slice(0,tool.minimumAnchors),
    parameters:{...tool.defaultParameters,...(authoredContent[type]?{content:authoredContent[type]}:{})},visible:true,locked:false};
}

const coordinateFor=(point:DrawingPoint)=>({x:Number(point.time),y:point.price});
const engine={
  coordinateFor, coordinateForTime:(time:number)=>time, coordinateForPrice:(price:number)=>price,
  pointForCoordinate:(point:{x:number;y:number})=>({time:point.x,price:point.y}),
  shiftTime:(time:number,delta:number)=>time+delta,
  getSnapshot:()=>({visibleRange:{from:0,to:300},panes:[{id:'price',left:0,top:0,width:300,height:200}]}),
} as unknown as MarketChartEngine;

function context(drawing:DrawingState,patch:Partial<DrawingRendererContext>={}):DrawingRendererContext {
  return {drawing,points:drawing.points.map(coordinateFor),bounds:{width:300,height:200},
    data:[],resolveRange:()=>{throw Error('No retained-data calculation is allowed');},coordinateFor,...patch};
}

function renderer(id:MyChartsDrawingId,runtime?:MarketDrawingRuntimeInputs) {
  return createMyChartsDrawingRenderers(runtime).find(item=>item.id===id)!;
}

function input(type:string,x:number,y:number,pointerId=1,isPrimary=true) {
  const event=new MouseEvent(type,{bubbles:true,cancelable:true,button:0,clientX:x,clientY:y});
  Object.defineProperties(event,{pointerId:{value:pointerId},isPrimary:{value:isPrimary},pointerType:{value:'touch'}});
  fireEvent(screen.getByLabelText('Chart drawings'),event);
}
function tap(x:number,y:number) {input('pointerdown',x,y);input('pointerup',x,y);}
function key(value:string) {fireEvent.keyDown(screen.getByLabelText('Chart drawings'),{key:value});}

const baseProps={engine,drawingToolProfile:MY_CHARTS_DRAWING_PROFILE,drawings:[] as DrawingState[],tools:[...myChartsDrawingCatalog]};
beforeEach(()=>{vi.spyOn(SVGElement.prototype,'getBoundingClientRect').mockReturnValue(new DOMRect(0,0,300,200));});
afterEach(()=>{vi.restoreAllMocks();});

describe('My Charts catalog and rendering',()=>{
  it('maps the 42 renderer and wire IDs bidirectionally and leaves legacy definitions available',()=>{
    expect(new Set(myChartsDrawingCatalog.map(tool=>tool.id)).size).toBe(42);
    expect(new Set(myChartsDrawingCatalog.map(tool=>tool.wireKind)).size).toBe(42);
    expect(myChartsDrawingCatalog.filter(tool=>tool.category==='lines')).toHaveLength(13);
    expect(myChartsDrawingCatalog.filter(tool=>tool.category==='shapes')).toHaveLength(16);
    expect(myChartsDrawingCatalog.filter(tool=>tool.category==='annotations')).toHaveLength(13);
    for (const tool of myChartsDrawingCatalog) {
      expect(myChartsDrawingKindById[tool.id]).toBe(tool.wireKind);
      expect(myChartsDrawingIdByKind[tool.wireKind]).toBe(tool.id);
    }
    expect(myChartsDrawingIdByKind.trend_line).toBe('trend-line');
    expect(myChartsDrawingIdByKind.horizontal_line).toBe('horizontal-line');
    expect(myChartsDrawingIdByKind.vertical_line).toBe('vertical-line');
    expect(myChartsDrawingIdByKind.rectangle).toBe('rectangle');
    expect(builtInDrawingTools.find(tool=>tool.id==='price-note')).toMatchObject({version:1,input:{points:2}});
    expect(myChartsDrawingTool('price-note')).toMatchObject({version:2,input:{points:1}});
  });

  it.each(myChartsDrawingCatalog.map(tool=>tool.id))('validates and projects the named geometry for %s',id=>{
    const drawing=object(id),projected=context(drawing),definition=renderer(id);
    expect(validateMyChartsDrawing(drawing,projected.points)).toBeNull();
    expect(definition.getPrimitives(projected).length).toBeGreaterThan(0);
    const handles=definition.getHandles!(projected);
    expect(handles).toHaveLength(drawing.points.length);
    expect(handles.map(handle=>handle.label).every(Boolean)).toBe(true);
    expect(validateMyChartsDrawing({...drawing,points:[]})).toMatch(/anchors/);
  });

  it('preserves legacy Price note placement and formats the exact decimal through the host',()=>{
    const formatPrice=vi.fn((price:string)=>`CAD ${price}`);
    const decimal='40.000000000000000001';
    const point={...points[0],priceText:decimal,utcTimeText:'1970-01-01T00:00:24.000001Z'};
    const current=object('price-note',[point]);
    const definition=renderer('price-note',{formatPrice});
    expect(definition.getPrimitives(context(current))).toEqual([expect.objectContaining({kind:'multiline-text',lines:[`CAD ${decimal} Price note`]})]);
    expect(formatPrice).toHaveBeenCalledWith(decimal);
    const legacy={...current,version:1,points:[point,points[1]]};
    expect(definition.getPrimitives(context(legacy))).toEqual([expect.objectContaining({kind:'line'}),expect.objectContaining({kind:'multiline-text'})]);
  });

  it('projects circle radii from the centre and uses fill and curve geometry for hits',()=>{
    const circle=object('circle'),definition=renderer('circle');
    const rendered=definition.getPrimitives(context(circle));
    expect(rendered[0]).toMatchObject({cx:24,cy:40,rx:Math.hypot(70,42),ry:Math.hypot(70,42)});
    expect(hitTestPrimitives({x:24,y:40},rendered,6)).toBe(0);
    expect(hitTestPrimitives({x:24,y:40},definition.getPrimitives(context({...circle,parameters:{fill:false}})),6)).toBeNull();
    const arc=object('arc'),arcView=context(arc),[sampled]=renderer('arc').getPrimitives(arcView);
    if (sampled.kind!=='path') throw Error('Missing arc path');
    expect(sampled.points.at(0)).toEqual(arcView.points[0]);
    expect(sampled.points.at(-1)).toEqual(arcView.points[1]);
    expect(hitTestPrimitives(sampled.points[48],[sampled],6)).toBe(0);
    const collinear=object('arc',[{time:10,price:10},{time:40,price:40},{time:20,price:20}]);
    expect(validateMyChartsDrawing(collinear,context(collinear).points)).toMatch(/area/);
  });

  it('splits crossed channel fills and leaves unrelated null projections disconnected',()=>{
    const disjoint=object('disjoint-channel',[
      {time:20,price:20},{time:100,price:100},{time:30,price:80},{time:90,price:30},
    ]);
    expect(renderer('disjoint-channel').getPrimitives(context(disjoint)).filter(p=>p.kind==='polygon')).toHaveLength(2);
    const path=object('path',points);
    const projected=context(path,{points:[coordinateFor(points[0]),null,coordinateFor(points[2]),coordinateFor(points[3])]});
    const paths=renderer('path').getPrimitives(projected).filter(p=>p.kind==='path');
    expect(paths).toEqual([expect.objectContaining({points:[coordinateFor(points[2]),coordinateFor(points[3])]})]);
  });

  it('rejects out-of-budget points, thickness, invalid coordinates and oversized content',()=>{
    const trail=object('path',Array.from({length:MY_CHARTS_DRAWING_LIMITS.pathPoints+1},(_,index)=>({time:index,price:index})));
    expect(validateMyChartsDrawing(trail)).toMatch(/anchors/);
    const highlighter=object('highlighter');
    expect(validateMyChartsDrawing({...highlighter,parameters:{strokeThickness:34}})).toMatch(/thickness/);
    expect(validateMyChartsDrawing({...highlighter,parameters:{lineWidth:12,strokeThickness:12}})).toMatch(/width/);
    expect(validateMyChartsDrawing(object('circle',[{time:1,price:Infinity},points[1]]))).toMatch(/finite/);
    const table=object('table');
    expect(validateMyChartsDrawing({...table,parameters:{content:{kind:'table',cells:[['x'.repeat(121)]]}}})).toMatch(/content/);
  });

  it('admits only exact finite supplied regression and creates independent band segments',()=>{
    const drawing=object('regression-trend',[points[1],points[0]]);
    const sample=(time:number,fitted:number)=>({time,fitted,upper:fitted+3,lower:fitted-3});
    const result={status:'available' as const,drawingId:drawing.id,geometryKey:marketDrawingGeometryKey(drawing),
      contextKey:'listing|interval|currency|basis|evidence',method:MY_CHARTS_REGRESSION_METHOD,provenanceLabel:'Fixture fit',
      segments:[[sample(25,55),sample(28,57)],[sample(75,60),sample(90,67)]]};
    const ready={calculationContextKey:result.contextKey,regressionById:{[drawing.id]:result}};
    const projected=context(drawing),definition=renderer('regression-trend',ready);
    expect(definition.getPrimitives(projected).filter(p=>p.kind==='band')).toHaveLength(2);
    expect(definition.describe!(projected)).toBe('Fixture fit');
    expect(definition.describe!(context(drawing,{geometryDraft:true}))).toMatch(/unavailable/);
    expect(definition.describe!(context({...drawing,points:[points[0],points[1]]}))).toMatch(/unavailable/);
    expect(renderer('regression-trend',{...ready,calculationContextKey:'revised'}).describe!(projected)).toMatch(/unavailable/);
    const broken={...result,segments:[[sample(25,55),sample(90,Infinity)]]};
    expect(renderer('regression-trend',{...ready,regressionById:{[drawing.id]:broken}}).describe!(projected)).toMatch(/Invalid/);
    expect(definition.describe!(context(drawing,{coordinateFor:()=>null}))).toMatch(/unavailable/);
  });
});

describe('My Charts placement, controlled editing and runtime actions',()=>{
  it.each(myChartsDrawingCatalog.map(tool=>tool.id))('creates %s once at its declared anchor count and cancels without a write',id=>{
    const activeTool=myChartsDrawingTool(id)!,onDrawingsChange=vi.fn(),onSelectedDrawingIdsChange=vi.fn();
    const content=authoredContent[id];
    const editor=content?{active:true,contextKey:'fixture',runtime:{creationContent:{contextKey:'fixture',content}}}:undefined;
    render(<DrawingLayer {...baseProps} {...{activeTool,onDrawingsChange,onSelectedDrawingIdsChange,editor}}/>);
    if (activeTool.input.mode==='freehand') {
      input('pointerdown',24,40);input('pointermove',56,82);input('pointerup',94,82);
    } else {
      for (const point of points.slice(0,activeTool.minimumAnchors)) tap(point.time,point.price);
      if (activeTool.input.mode==='variable') {
        expect(onDrawingsChange).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button',{name:'Finish drawing'}));
      }
    }
    expect(onDrawingsChange).toHaveBeenCalledTimes(1);
    const [document,metadata]=onDrawingsChange.mock.calls[0];
    expect(document[0]).toMatchObject({type:id,version:activeTool.version,visible:true});
    expect(document[0].points.length).toBeGreaterThanOrEqual(activeTool.minimumAnchors);
    expect(document[0].points[0]).toHaveProperty('priceText','40');
    expect(document[0].parameters.content).toEqual(content);
    expect(metadata.type).toBe('create');
    key('Escape');
    expect(onDrawingsChange).toHaveBeenCalledTimes(1);
  });

  it.each(['table','image','post','idea'] as const)('blocks %s with absent, invalid or stale content and gives the editor status',id=>{
    const activeTool=myChartsDrawingTool(id),onDrawingsChange=vi.fn(),onSelectedDrawingIdsChange=vi.fn();
    const valid=authoredContent[id]!;
    const invalid:Record<typeof id,MyChartsDrawingContent>={
      table:{kind:'table',cells:[['a','b'],['incomplete']]},
      image:{kind:'image',assetRef:' ',alt:''},
      post:{kind:'post',sourceRef:''},
      idea:{kind:'idea',title:' ',body:' '},
    };
    const tile=(creationContent?:{contextKey:string;content:MyChartsDrawingContent})=><DrawingLayer {...baseProps}
      {...{activeTool,onDrawingsChange,onSelectedDrawingIdsChange}} editor={{active:true,contextKey:'current',runtime:{creationContent}}}/>;
    const view=render(tile());
    for (const input of [undefined,{contextKey:'old',content:valid},{contextKey:'current',content:invalid[id]},
      {contextKey:'current',content:id==='table'?authoredContent.image!:authoredContent.table!}]) {
      view.rerender(tile(input));
      expect(screen.getByRole('status')).toHaveTextContent(`Provide valid ${activeTool?.label} content`);
      tap(24,40);tap(94,82);key(' ');key('Enter');
      expect(onDrawingsChange).not.toHaveBeenCalled();
      expect(onSelectedDrawingIdsChange).not.toHaveBeenCalled();
    }
    expect(validateMyChartsDrawing({...object(id),parameters:{}})).toMatch(/content/);
  });

  it('cancels open image captures when staged content is cancelled or the editor context changes',()=>{
    const activeTool=myChartsDrawingTool('image'),onDrawingsChange=vi.fn(),onSelectedDrawingIdsChange=vi.fn();
    const content=authoredContent.image!;
    const tile=(contextKey:string,creationContent?:{contextKey:string;content:MyChartsDrawingContent})=><DrawingLayer {...baseProps}
      {...{activeTool,onDrawingsChange,onSelectedDrawingIdsChange}} editor={{active:true,contextKey,runtime:{creationContent}}}/>;
    const staged={contextKey:'first',content};
    const view=render(tile('first',staged));
    input('pointerdown',24,40);input('pointermove',94,82);
    view.rerender(tile('first'));
    input('pointerup',94,82);
    expect(onDrawingsChange).not.toHaveBeenCalled();
    expect(onSelectedDrawingIdsChange).not.toHaveBeenCalled();
    view.rerender(tile('first',staged));
    tap(24,40);
    view.rerender(tile('second',staged));
    tap(94,82);
    expect(onDrawingsChange).not.toHaveBeenCalled();
    expect(onSelectedDrawingIdsChange).not.toHaveBeenCalled();
    view.rerender(tile('second',{contextKey:'second',content}));
    key(' ');key('ArrowRight');key('ArrowDown');key(' ');
    expect(onDrawingsChange).toHaveBeenCalledExactlyOnceWith([expect.objectContaining({
      type:'image',parameters:expect.objectContaining({content}),
      points:[expect.objectContaining({time:150,price:100}),expect.objectContaining({time:155,price:105})],
    })],expect.objectContaining({type:'create'}));
    expect(onSelectedDrawingIdsChange).toHaveBeenCalledTimes(1);
  });

  it('accepts a source-only Idea and rejects runtime media fields in authored content',()=>{
    expect(validateMyChartsDrawing({...object('idea'),parameters:{content:{kind:'idea',sourceRef:'fixture:idea',title:'',body:''}}})).toBeNull();
    expect(validateMyChartsDrawing({...object('image'),parameters:{content:{kind:'image',assetRef:'asset',alt:'Fixture',src:'runtime-only'}}})).toMatch(/content/);
  });

  it('lets the keyboard place ordered anchors, undo a tentative vertex and finish',()=>{
    const onDrawingsChange=vi.fn();
    render(<DrawingLayer {...baseProps} activeTool={myChartsDrawingTool('path')} onDrawingsChange={onDrawingsChange} onSelectedDrawingIdsChange={()=>{}}/>);
    key(' ');key('ArrowRight');key(' ');key('Backspace');
    expect(screen.getByRole('button',{name:'Finish drawing'})).toBeDisabled();
    key('ArrowDown');key(' ');key('Enter');
    expect(onDrawingsChange.mock.calls[0][0][0].points).toMatchObject([{time:150,price:100},{time:155,price:105}]);
  });

  it('keeps a coincident/collinear fixed draft editable and cancels on a competing touch',()=>{
    const onDrawingsChange=vi.fn();
    render(<DrawingLayer {...baseProps} activeTool={myChartsDrawingTool('arc')} onDrawingsChange={onDrawingsChange}/>);
    tap(20,20);tap(40,40);tap(30,30);
    expect(screen.getByRole('status')).toHaveTextContent(/span an area/);
    expect(onDrawingsChange).not.toHaveBeenCalled();
    input('pointerdown',45,35,2,false);
    expect(screen.queryByRole('button',{name:'Cancel drawing'})).toBeNull();
    tap(20,20);tap(40,40);tap(35,28);
    expect(onDrawingsChange.mock.calls.filter(([,metadata])=>metadata.type==='create')).toHaveLength(1);
  });

  it('only fires the legacy alert for a currently eligible ID and evaluates a changed predicate',()=>{
    const onAlertIntent=vi.fn(),onDrawingsChange=vi.fn();
    const drawing={...object('trend-line'),locked:true};
    const view=render(<DrawingLayer {...baseProps} drawings={[drawing]} selectedDrawingIds={[drawing.id]}
      editor={{active:true,onAlertIntent,canAlertDrawing:()=>true}} onDrawingsChange={onDrawingsChange}/>);
    fireEvent.click(screen.getByRole('button',{name:'Create alert'}));
    expect(onAlertIntent).toHaveBeenCalledExactlyOnceWith(drawing.id);
    view.rerender(<DrawingLayer {...baseProps} drawings={[drawing]} selectedDrawingIds={[drawing.id]}
      editor={{active:true,onAlertIntent,canAlertDrawing:()=>false}} onDrawingsChange={onDrawingsChange}/>);
    expect(screen.queryByRole('button',{name:'Create alert'})).toBeNull();
    view.rerender(<DrawingLayer {...baseProps} drawings={[{...drawing,type:'ray'}]} selectedDrawingIds={[drawing.id]}
      editor={{active:true,onAlertIntent,canAlertDrawing:()=>true}} onDrawingsChange={onDrawingsChange}/>);
    expect(screen.queryByRole('button',{name:'Create alert'})).toBeNull();
    expect(onDrawingsChange).not.toHaveBeenCalled();
  });

  it('uses explicit preview intents, preserves the source action on error and rejects stale runtime context',async()=>{
    const drawing={...object('post'),parameters:{content:{kind:'post',sourceRef:'public:item'}}};
    const onContentIntent=vi.fn(),onDrawingsChange=vi.fn();
    const runtime:MarketDrawingRuntimeInputs={contentContextKey:'account-1',onContentIntent,
      contentById:{[drawing.id]:{kind:'post',status:'error',message:'Preview timed out',drawingId:drawing.id,
        contentKey:marketDrawingContentKey(drawing),contextKey:'account-1'}}};
    const tile=(inputs:MarketDrawingRuntimeInputs,active:boolean)=><DrawingLayer {...baseProps} drawings={[drawing]}
      selectedDrawingIds={[drawing.id]} editor={{active,runtime:inputs}} onDrawingsChange={onDrawingsChange}/>;
    const view=render(tile(runtime,true));
    expect(screen.getByText('Preview timed out')).toBeInTheDocument();
    expect(onContentIntent).not.toHaveBeenCalled();
    const more=screen.getByRole('button',{name:'More drawing actions'});
    act(()=>more.focus());
    fireEvent.keyDown(more,{key:'Enter'});
    expect(await screen.findByRole('menuitem',{name:'Open source'})).toBeInTheDocument();
    fireEvent.click(screen.getByRole('menuitem',{name:'Load preview'}));
    expect(onContentIntent).toHaveBeenCalledExactlyOnceWith(drawing.id,'load-preview');
    view.rerender(tile({...runtime,contentContextKey:'account-2'},false));
    await waitFor(()=>expect(screen.queryByText('Preview timed out')).toBeNull());
    expect(screen.getByText('Preview unavailable')).toBeInTheDocument();
    expect(screen.queryByRole('button',{name:'More drawing actions'})).toBeNull();
    key('Delete');
    expect(onDrawingsChange).not.toHaveBeenCalled();
  });
});
