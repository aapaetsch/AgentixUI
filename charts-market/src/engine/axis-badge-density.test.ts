import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {compactBadgeMetrics} from './badge-metrics';
import {layoutAxisBadges,type AxisBadge} from './axis-badges';
import {createMarketChartEngine} from './canvas-engine';
import {validateMarketPresentation,type MarketChartEngine,type MarketChartEngineOptions,type MarketChartPresentation} from '../core';

const theme={background:'#101820',text:'#f1f5f9',border:'#64748b',grid:'#334155',positive:'#22c55e',negative:'#ef4444',primary:'#38bdf8'},referenceColor='#a78bfa',studyColor='#fb923c';
const bars=Array.from({length:24},(_,i)=>({time:1790000000+i*60,open:24,high:30,low:10,close:24.25,volume:0}));
const reference={id:'open',price:24,label:'Exact supplied session open',color:referenceColor,showAxisLabel:true,showPlotLabel:false,axisLabel:'Open'};
type Rectangle={x:number;y:number;width:number;height:number;color:unknown};
function recorder(){const fills:Rectangle[]=[],outlines:Rectangle[]=[],texts:Array<{text:string;x:number;y:number;font:string}>=[],stack:Array<{font:string;fillStyle:unknown;strokeStyle:unknown;lineWidth:number}>=[];
 const target={font:'11px sans-serif',fillStyle:'' as unknown,strokeStyle:'' as unknown,lineWidth:1,
  measureText(text:string){const size=Number.parseFloat(target.font)||11;return{width:String(text).length*size*.55,actualBoundingBoxAscent:size*.75,actualBoundingBoxDescent:size*.25};},
  save(){stack.push({font:target.font,fillStyle:target.fillStyle,strokeStyle:target.strokeStyle,lineWidth:target.lineWidth});},restore(){const saved=stack.pop();if(saved)Object.assign(target,saved);},
  fillRect(x:number,y:number,width:number,height:number){fills.push({x,y,width,height,color:target.fillStyle});},strokeRect(x:number,y:number,width:number,height:number){outlines.push({x,y,width,height,color:target.strokeStyle});},
  fillText(text:string,x:number,y:number){texts.push({text,x,y,font:target.font});}};
 return{context:new Proxy(target,{get:(object,key)=>key in object?object[key as keyof typeof object]:vi.fn()}) as unknown as CanvasRenderingContext2D,fills,outlines,texts,clear(){fills.length=outlines.length=texts.length=0;}};
}
const engines:MarketChartEngine[]=[];let records:ReturnType<typeof recorder>[]=[];
const frame=()=>new Promise(resolve=>setTimeout(resolve,35));
beforeEach(()=>{vi.spyOn(HTMLElement.prototype,'clientWidth','get').mockReturnValue(500);vi.spyOn(HTMLElement.prototype,'getBoundingClientRect').mockReturnValue({x:0,y:0,left:0,top:0,right:500,bottom:350,width:500,height:350,toJSON(){return {};}});vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockImplementation(()=>{const value=recorder();records.push(value);return value.context;});vi.stubGlobal('devicePixelRatio',1);});
afterEach(()=>{engines.splice(0).forEach(engine=>engine.destroy());records=[];vi.restoreAllMocks();vi.unstubAllGlobals();});
async function create(density?:'compact'|'comfortable',extra:Partial<MarketChartEngineOptions>={}){const host=document.createElement('div'),at=records.length,engine=createMarketChartEngine(host,{data:bars,theme,chartType:'line',scaleMode:'normal',showVolume:false,height:350,markers:[],panes:[{id:'price',order:0,size:1,minimumSize:56,studyIds:[]}],priceReferences:[reference],presentation:{badges:{density,style:'outline'},paneHeaderHeights:{price:0},crosshair:{labels:false}},...extra});engines.push(engine);await frame();return{host,engine,record:records[at]};}
const boxFor=(record:ReturnType<typeof recorder>,color:string)=>record.outlines.find(box=>box.color===color)!;
function disjoint(boxes:Rectangle[]){for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++)expect(Math.min(boxes[i].y+boxes[i].height,boxes[j].y+boxes[j].height)-Math.max(boxes[i].y,boxes[j].y)).toBeLessThanOrEqual(.001);}

describe('measured compact axis badge geometry',()=>{
 it('uses real ink bounds, safe fallback metrics and growing fonts without shrinking text',()=>{
  const lines=[{text:'Open',fontSize:11},{text:'24',fontSize:11}];expect(compactBadgeMetrics(lines,()=>({actualBoundingBoxAscent:8,actualBoundingBoxDescent:3})).height).toBe(28);
  expect(compactBadgeMetrics(lines,()=>undefined).height).toBe(28);expect(compactBadgeMetrics(lines,()=>({actualBoundingBoxAscent:NaN,actualBoundingBoxDescent:Infinity})).height).toBe(28);
  const big=compactBadgeMetrics(lines.map(line=>({...line,fontSize:24})),()=>({actualBoundingBoxAscent:21,actualBoundingBoxDescent:6}));expect(big.height).toBe(60);expect(big.baselines[0]).toBeGreaterThan(21);expect(big.baselines[1]+6).toBeLessThan(big.height);
 });
 it('validates the additive public enum and rejects malformed runtime values',()=>{for(const density of [undefined,'compact','comfortable'] as const)expect(()=>validateMarketPresentation({badges:{density}})).not.toThrow();for(const density of ['dense',false,2,{}])expect(()=>validateMarketPresentation({badges:{density}} as unknown as MarketChartPresentation)).toThrow('density');});
 it('places mixed-height rectangles deterministically inside bounds, retaining priority and inputs',()=>{
  const input:AxisBadge[]=[{id:'price',y:55,text:'24.25',color:'green',priority:100,height:18},{id:'open',y:55,text:'24',caption:'Open',color:'gray',priority:5,height:28},...Array.from({length:5},(_,i)=>({id:'study-'+i,y:55,text:String(i),color:'orange',priority:10,height:18}))];
  const frozen=JSON.stringify(input),obstacles=[{y:18,height:18}],placed=layoutAxisBadges(input,0,120,19,obstacles);expect(placed.map(b=>b.id)).toContain('price');expect(layoutAxisBadges([...input].reverse(),0,120,19,obstacles)).toEqual(placed);expect(JSON.stringify(input)).toBe(frozen);
  placed.forEach(b=>{expect(b.y-b.height!/2).toBeGreaterThanOrEqual(.5);expect(b.y+b.height!/2).toBeLessThanOrEqual(119.5);expect(Math.abs(b.y-18)).toBeGreaterThanOrEqual((b.height!+18)/2+1-.001);});disjoint(placed.map(b=>({x:0,y:b.y-b.height!/2,width:72,height:b.height!,color:b.color})));
  expect(layoutAxisBadges(input,0,17)).toEqual([]);
 });
 it('preserves omitted/comfortable legacy pixels while compact keeps price18px and Open28px',async()=>{
  const omitted=await create(),comfortable=await create('comfortable'),compact=await create('compact');
  expect(comfortable.record.outlines).toEqual(omitted.record.outlines);expect(comfortable.record.texts).toEqual(omitted.record.texts);
  expect(boxFor(omitted.record,referenceColor).height).toBe(31);expect(boxFor(omitted.record,theme.positive).height).toBe(31);expect(boxFor(compact.record,theme.positive).height).toBe(18);expect(boxFor(compact.record,referenceColor).height).toBe(28);
  expect(compact.engine.getSnapshot().scales).toEqual(omitted.engine.getSnapshot().scales);expect(compact.engine.getSnapshot().viewport).toEqual(omitted.engine.getSnapshot().viewport);
  for(const text of compact.record.texts.filter(t=>t.text==='Open'||t.text==='24')){const b=boxFor(compact.record,referenceColor),size=Number.parseFloat(text.font);expect(text.y-size*.75).toBeGreaterThanOrEqual(b.y+1);expect(text.y+size*.25).toBeLessThanOrEqual(b.y+b.height-1);}
 });
 it.each([0,0.0000123456789,1234567890123,-1234567890123])('retains exact supplied reference evidence %s and noninteractive hit bounds',async price=>{
  const span=Math.max(1,Math.abs(price)*.2),data=bars.map(bar=>({...bar,open:price,close:price,low:price-span,high:price+span})),refs=Object.freeze([Object.freeze({...reference,price})]);
  const{host,record,engine}=await create('compact',{data,priceReferences:refs});const box=boxFor(record,referenceColor),canvas=host.querySelector('canvas')!;expect(box).toBeDefined();expect(canvas).toHaveAttribute('aria-description',expect.stringContaining(': '+price));
  canvas.dispatchEvent(new MouseEvent('pointermove',{clientX:box.x+6,clientY:box.y+1,bubbles:true}));expect(canvas.title).toContain(': '+price);canvas.dispatchEvent(new MouseEvent('pointermove',{clientX:box.x+6,clientY:box.y-1,bubbles:true}));expect(canvas.title).toBe('');expect(host.querySelectorAll('[tabindex],button')).toHaveLength(1);
  const before=engine.getSnapshot().scales;engine.setPriceReferences!([{...reference,price:NaN}]);await frame();expect(canvas).not.toHaveAttribute('aria-description');expect(engine.getSnapshot().scales).toEqual(before);expect(refs[0].price).toBe(price);
 });
 it.each([390,768,820,1024,1180].flatMap(width=>[1,2].map(dpr=>({width,dpr}))))('keeps CSS dimensions, stacked study boxes and edge bounds at $width/DPR$dpr',async({width,dpr})=>{
  vi.stubGlobal('devicePixelRatio',dpr);const{host,engine,record}=await create('compact');engine.setIndicatorSeries([23.9,24,24.1,24.2].map((value,i)=>({id:'study-'+i,paneId:'price',placement:'overlay',style:'line',color:studyColor,points:bars.map(bar=>({time:bar.time,value}))})));engine.resize(width,180);record.clear();await frame();
  const boxes=record.outlines.filter(box=>[referenceColor,studyColor,theme.positive].includes(String(box.color))),pane=engine.getSnapshot().panes[0];expect(boxes.length).toBeGreaterThan(2);expect(boxes.some(box=>box.color===studyColor&&box.height===18)).toBe(true);disjoint(boxes);for(const box of boxes){expect(box.y).toBeGreaterThanOrEqual(pane.top);expect(box.y+box.height).toBeLessThanOrEqual(pane.top+pane.height);}
  expect(host.querySelector('canvas')!.width).toBe(width*dpr);
 });
 it('uses the same edge-clamped crosshair obstacle and painted bounds, with unchanged inspection',async()=>{
  const presentation:MarketChartPresentation={badges:{density:'compact',style:'outline'},paneHeaderHeights:{price:28},crosshair:{labels:true,labelBackground:'#663399'}};
  const{engine,record}=await create('compact',{presentation});engine.setCrosshairPosition!(bars.at(-1)!.time,30);record.clear();await frame();const pane=engine.getSnapshot().panes[0],cross=record.fills.find(box=>box.color==='#663399'&&box.width===71)!;expect(cross).toBeDefined();expect(cross.height).toBe(18);expect(cross.y).toBeGreaterThanOrEqual(pane.top+28);expect(cross.y+cross.height).toBeLessThanOrEqual(pane.top+pane.height);disjoint([cross,...record.outlines.filter(box=>box.width===70)]);
  const before=engine.getSnapshot();engine.setPresentation!({...presentation,badges:{...presentation.badges,density:'comfortable'}});await frame();expect(engine.getSnapshot().crosshair?.bar).toEqual(before.crosshair?.bar);expect(engine.getSnapshot().scales).toEqual(before.scales);
 });
 it.each([1e9,-1e9])('reserves the actually painted edge-clamped inspection at %s in a short pane',async price=>{
  const{engine,record}=await create('compact',{height:120,presentation:{badges:{density:'compact',style:'outline'},paneHeaderHeights:{price:28},crosshair:{labelBackground:'#663399'}}});
  engine.setCrosshairPosition!(bars.at(-1)!.time,price);record.clear();await frame();const pane=engine.getSnapshot().panes[0],cross=record.fills.find(box=>box.color==='#663399'&&box.width===71)!;expect(cross).toBeDefined();expect(cross.y).toBeGreaterThanOrEqual(pane.top+28+.5);expect(cross.y+cross.height).toBeLessThanOrEqual(pane.top+pane.height-.5);disjoint([cross,...record.outlines.filter(box=>box.width===70)]);
 });
 it('grows compact measured caption boxes at larger fonts instead of clipping or reducing text',async()=>{
  const{record}=await create('compact',{presentation:{badges:{density:'compact',style:'outline',fontSize:24},paneHeaderHeights:{price:0},crosshair:{labels:false}}});const open=boxFor(record,referenceColor);expect(open.height).toBeGreaterThan(48);expect(record.texts.find(text=>text.text==='Open')!.font).toContain('24px');
  for(const text of record.texts.filter(text=>text.text==='Open'||text.text==='24')){const size=Number.parseFloat(text.font);expect(text.y-size*.75).toBeGreaterThanOrEqual(open.y+1);expect(text.y+size*.25).toBeLessThanOrEqual(open.y+open.height-1);}
 });
 it('retains focusable endpoint-note geometry and collision cooperation in the compact canvas mode',async()=>{
  const{host,engine,record}=await create('compact',{presentation:{badges:{density:'compact',movingAverages:'all-visible',style:'outline'},paneHeaderHeights:{price:0},crosshair:{labels:false}}});
  engine.setIndicatorSeries([23.9,24,24.1].map((value,i)=>({id:'average-'+i,paneId:'price',placement:'overlay',style:'line',color:studyColor,axisLabel:{kind:'moving-average',label:'Supplied average '+i,status:'Supplied'},points:bars.map(bar=>({time:bar.time,value}))})));record.clear();await frame();const notes=Array.from(host.querySelectorAll<HTMLElement>('[data-endpoint-label]')),before=notes.map(note=>note.style.height),open=boxFor(record,referenceColor);expect(notes).toHaveLength(3);expect(open).toBeDefined();for(const note of notes){const center=Number(note.dataset.endpointCenterY),height=Number.parseFloat(note.style.height);expect(Math.abs(center-(open.y+open.height/2))).toBeGreaterThanOrEqual((height+open.height)/2+1-.001);}
  engine.setPresentation!({badges:{density:'comfortable',movingAverages:'all-visible',style:'outline'},paneHeaderHeights:{price:0},crosshair:{labels:false}});await frame();expect(Array.from(host.querySelectorAll<HTMLElement>('[data-endpoint-label]')).map(note=>note.style.height)).toEqual(before);
 });
});
