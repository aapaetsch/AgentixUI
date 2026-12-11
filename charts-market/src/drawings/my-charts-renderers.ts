import type {DrawingCoordinate, DrawingPrimitive, DrawingRendererContext, DrawingRendererDefinition, MarketTime} from '../core';
import {marketTimeKey} from '../core';
import {drawingPresentation, marketDrawingGeometryKey, validExactPrice} from './editor-state';
import {clipLineToBounds, defaultDrawingHandles, distanceBetween, hitTestPrimitives} from './geometry';
import {MY_CHARTS_DRAWING_LIMITS, myChartsDrawingCatalog, myChartsHandleRole, myChartsMaximumAnchors, validateMyChartsDrawing, type MyChartsDrawingId} from './my-charts-catalog';
import {MY_CHARTS_REGRESSION_METHOD, type MarketDrawingRuntimeInputs} from './my-charts-runtime';
import {builtInDrawingRenderers} from './renderers';
import {myChartsContentBounds} from './my-charts-content';

type Point = DrawingCoordinate;
type Context = DrawingRendererContext;
type Primitive = DrawingPrimitive;
const offset = (p:Point,x:number,y:number):Point => ({x:p.x+x,y:p.y+y});
const between = (a:Point,b:Point,t:number):Point => ({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const line = (id:string,from:Point,to:Point):Primitive => ({id,kind:'line',from,to});
const path = (id:string,points:Point[]):Primitive => ({id,kind:'path',points});
const polygon = (id:string,points:Point[],fill?:string):Primitive => ({id,kind:'polygon',points,closed:true,fill});
const label = (id:string,at:Point,lines:string[]):Primitive => ({id,kind:'multiline-text',at,lines,background:true});
const primary = 'currentColor';
const finitePoint = (point:Point|null):point is Point => !!point&&Number.isFinite(point.x)&&Number.isFinite(point.y);

function setting(context:Context,key:string,fallback:number,min:number,max:number):number {
  const value=context.drawing.parameters[key];
  return typeof value==='number'&&Number.isFinite(value)&&value>=min&&value<=max?value:fallback;
}

function orderedRuns(context:Context, points:readonly (Point|null)[], times:readonly MarketTime[]):Point[][] {
  const runs:Point[][]=[];
  let run:Point[]=[];
  points.forEach((point,index)=>{
    if (!finitePoint(point)||index>0&&context.isTimeSegmentContinuous?.(times[index-1],times[index])===false) {
      if (run.length) runs.push(run);
      run=[];
    }
    if (finitePoint(point)) run.push(point);
  });
  if (run.length) runs.push(run);
  return runs;
}

/** One projected polyline serves paint and hit testing, with fixed sampling cost. */
function bezier(a:Point,b:Point,c:Point,d?:Point):Point[] {
  return Array.from({length:65},(_,index)=>{
    const t=index/64;
    if (!d) return between(between(a,c,t),between(c,b,t),t);
    const middle=between(c,d,t);
    return between(between(between(a,c,t),middle,t),between(middle,between(d,b,t),t),t);
  });
}

function circularArc(a:Point,b:Point,c:Point):Point[] {
  const u=offset(b,-a.x,-a.y),v=offset(c,-a.x,-a.y);
  const determinant=2*(u.x*v.y-u.y*v.x);
  if (Math.abs(determinant)<0.000002) return [];
  const uu=u.x*u.x+u.y*u.y,vv=v.x*v.x+v.y*v.y;
  const center=offset(a,(uu*v.y-vv*u.y)/determinant,(u.x*vv-v.x*uu)/determinant);
  const radius=distanceBetween(a,center);
  const angle=(p:Point)=>Math.atan2(p.y-center.y,p.x-center.x);
  const start=angle(a),period=2*Math.PI;
  const fromStart=(p:Point)=>(angle(p)-start+period)%period;
  const end=fromStart(b),middle=fromStart(c);
  const turn=end>=middle?end:end-period;
  const bend=end>=middle?middle:middle-period;
  const segment=(from:number,to:number)=>Array.from({length:47},(_,index)=>{
    const theta=start+from+(to-from)*(index+1)/48;
    return offset(center,radius*Math.cos(theta),radius*Math.sin(theta));
  });
  return [a,...segment(0,bend),c,...segment(bend,turn),b];
}

function rotatedCorners(a:Point,b:Point,c:Point):Point[] {
  const length=distanceBetween(a,b);
  if (!length) return [];
  const nx=(a.y-b.y)/length,ny=(b.x-a.x)/length;
  const width=(c.x-a.x)*nx+(c.y-a.y)*ny;
  return [a,b,offset(b,width*nx,width*ny),offset(a,width*nx,width*ny)];
}

function channelPrimitives(context:Context,id:MyChartsDrawingId):Primitive[] {
  const [a,b,c,d]=context.points;
  if (!a||!b||!c||id==='disjoint-channel'&&!d) return [];
  const {parameters}=context.drawing;
  let first=[a,b] as [Point,Point], second:[Point,Point];
  const out:Primitive[]=[];
  if (id==='parallel-channel') {
    const width=distanceBetween(a,b);
    if (!width) return [];
    const nx=(a.y-b.y)/width,ny=(b.x-a.x)/width;
    const delta=(c.x-a.x)*nx+(c.y-a.y)*ny;
    second=[offset(a,delta*nx,delta*ny),offset(b,delta*nx,delta*ny)];
    const left=parameters.extendLeft===true,right=parameters.extendRight===true;
    if (left||right) {
      const ordered=a.x<b.x||a.x===b.x&&a.y<=b.y;
      const project=(edge:[Point,Point]):[Point,Point]=>{
        const forward=left&&right||right===ordered;
        const [start,end]=forward?edge:[edge[1],edge[0]];
        const clipped=clipLineToBounds(start,end,context.bounds,left&&right?'infinite':'ray')??[start,end];
        return forward?clipped:[clipped[1],clipped[0]];
      };
      first=project(first);second=project(second);
    }
  } else {
    second=id==='flat-top-bottom'?[{x:a.x,y:c.y},{x:b.x,y:c.y}]:[c,d!];
  }
  if (parameters.showBoundaries!==false) out.push(line('first',...first),line('second',...second));
  let [start,end]=first,[lowerStart,lowerEnd]=second;
  if (id==='disjoint-channel') {
    const left=Math.max(Math.min(a.x,b.x),Math.min(c.x,d!.x));
    const right=Math.min(Math.max(a.x,b.x),Math.max(c.x,d!.x));
    if (left>=right) return out;
    const at=(p:Point,q:Point,x:number)=>between(p,q,(x-p.x)/(q.x-p.x));
    start=at(a,b,left);end=at(a,b,right);lowerStart=at(c,d!,left);lowerEnd=at(c,d!,right);
  }
  if (parameters.fill!==false) {
    const firstDelta=start.y-lowerStart.y,lastDelta=end.y-lowerEnd.y;
    if (id!=='parallel-channel'&&firstDelta*lastDelta<0) {
      const cross=between(start,end,firstDelta/(firstDelta-lastDelta));
      out.unshift(polygon('fill-a',[start,lowerStart,cross]),polygon('fill-b',[cross,end,lowerEnd]));
    } else out.unshift(polygon('fill',[start,end,lowerEnd,lowerStart]));
  }
  if (parameters.showMidline!==false) out.push({...line('centre',between(start,lowerStart,0.5),between(end,lowerEnd,0.5)),dashStyle:'dashed'});
  return out;
}

function regression(context:Context,runtime?:MarketDrawingRuntimeInputs): {primitives:Primitive[];description:string} {
  const {drawing}=context;
  const result=runtime?.regressionById?.[drawing.id];
  const status=(description:string)=>{
    const anchor=context.points.find(finitePoint);
    const anchors=context.points.flatMap((p,index)=>finitePoint(p)?[{id:`window-${index}`,kind:'ellipse' as const,cx:p.x,cy:p.y,rx:4,ry:4,fill:'none'}]:[]);
    return {primitives:anchor?[...anchors,label('regression-status',offset(anchor,6,-8),[description])]:[],description};
  };
  if (context.geometryDraft||!runtime?.calculationContextKey||!result||result.drawingId!==drawing.id
    ||result.method!==MY_CHARTS_REGRESSION_METHOD||result.geometryKey!==marketDrawingGeometryKey(drawing)
    ||result.contextKey!==runtime.calculationContextKey) return status('Regression unavailable');
  if (result.status!=='available') return status(result.message.slice(0,160)||'Regression unavailable');
  if (result.segments.length>MY_CHARTS_DRAWING_LIMITS.regressionSamples||drawing.points.length!==2||!drawing.points.every(point=>Number.isFinite(marketTimeKey(point.time)))) return status('Regression unavailable');
  const [start,end]=drawing.points.map(point=>marketTimeKey(point.time)).sort((a,b)=>a-b);
  let count=0, previousTime=-Infinity;
  const primitives:Primitive[]=[];
  const {parameters}=drawing;
  for (const segment of result.segments) {
    count+=segment.length;
    if (count>MY_CHARTS_DRAWING_LIMITS.regressionSamples) return status('Regression exceeds sample limit');
    let fitted:Point[]=[],upper:Point[]=[],lower:Point[]=[];
    let previousSample:MarketTime|undefined;
    const flush=()=>{
      if (fitted.length>=2) {
        const id=`regression-${primitives.length}`;
        if (parameters.fill!==false) primitives.push({id:`${id}-band`,kind:'band',upper,lower});
        if (parameters.showBoundaries!==false) primitives.push(path(`${id}-upper`,upper),path(`${id}-lower`,lower));
        if (parameters.showMidline!==false) primitives.push({...path(`${id}-fit`,fitted),dashStyle:'dashed'});
      }
      fitted=[];upper=[];lower=[];previousSample=undefined;
    };
    for (const sample of segment) {
      const time=marketTimeKey(sample.time);
      if (!Number.isFinite(time)||time<=previousTime||time<start||time>end
        ||![sample.fitted,sample.upper,sample.lower].every(Number.isFinite)
        ||sample.lower>sample.fitted||sample.fitted>sample.upper) return status('Invalid supplied regression');
      previousTime=time;
      const [fit,top,bottom]=[sample.fitted,sample.upper,sample.lower].map(price=>context.coordinateFor({time:sample.time,price}));
      if (previousSample!==undefined&&context.isTimeSegmentContinuous?.(previousSample,sample.time)===false) flush();
      if (context.isTimeSegmentContinuous?.(sample.time,sample.time)===false||!finitePoint(fit)||!finitePoint(top)||!finitePoint(bottom)) {
        flush();continue;
      }
      fitted.push(fit);upper.push(top);lower.push(bottom);previousSample=sample.time;
    }
    flush();
  }
  return primitives.length?{primitives,description:result.provenanceLabel.slice(0,160)}:status('Regression unavailable in this view');
}

function annotation(context:Context,id:MyChartsDrawingId,runtime?:MarketDrawingRuntimeInputs): Primitive[] {
  const [a,b]=context.points;
  if (!a) return [];
  const position=id==='callout'||id==='price-note'&&context.drawing.version===1?b:a;
  if (!position) return [];
  const {drawing}=context;
  const point=drawing.points[0];
  const exact=validExactPrice(point.priceText,point.price)?point.priceText:String(point.price);
  const price=id==='price-label'||id==='price-note'?(runtime?.formatPrice?.(exact)??exact).slice(0,160):'';
  const presented=drawingPresentation(drawing).text?.value;
  const text=typeof presented==='string'?presented:typeof drawing.parameters.text==='string'?drawing.parameters.text:'';
  const leader=position===b?[line('leader',a,b)]:[];
  const content=(id==='price-label'?price:[price,text].filter(Boolean).join(' ')).slice(0,4000);
  const style=drawingPresentation(drawing).text;
  const fontSize=style&&Number.isFinite(style.fontSize)&&style.fontSize>=8&&style.fontSize<=48?style.fontSize:12;
  const plot=context.plotBounds??{left:0,top:0,...context.bounds};
  const left=plot.left??0,right=left+plot.width,bottom=plot.top+plot.height;
  if (position.x<left||position.x>right||position.y<plot.top||position.y>bottom) return leader;
  const columnLimit=Math.max(1,Math.min(40,Math.floor((plot.width-12)/(fontSize*.6))));
  const rowLimit=Math.max(1,Math.min(8,Math.floor((plot.height-6)/(fontSize+4))));
  const pattern=new RegExp(`[^\\n]{1,${columnLimit}}|\\n`,'g');
  const lines=content.match(pattern)?.filter(value=>value!=='\n').slice(0,rowLimit)??[];
  if (!lines.length) return leader;
  const width=Math.max(...lines.map(value=>value.length))*fontSize*.6+10;
  const height=lines.length*(fontSize+4)+6;
  const leftAligned=style?.horizontalAlignment==='left',rightAligned=style?.horizontalAlignment==='right';
  const x=leftAligned?position.x:rightAligned?position.x-width:position.x-width/2;
  const y=style?.verticalAlignment==='bottom'?position.y+fontSize+2
    :style?.verticalAlignment==='middle'?position.y-height/2+fontSize+2:position.y-8;
  const at={x:Math.max(left,Math.min(right-width,x)),y:Math.max(plot.top+fontSize+2,Math.min(bottom-height+fontSize+2,y))};
  return [...leader,{
    id:'annotation',kind:'multiline-text',at,lines,background:id!=='text',
    fontSize,fontWeight:style?.bold?'bold':'normal',fontStyle:style?.italic?'italic':'normal',textColor:style?.color,
  }];
}

const legacyById=new Map(builtInDrawingRenderers.map(renderer=>[renderer.id,renderer]));

function primitives(context:Context,id:MyChartsDrawingId,runtime?:MarketDrawingRuntimeInputs): Primitive[] {
  const [a,b,c,d]=context.points;
  if (!finitePoint(a)) return [];
  const size=setting(context,'markerSize',id==='arrow'||id==='path'?9:18,6,36);
  const marker=(points:Point[]):Primitive=>({...polygon('marker',points,primary),fillOpacity:1});
  switch(id) {
    case 'info-line': case 'trend-angle': {
      if (!finitePoint(b)) return [];
      const angle=Math.atan2(a.y-b.y,b.x-a.x)*180/Math.PI;
      return [line('segment',a,b),...(id==='trend-angle'?[label('view-angle',offset(between(a,b,.5),0,-8),[`View angle ${angle.toFixed(1)}°`])]:[])];
    }
    case 'parallel-channel': case 'flat-top-bottom': case 'disjoint-channel': return channelPrimitives(context,id);
    case 'triangle': return a&&b&&c?[polygon('shape',[a,b,c],context.drawing.parameters.fill===false?'none':undefined)]:[];
    case 'horizontal-ray': return a.x<context.bounds.width?[line('ray',a,{x:context.bounds.width,y:a.y})]:[];
    case 'circle': {
      if (!b) return [];
      const radius=distanceBetween(a,b);
      return [{id:'circle',kind:'ellipse',cx:a.x,cy:a.y,rx:radius,ry:radius,closed:true,fill:context.drawing.parameters.fill===false?'none':undefined}];
    }
    case 'rotated-rectangle': return b&&c?[polygon('shape',rotatedCorners(a,b,c),context.drawing.parameters.fill===false?'none':undefined)]:[];
    case 'arc': case 'curve': case 'double-curve': {
      if (!b||!c||id==='double-curve'&&!d) return [];
      return [path('curve',id==='arc'?circularArc(a,b,c):bezier(a,b,c,id==='double-curve'?d!:undefined))];
    }
    case 'path': case 'polyline': case 'brush': case 'highlighter': {
      const stroke=id==='brush'||id==='highlighter';
      const max=stroke?MY_CHARTS_DRAWING_LIMITS.strokePoints:MY_CHARTS_DRAWING_LIMITS.pathPoints;
      if (context.points.length>max) return [];
      const runs=orderedRuns(context,context.points,context.drawing.points.map(point=>point.time));
      const closed=id==='polyline'&&context.drawing.parameters.closed===true&&runs.length===1&&runs[0].length>=3
        &&context.isTimeSegmentContinuous?.(context.drawing.points[0].time,context.drawing.points.at(-1)!.time)!==false;
      if (closed) return [polygon('closed',runs[0],context.drawing.parameters.fill===false?'none':undefined)];
      const shapes:Primitive[]=runs.filter(run=>run.length>1).map((run,index)=>({
        ...path(`path-${index}`,run),
        ...(stroke?{lineWidth:setting(context,'strokeThickness',id==='highlighter'?12:2,1,id==='highlighter'?32:12),lineCap:'round' as const,lineJoin:'round' as const}:{}),
      }));
      const end=runs.at(-1);
      if (id==='path'&&end&&end.length>=2&&end.at(-1)===context.points.at(-1)) shapes.push({id:'endpoint',kind:'arrowhead',at:end.at(-1)!,from:end.at(-2)!,size,fill:primary,fillOpacity:1});
      return shapes;
    }
    case 'arrow': return b?[line('shaft',a,b),{id:'tip',kind:'arrowhead',at:b,from:a,size,fill:primary,fillOpacity:1}]:[];
    case 'arrow-marker': {
      if (!b) return [];
      const length=distanceBetween(a,b);
      if (!length) return [];
      const head=Math.min(size,length),base=between(b,a,head/length),nx=(a.y-b.y)/length,ny=(b.x-a.x)/length;
      const wing=(p:Point,width:number)=>offset(p,nx*width,ny*width);
      return [marker([b,wing(base,head*.6),wing(base,head*.22),wing(a,head*.22),wing(a,-head*.22),wing(base,-head*.22),wing(base,-head*.6)])];
    }
    case 'arrow-mark-up': case 'arrow-mark-down': {
      const sign=id==='arrow-mark-up'?1:-1;
      const p=(x:number,y:number)=>offset(a,x*size,y*size*sign);
      return [marker([a,p(.6,.6),p(.24,.6),p(.24,1),p(-.24,1),p(-.24,.6),p(-.6,.6)])];
    }
    case 'pin': return [marker([a,offset(a,-size*.48,-size*.64),offset(a,size*.48,-size*.64)]),
      {id:'pin-head',kind:'ellipse',cx:a.x,cy:a.y-size*.72,rx:size*.5,ry:size*.5,closed:true,fill:primary,fillOpacity:1}];
    case 'flag-mark': case 'signpost': {
      const top=offset(a,0,-size);
      return [line('post',a,top),marker([top,offset(top,size,0),offset(top,size*.8,size*.27),offset(top,size,size*.55),offset(top,0,size*.55)]),
        ...(id==='signpost'?annotation({...context,points:[offset(a,size+2,-size*.4)]},id,runtime):[])];
    }
    case 'text': case 'note': case 'price-note': case 'price-label': case 'callout': case 'comment':
      return annotation(context,id,runtime);
    case 'table': case 'image': case 'post': case 'idea': {
      const box=myChartsContentBounds(context,context.plotBounds??{top:0,...context.bounds});
      return box?[{...box,stroke:'none'}]:[{id:'content-anchor',kind:'ellipse',cx:a.x,cy:a.y,rx:4,ry:4,fill:'none'}];
    }
    default: return (legacyById.get(id)?.getPrimitives(context)??[]).map(primitive=>
      context.drawing.parameters.fill===false?{...primitive,fill:'none'}:primitive);
  }
}

export function createMyChartsDrawingRenderers(runtime?: MarketDrawingRuntimeInputs): DrawingRendererDefinition[] {
  return myChartsDrawingCatalog.map(tool=>{
    const cache=new WeakMap<Context,Primitive[]>();
    const fitCache=new WeakMap<Context,ReturnType<typeof regression>>();
    const fit=(context:Context)=>{
      const existing=fitCache.get(context);
      if (existing) return existing;
      const result=regression(context,runtime);
      fitCache.set(context,result);return result;
    };
    const isIncomplete=(context:Context)=>validateMyChartsDrawing(context.drawing,context.points);
    const getPrimitives=(context:Context):Primitive[]=>{
      const existing=cache.get(context);
      if (existing) return existing;
      const invalid=isIncomplete(context);
      const result=invalid?context.points.slice(0,myChartsMaximumAnchors(context.drawing)).flatMap((point,index)=>finitePoint(point)?[
        {id:`invalid-${index}`,kind:'ellipse' as const,cx:point.x,cy:point.y,rx:4,ry:4,fill:'none'},
      ]:[]):tool.id==='regression-trend'?fit(context).primitives:primitives(context,tool.id,runtime);
      cache.set(context,result);
      return result;
    };
    return {
      id:tool.id,getPrimitives,
      getHandles:context=>defaultDrawingHandles(context).slice(0,myChartsMaximumAnchors(context.drawing)).map(handle=>({
        ...handle,label:myChartsHandleRole(tool,handle.pointIndex,context.drawing.points.length),
      })),
      hitTest:(point,context,tolerance)=>{
        const distance=hitTestPrimitives(point,getPrimitives(context),tolerance);
        if (distance!=null) return {kind:'body',distance};
        if (tool.category==='annotations') {
          const anchor=context.points[0];
          if (anchor&&distanceBetween(point,anchor)<=tolerance) return {kind:'body',distance:distanceBetween(point,anchor)};
        }
        return null;
      },
      describe: context=>isIncomplete(context)??(tool.id==='regression-trend'?fit(context).description:''),
    };
  });
}
