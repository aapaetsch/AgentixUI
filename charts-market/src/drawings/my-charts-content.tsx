import type {DrawingPrimitive, DrawingRendererContext} from '../core';
import {MY_CHARTS_DRAWING_LIMITS, type MyChartsDrawingContent} from './my-charts-catalog';
import {myChartsContentView, type MarketDrawingRuntimeInputs} from './my-charts-runtime';

export type DrawingPlot = {left?:number;top:number;width:number;height:number};

export function myChartsContentBounds(context: DrawingRendererContext, plot: DrawingPlot): Extract<DrawingPrimitive,{kind:'rect'}>|null {
  const kind=context.drawing.type;
  const [a,b]=context.points;
  if (!a||!['image','table','post','idea'].includes(kind)) return null;
  const left=plot.left??0,right=left+plot.width,bottom=plot.top+plot.height;
  const cells=(context.drawing.parameters.content as Extract<MyChartsDrawingContent,{kind:'table'}>|undefined)?.cells;
  if (kind==='image') {
    if (!b) return null;
    return {id:'content',kind:'rect',closed:true,x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),width:Math.abs(a.x-b.x),height:Math.abs(a.y-b.y)};
  }
  if (a.x<left||a.x>right||a.y<plot.top||a.y>bottom) return null;
  const width=Math.min(plot.width,kind==='table'?Math.max(104,Math.min(320,(cells?.[0]?.length??2)*76)):188);
  const height=Math.min(plot.height,kind==='table'?Math.min(214,Math.max(44,(cells?.length??1)*27+10)):86);
  return {id:'content',kind:'rect',closed:true,x:Math.min(a.x,right-width),y:Math.min(a.y,bottom-height),width,height};
}

export function MyChartsContent({context,plot,runtime}:{
  context:DrawingRendererContext;plot:DrawingPlot;runtime?:MarketDrawingRuntimeInputs;
}) {
  const box=myChartsContentBounds(context,plot);
  if (!box||box.width<=0||box.height<=0) return null;
  const {drawing}=context;
  const view=myChartsContentView(drawing,runtime);
  const content=drawing.parameters.content as MyChartsDrawingContent|undefined;
  const crop=(value:unknown,limit:number)=>typeof value==='string'?value.slice(0,limit):'';
  const alt=content?.kind==='image'?crop(content.alt,4000):'';
  const image=view?.kind==='image'&&view.status==='ready'?view:undefined;
  const card=view&&(view.kind==='post'||view.kind==='idea')&&view.status==='ready'?view:undefined;
  const status=view&&view.status!=='ready'?crop(view.message,160):'';
  const rows=content?.kind==='table'&&Array.isArray(content.cells)?content.cells.slice(0,MY_CHARTS_DRAWING_LIMITS.tableRows):[];
  const title=card?crop(card.title,160):content?.kind==='idea'?crop(content.title,160):'';
  const detail=card?crop(card.description,300):content?.kind==='idea'?crop(content.body,300):'';
  return <foreignObject x={box.x} y={box.y} width={box.width} height={box.height} data-drawing-content={drawing.id}>
    <div className="h-full overflow-hidden rounded border border-border bg-background/95 text-xs text-foreground">
      {drawing.type==='image'?image?<img src={image.src} alt={alt||crop(image.alt,160)||'Drawing image'} draggable={false}
        className={drawing.parameters.preserveAspect===false?'size-full object-fill':'size-full object-contain'} />:<p className="m-1 break-words">{status||alt||'Image unavailable'}</p>
        :drawing.type==='table'?rows.length?<table className="w-full table-fixed border-collapse text-left"><caption className="sr-only">Drawing table</caption><tbody>
          {rows.map((row,i)=>Array.isArray(row)?<tr key={i}>{row.slice(0,MY_CHARTS_DRAWING_LIMITS.tableColumns).map((cell,j)=>i===0
            ?<th scope="col" key={j} className="truncate border-b border-r border-border bg-muted p-1" title={crop(cell,240)}>{crop(cell,240)}</th>
            :<td key={j} className="truncate border-b border-r border-border p-1" title={crop(cell,240)}>{crop(cell,240)}</td>)}</tr>:null)}
        </tbody></table>:<p className="m-1">Table</p>
        :<div className="space-y-0.5 p-1.5">
          <p className="truncate font-semibold">{title||(drawing.type==='post'?'Post':'Idea')}</p>
          {card?.siteName?<p className="truncate text-muted-foreground">{crop(card.siteName,80)}</p>:null}
          {detail?<p className="line-clamp-2 break-words">{detail}</p>:null}
          {!card?<p className="line-clamp-2 break-words text-muted-foreground">{status||'Preview unavailable'}</p>:null}
        </div>}
    </div>
  </foreignObject>;
}
