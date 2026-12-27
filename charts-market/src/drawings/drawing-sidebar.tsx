"use client";

import * as React from 'react';
import {cn,DropdownMenu,DropdownMenuContent,DropdownMenuGroup,DropdownMenuItem,DropdownMenuLabel,DropdownMenuSeparator,DropdownMenuTrigger} from 'aapaetsch-ui-kit';
import {ChevronRightIcon,CursorIcon,KeepDrawingIcon,RedoIcon,TrashIcon,UndoIcon} from 'aapaetsch-icons';
import {ChartPortalContainerContext,ChartThemeContext,technicalChartThemes,type TechnicalChartTheme} from '../components/technical-chart-view/scoped-theme';
import type {DrawingToolDefinition} from '../core';
import {myChartsDrawingTool,type MarketDrawingToolProfile,type MyChartsDrawingId} from './my-charts-catalog';
import {DrawingToolIcon} from './drawing-tool-icon';

export interface DrawingSidebarSection {
  /** Stable section identity and visible heading. */
  id:string;
  label:string;
  toolIds:readonly MyChartsDrawingId[];
}
export interface DrawingSidebarFamily {
  /** Stable family identity used by rememberedTools. First occurrence owns duplicates. */
  id:string;
  label:string;
  defaultToolId?:MyChartsDrawingId;
  sections:readonly DrawingSidebarSection[];
}
export type DrawingSidebarRememberedTools = Readonly<Record<string,MyChartsDrawingId|undefined>>;

/** Ordered presentation metadata; supplied tools remain the authority for availability and labels. */
export const myChartsDrawingSidebarFamilies:readonly DrawingSidebarFamily[] = [
  {id:'lines',label:'Trend tools',defaultToolId:'trend-line',sections:[
    {id:'lines',label:'Lines',toolIds:['trend-line','ray','info-line','extended-line','trend-angle','horizontal-line','horizontal-ray','vertical-line','cross-line']},
    {id:'channels',label:'Channels',toolIds:['parallel-channel','regression-trend','flat-top-bottom','disjoint-channel']},
  ]},
  {id:'shapes',label:'Geometric shapes',defaultToolId:'brush',sections:[
    {id:'brushes',label:'Brushes',toolIds:['brush','highlighter']},
    {id:'arrows',label:'Arrows',toolIds:['arrow-marker','arrow','arrow-mark-up','arrow-mark-down']},
    {id:'shapes',label:'Shapes',toolIds:['rectangle','rotated-rectangle','path','circle','ellipse','polyline','triangle','arc','curve','double-curve']},
  ]},
  {id:'annotations',label:'Annotation tools',defaultToolId:'text',sections:[
    {id:'text',label:'Text and notes',toolIds:['text','note','price-note','pin','table','callout','comment','price-label','signpost','flag-mark']},
    {id:'content',label:'Content',toolIds:['image','post','idea']},
  ]},
];

export interface DrawingSidebarProps extends Pick<React.HTMLAttributes<HTMLDivElement>,'id'|'className'|'style'|'aria-label'|'aria-describedby'|'tabIndex'> {
  /** Allowed catalog entries. Unknown IDs never become enabled controls. */
  tools:readonly DrawingToolDefinition[];
  /** Optional explicit profile; currently only my-charts-v1 is supported. */
  drawingToolProfile?:MarketDrawingToolProfile;
  /** Optional ordered subset/regrouping of supported tools. */
  families?:readonly DrawingSidebarFamily[];
  activeToolId?:string;
  /** undefined selects the existing cursor. Tool/menu changes never write a document. */
  onActiveToolChange:(toolId:string|undefined)=>void;
  /** Omit for component-local memory. Removed tools are discarded, without selecting a replacement. */
  rememberedTools?:DrawingSidebarRememberedTools;
  onRememberedToolsChange?:(tools:DrawingSidebarRememberedTools)=>void;
  /** Disable every action for an inactive or read-only chart. No callbacks fire. */
  disabled?:boolean;
  keepDrawingMode?:boolean;
  onKeepDrawingModeChange?:(enabled:boolean)=>void;
  canUndo?:boolean;
  canRedo?:boolean;
  onUndo?:()=>void;
  onRedo?:()=>void;
  /** Delete only when the host has a current eligible selection. */
  canDelete?:boolean;
  onDelete?:()=>void;
  onRemoveAll?:()=>void;
  /** Route a subsequent Escape from rail focus to the existing chart cancel command. */
  onCancel?:()=>void;
  /** Omit to inherit chart context / host CSS variables. Applied to rail AND flyout. */
  theme?:TechnicalChartTheme;
  /** Explicit fullscreen/shadow-root destination; chart context and fullscreen root are automatic fallbacks. */
  portalContainer?:HTMLElement;
  menuClassName?:string;
  menuStyle?:React.CSSProperties;
}

const controlClass = 'flex h-9 w-9 shrink-0 touch-manipulation items-center justify-center rounded-sm text-muted-foreground outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:pointer-events-none disabled:opacity-40 data-[active=true]:bg-accent data-[active=true]:text-[hsl(var(--ring))] [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11 max-sm:h-11 max-sm:w-11';

/** A quiet split-button drawing rail. No document, calculation, storage or global shortcut ownership. */
export function DrawingSidebar({tools,drawingToolProfile='my-charts-v1',families=myChartsDrawingSidebarFamilies,activeToolId,onActiveToolChange,rememberedTools,onRememberedToolsChange,disabled=false,keepDrawingMode=false,onKeepDrawingModeChange,canUndo=false,canRedo=false,onUndo,onRedo,canDelete=false,onDelete,onRemoveAll,onCancel,theme,portalContainer,menuClassName,menuStyle,id,className,style,tabIndex,'aria-label':ariaLabel='Drawing tools','aria-describedby':ariaDescribedBy}:DrawingSidebarProps) {
  const rootRef=React.useRef<HTMLDivElement>(null);
  const chartTheme=React.useContext(ChartThemeContext);
  const chartPortal=React.useContext(ChartPortalContainerContext);
  const [localMemory,setLocalMemory]=React.useState<DrawingSidebarRememberedTools>({});
  const [openFamily,setOpenFamily]=React.useState<string>();
  const memory=rememberedTools??localMemory;
  const palette={...(theme?technicalChartThemes[theme]:chartTheme.style),...style};
  const resolvedTheme=theme??chartTheme.theme;
  const seen=new Set<string>();
  const seenFamilies=new Set<string>();
  const available=families.filter(family=>{
    if(seenFamilies.has(family.id))return false;
    seenFamilies.add(family.id);return true;
  }).map(family=>({...family,sections:family.sections.map(section=>({...section,tools:section.toolIds.flatMap(toolId=>{
    const tool=drawingToolProfile==='my-charts-v1'&&myChartsDrawingTool(toolId)&&tools.find(entry=>entry.id===toolId);
    if(!tool||seen.has(toolId))return [];
    seen.add(toolId);return [tool as DrawingToolDefinition&{id:MyChartsDrawingId}];
  })})).filter(section=>section.tools.length)})).filter(family=>family.sections.length);
  const nextMemory:Record<string,MyChartsDrawingId>={};
  for(const family of available){
    const entries=family.sections.flatMap(section=>section.tools);
    const active=entries.find(tool=>tool.id===activeToolId);
    nextMemory[family.id]=active?.id??entries.find(tool=>tool.id===memory[family.id])?.id??entries.find(tool=>tool.id===family.defaultToolId)?.id??entries[0].id;
    // If a remembered entry was removed, use the first available entry, not the original default.
    if(!active&&memory[family.id]&&!entries.some(tool=>tool.id===memory[family.id]))nextMemory[family.id]=entries[0].id;
  }
  const memoryKey=JSON.stringify(nextMemory);
  const currentMemoryKey=JSON.stringify(memory);
  React.useEffect(()=>{
    if(memoryKey===currentMemoryKey)return;
    const next=JSON.parse(memoryKey) as DrawingSidebarRememberedTools;
    if(rememberedTools===undefined)setLocalMemory(next);
    onRememberedToolsChange?.(next);
  },[memoryKey,currentMemoryKey,rememberedTools,onRememberedToolsChange]);
  React.useEffect(()=>{
    if(disabled||(openFamily!=='removal'&&!available.some(family=>family.id===openFamily)))setOpenFamily(undefined);
  },[disabled,memoryKey,openFamily]); // family membership is encoded by memoryKey
  const choose=(familyId:string,toolId:MyChartsDrawingId)=>{
    if(disabled)return;
    const next={...nextMemory,[familyId]:toolId};
    if(rememberedTools===undefined)setLocalMemory(next);
    // The active-tool echo reconciles memory in the effect; avoid duplicate notifications.
    if(JSON.stringify(next)!==memoryKey)onRememberedToolsChange?.(next);
    onActiveToolChange(toolId);
  };
  const destination=portalContainer??chartPortal??(typeof document!=='undefined'&&document.fullscreenElement?.contains(rootRef.current)?document.fullscreenElement:undefined);
  const themedClass=resolvedTheme&&resolvedTheme!=='light'?'dark':undefined;
  const action=(label:string,Icon:React.ComponentType<{className?:string}>,callback:()=>void,unavailable=false,pressed?:boolean)=><button type="button" aria-label={label} title={label} disabled={disabled||unavailable} aria-pressed={pressed} data-active={pressed||undefined} className={controlClass} onClick={callback}><Icon className="size-6"/></button>;
  return <div ref={rootRef} id={id} role="toolbar" aria-label={ariaLabel} aria-describedby={ariaDescribedBy} aria-orientation="vertical" aria-disabled={disabled||undefined} tabIndex={tabIndex} data-drawing-sidebar="" onKeyDown={event=>{if(event.key==='Escape'&&!event.defaultPrevented&&!disabled&&!openFamily&&onCancel){event.preventDefault();event.stopPropagation();onCancel();}}} className={cn('flex max-h-[calc(100dvh-1rem)] w-[3.375rem] shrink-0 flex-col items-start gap-0.5 overflow-x-hidden overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden border-r border-border bg-background pl-0.5 pr-px py-1 text-foreground max-sm:w-[4.75rem] [@media(pointer:coarse)]:w-[4.75rem]',themedClass,className)} style={palette}>
    {action('Pointer',CursorIcon,()=>onActiveToolChange(undefined),false,activeToolId===undefined)}
    {available.map(family=>{
      const entries=family.sections.flatMap(section=>section.tools);
      const remembered=entries.find(tool=>tool.id===nextMemory[family.id])!;
      const isOpen=!disabled&&openFamily===family.id;
      return <div key={family.id} className="flex shrink-0 items-center" data-drawing-family={family.id}>
        <button type="button" aria-label={`Activate ${remembered.label}`} title={remembered.label} disabled={disabled} aria-pressed={activeToolId===remembered.id} data-active={activeToolId===remembered.id||undefined} className={controlClass} onClick={()=>choose(family.id,remembered.id)}><DrawingToolIcon toolId={remembered.id}/></button>
        <DropdownMenu modal={false} open={isOpen} onOpenChange={open=>setOpenFamily(open?family.id:undefined)}>
          <DropdownMenuTrigger asChild><button type="button" disabled={disabled} aria-label={`Open ${family.label} menu`} title={family.label} className="flex h-9 w-3.5 shrink-0 touch-manipulation items-center justify-center rounded-sm text-muted-foreground outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:opacity-40 data-[state=open]:bg-muted data-[state=open]:text-foreground max-sm:h-11 max-sm:w-7 [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-7"><ChevronRightIcon className="size-3"/></button></DropdownMenuTrigger>
          <DropdownMenuContent portalContainer={destination} aria-labelledby={undefined} aria-label={family.label} side="right" align="start" sideOffset={4} collisionPadding={8} sticky="always" onEscapeKeyDown={event=>event.stopPropagation()} className={cn('w-[16.25rem] min-w-0 max-w-[calc(100vw-1rem)] max-h-[var(--radix-dropdown-menu-content-available-height)] overflow-y-auto overscroll-contain rounded-md text-foreground motion-reduce:animate-none data-[state=open]:motion-reduce:animate-none data-[state=closed]:motion-reduce:animate-none',themedClass,menuClassName)} style={{...palette,...menuStyle}}>
            {family.sections.map((section,index)=><React.Fragment key={section.id}>{index?<DropdownMenuSeparator/>:null}<DropdownMenuGroup><DropdownMenuLabel className="px-3 text-[0.625rem] font-medium">{section.label}</DropdownMenuLabel>{section.tools.map(tool=><DropdownMenuItem key={tool.id} textValue={tool.label} role="menuitemradio" aria-checked={tool.id===activeToolId} data-tool-id={tool.id} onSelect={()=>choose(family.id,tool.id)} className="min-h-10 gap-3 px-3 py-2 text-[0.8125rem] max-sm:min-h-11 [@media(pointer:coarse)]:min-h-11 [&_svg]:size-6 data-[active=true]:text-[hsl(var(--ring))] motion-reduce:transition-none" data-active={tool.id===activeToolId||undefined} icon={<DrawingToolIcon toolId={tool.id}/>}>{tool.label}</DropdownMenuItem>)}</DropdownMenuGroup></React.Fragment>)}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>;
    })}
    {(onKeepDrawingModeChange||onUndo||onRedo||onDelete||onRemoveAll)?<div role="separator" aria-orientation="horizontal" className="my-1 h-px w-full shrink-0 bg-border"/>:null}
    {onKeepDrawingModeChange? action('Keep drawing',KeepDrawingIcon,()=>onKeepDrawingModeChange(!keepDrawingMode),false,keepDrawingMode):null}
    {onUndo? action('Undo',UndoIcon,onUndo,!canUndo):null}
    {onRedo? action('Redo',RedoIcon,onRedo,!canRedo):null}
    {onDelete? action('Delete selected',TrashIcon,onDelete,!canDelete):null}
    {onRemoveAll?<DropdownMenu modal={false} open={!disabled&&openFamily==='removal'} onOpenChange={open=>setOpenFamily(open?'removal':undefined)}><DropdownMenuTrigger asChild><button type="button" aria-label="Drawing removal actions" title="Drawing removal actions" disabled={disabled} className={controlClass}><TrashIcon className="size-6"/><ChevronRightIcon className="size-3"/></button></DropdownMenuTrigger><DropdownMenuContent portalContainer={destination} side="right" align="start" collisionPadding={8} onEscapeKeyDown={event=>event.stopPropagation()} className={cn('max-w-[calc(100vw-1rem)] motion-reduce:animate-none',themedClass,menuClassName)} style={{...palette,...menuStyle}}><DropdownMenuItem onSelect={()=>{if(!disabled)onRemoveAll();}}>Remove all drawings</DropdownMenuItem></DropdownMenuContent></DropdownMenu>:null}
  </div>;
}
