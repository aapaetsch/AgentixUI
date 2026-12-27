import {describe,it,expect} from "vitest";
import {acceptMarketDataSnapshot,marketDataCalculationIdentity,validateMarketPresentation,parseTechnicalChartViewState,serializeTechnicalChartViewState,createTechnicalChartViewState} from ".";
import {drawingDocumentsEqual} from "../drawings";
import {visibleSuppliedDrawingPoints,createSuppliedDrawingRenderers} from "../drawings/supplied-renderers";
const bar={time:1,open:10,high:12,low:9,close:11,incomplete:true};
describe("runtime refinement contracts",()=>{
  it("replaces an incomplete candle at the same timestamp on an advancing revision", () => {
    const priorBar = {...bar, time: 0, incomplete: false};
    const first = acceptMarketDataSnapshot(
      {identity: "daily", revision: -1, data: []}, "daily",
      [priorBar, bar], {identity: "daily", revision: 1},
    );
    const refreshedBar = {...bar, close: 11.5};
    const refreshed = acceptMarketDataSnapshot(
      first.snapshot, "daily", [priorBar, refreshedBar], {identity: "daily", revision: 2},
    );

    expect(refreshed.receipt.status).toBe("accepted");
    expect(refreshed.snapshot.data).toEqual([priorBar, refreshedBar]);
    expect(refreshed.snapshot.data.at(-1)?.incomplete).toBe(true);
    expect(first.snapshot.data).toEqual([priorBar, bar]);

    const late = acceptMarketDataSnapshot(
      refreshed.snapshot, "daily", [priorBar, bar], {identity: "daily", revision: 1},
    );
    expect(late.receipt.status).toBe("superseded");
    expect(late.snapshot).toBe(refreshed.snapshot);
  });
 it("accepts current-bar replacements and append snapshots without duplicate economic times or mutation",()=>{const first=acceptMarketDataSnapshot({identity:'a',revision:-1,data:[]},'a',[bar],{identity:'a',revision:1});expect(first.receipt.status).toBe('accepted');const completed={...bar,incomplete:false,close:12};const next=acceptMarketDataSnapshot(first.snapshot,'a',[completed],{identity:'a',revision:2});expect(next.snapshot.data).toEqual([completed]);expect(first.snapshot.data).toEqual([bar]);expect(acceptMarketDataSnapshot(next.snapshot,'a',[completed,{...completed,time:2}],{identity:'a',revision:3}).snapshot.data).toHaveLength(2);});
 it.each(['superseded','identity-mismatch','invalid'] as const)("rejects %s while retaining the exact accepted snapshot",status=>{const previous={identity:'a',revision:5,data:[bar]};const version=status==='superseded'?{identity:'a',revision:4}:status==='identity-mismatch'?{identity:'old',revision:99}:{identity:'a',revision:NaN};const result=acceptMarketDataSnapshot(previous,'a',[{...bar,close:10}],version);expect(result.receipt.status).toBe(status);expect(result.snapshot).toBe(previous);});
 it("rejects equal-revision replacement, duplicate timestamps and malformed bars",()=>{const previous={identity:'a',revision:5,data:[bar]};expect(acceptMarketDataSnapshot(previous,'a',[bar],{identity:'a',revision:5}).receipt.status).toBe('superseded');expect(acceptMarketDataSnapshot(previous,'a',previous.data,{identity:'a',revision:5}).receipt.status).toBe('unchanged');for(const data of [[bar,bar],[{...bar,close:100}]])expect(acceptMarketDataSnapshot(previous,'a',data,{identity:'a',revision:6}).receipt.status).toBe('invalid');});
 it("uses accepted dataset/revision in supplied identity and keeps version-1 round-trips unchanged",()=>{expect(marketDataCalculationIdentity('dataset',3)).not.toBe(marketDataCalculationIdentity('dataset',2));const state=createTechnicalChartViewState();state.extensions={host:'unchanged'};expect(parseTechnicalChartViewState(serializeTechnicalChartViewState(state))).toEqual(state);expect(JSON.parse(serializeTechnicalChartViewState(state))).not.toHaveProperty('appearance');});
 it.each([{candles:{bodyRatio:0}},{axis:{fontSize:NaN}},{grid:{opacity:2}},{crosshair:{lineWidth:0}}])("rejects invalid presentation geometry %#",value=>expect(()=>validateMarketPresentation(value)).toThrow('Invalid chart presentation'));
 it("preserves history document equality across host object-key order without touching anchors",()=>{const a={id:'x',type:'horizontal-line',version:1,visible:true,locked:false,parameters:{color:'red',lineWidth:2},points:[{time:{year:2026,month:10,day:16},price:10.123456789}]};const b={...a,parameters:{lineWidth:2,color:'red'},points:[{price:10.123456789,time:{day:16,month:10,year:2026}}]};expect(drawingDocumentsEqual([a],[b])).toBe(true);expect(a.points[0].price).toBe(10.123456789);});
 it("bounds 100k supplied drawing points and caches coordinate/hit-test primitives by context",()=>{const points=Array.from({length:100000},(_,i)=>({time:i+1,value:i%19===0?null:100}));expect(visibleSuppliedDrawingPoints(points,{from:99900,to:99999}).length).toBeLessThan(104);let calls=0;const renderer=createSuppliedDrawingRenderers(['session-vwap'],{v:{kind:'drawing',requestKey:'x',status:'available',provenanceLabel:'Synthetic',points}})[0];const context={drawing:{id:'v',type:'session-vwap',version:1,points:[],parameters:{},visible:true,locked:true},points:[],bounds:{width:1000,height:400},data:[],visibleRange:{from:99900,to:99999},resolveRange:()=>[],coordinateFor:()=>{calls++;return{x:1,y:1};}};const primitives=renderer.getPrimitives(context);expect(calls).toBeLessThan(104);expect(renderer.getPrimitives(context)).toBe(primitives);expect(calls).toBeLessThan(104);});
});
