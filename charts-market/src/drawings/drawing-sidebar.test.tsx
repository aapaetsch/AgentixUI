import * as React from 'react';
import {fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {describe,expect,it,vi} from 'vitest';
import {DrawingSidebar,myChartsDrawingSidebarFamilies,type DrawingSidebarProps} from './drawing-sidebar';
import {myChartsDrawingCatalog} from './my-charts-catalog';
import {myChartsDrawingIconPaths} from './drawing-tool-icon';

const all=[...myChartsDrawingCatalog];
function Fixture(props:Partial<DrawingSidebarProps>={}){
  const [active,setActive]=React.useState<string|undefined>(props.activeToolId);
  return <DrawingSidebar {...props} tools={props.tools??all} activeToolId={active} onActiveToolChange={id=>{setActive(id);props.onActiveToolChange?.(id);}}/>;
}
const open=async(name:string)=>{await userEvent.click(screen.getByRole('button',{name:`Open ${name} menu`}));return screen.findByRole('menu',{name});};

describe('DrawingSidebar',()=>{
  it('exposes exactly 42 unique icons and catalog IDs in the requested sections',async()=>{
    expect(Object.keys(myChartsDrawingIconPaths).sort()).toEqual(all.map(t=>t.id).sort());
    expect(new Set(Object.values(myChartsDrawingIconPaths)).size).toBe(42);
    expect(myChartsDrawingSidebarFamilies.flatMap(f=>f.sections.flatMap(s=>s.toolIds))).toEqual(all.map(t=>t.id));
    render(<Fixture/>);
    for(const family of myChartsDrawingSidebarFamilies){
      const menu=await open(family.label);
      expect(within(menu).getAllByRole('menuitemradio').map(item=>item.getAttribute('data-tool-id'))).toEqual(family.sections.flatMap(s=>s.toolIds));
      await userEvent.keyboard('{Escape}');
    }
    expect(screen.queryByRole('button',{name:'Choose drawing tool'})).not.toBeInTheDocument();
  });
  it('splits activation/menu actions, remembers across families, restores focus and activates once',async()=>{
    const change=vi.fn();render(<Fixture onActiveToolChange={change}/>);
    await userEvent.click(screen.getByRole('button',{name:'Activate Trendline'}));
    expect(change).toHaveBeenLastCalledWith('trend-line');expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    await open('Geometric shapes');expect(change).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole('menuitemradio',{name:'Rectangle'}));
    expect(change).toHaveBeenCalledTimes(2);expect(change).toHaveBeenLastCalledWith('rectangle');
    await waitFor(()=>expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    expect(screen.getByRole('button',{name:'Open Geometric shapes menu'})).toHaveFocus();
    await userEvent.click(screen.getByRole('button',{name:'Activate Text'}));
    await userEvent.click(screen.getByRole('button',{name:'Activate Rectangle'}));
    expect(change).toHaveBeenLastCalledWith('rectangle');
    expect(screen.getByRole('button',{name:'Activate Rectangle'})).toHaveAttribute('aria-pressed','true');
    await userEvent.click(screen.getByRole('button',{name:'Pointer'}));expect(change).toHaveBeenLastCalledWith(undefined);
  });
  it('responds to renderer active echoes, prunes removed memory and never enables unknown IDs',async()=>{
    const change=vi.fn();const memory=vi.fn();
    const {rerender}=render(<DrawingSidebar tools={all} activeToolId="double-curve" onActiveToolChange={change} onRememberedToolsChange={memory}/>);
    expect(screen.getByRole('button',{name:'Activate Double curve'})).toHaveAttribute('aria-pressed','true');
    rerender(<DrawingSidebar tools={all.filter(t=>t.id!=='double-curve')} activeToolId="unsupported" onActiveToolChange={change}/>);
    expect(screen.getByRole('button',{name:'Activate Brush'})).toHaveAttribute('aria-pressed','false');
    rerender(<DrawingSidebar tools={all} activeToolId="unsupported" onActiveToolChange={change}/>);
    expect(screen.getByRole('button',{name:'Activate Brush'})).toBeInTheDocument();expect(change).not.toHaveBeenCalled();
    const restricted=all.filter(t=>['ray','rectangle','idea'].includes(t.id)).map(t=>({...t,label:'Host '+t.label}));
    rerender(<DrawingSidebar tools={restricted} onActiveToolChange={change}/>);
    const menu=await open('Trend tools');expect(within(menu).getAllByRole('menuitemradio')).toHaveLength(1);
    expect(within(menu).getByText('Host Ray')).toBeInTheDocument();expect(within(menu).queryByText('Channels')).not.toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    rerender(<DrawingSidebar tools={[]} onActiveToolChange={change}/>);
    expect(screen.queryByRole('button',{name:/Open .* menu/})).not.toBeInTheDocument();
  });
  it('supports ordered metadata and controlled memory without document callbacks',async()=>{
    const change=vi.fn(),memory=vi.fn();
    render(<DrawingSidebar tools={all} onActiveToolChange={change} rememberedTools={{lines:'ray'}} onRememberedToolsChange={memory} families={[myChartsDrawingSidebarFamilies[0]]}/>);
    expect(screen.getByRole('button',{name:'Activate Ray'})).toBeInTheDocument();
    await open('Trend tools');await userEvent.click(screen.getByRole('menuitemradio',{name:'Horizontal line'}));
    expect(memory).toHaveBeenLastCalledWith({lines:'horizontal-line'});expect(change).toHaveBeenCalledExactlyOnceWith('horizontal-line');
  });
  it('uses shared keyboard navigation, typeahead, Home/End and Escape without leaking cancellation',async()=>{
    const bubble=vi.fn(),change=vi.fn();render(<div onKeyDown={bubble}><Fixture onActiveToolChange={change}/></div>);
    screen.getByRole('button',{name:'Open Trend tools menu'}).focus();await userEvent.keyboard('{ArrowDown}');
    await screen.findByRole('menu');await userEvent.keyboard('{End}');
    expect(screen.getByRole('menuitemradio',{name:'Disjoint channel'})).toHaveFocus();
    await userEvent.keyboard('{Home}');expect(screen.getByRole('menuitemradio',{name:'Trendline'})).toHaveFocus();
    await userEvent.keyboard('reg');expect(screen.getByRole('menuitemradio',{name:'Regression trend'})).toHaveFocus();
    bubble.mockClear();await userEvent.keyboard('{Escape}');expect(change).not.toHaveBeenCalled();
    expect(bubble).not.toHaveBeenCalled();
    expect(screen.getByRole('button',{name:'Open Trend tools menu'})).toHaveFocus();
    await userEvent.keyboard('{Escape}');expect(bubble).toHaveBeenCalledOnce();
  });
  it('closes on outside pointer, and disables all actions for read-only/inactive charts',async()=>{
    const change=vi.fn(),undo=vi.fn(),redo=vi.fn(),remove=vi.fn(),keep=vi.fn();
    const {rerender}=render(<><Fixture onActiveToolChange={change}/><button>Outside</button></>);
    await open('Trend tools');await userEvent.click(screen.getByRole('button',{name:'Outside'}));expect(screen.queryByRole('menu')).not.toBeInTheDocument();expect(change).not.toHaveBeenCalled();
    rerender(<Fixture disabled onActiveToolChange={change} onUndo={undo} onRedo={redo} onDelete={remove} onKeepDrawingModeChange={keep} canUndo canRedo canDelete/>);
    for(const button of screen.getAllByRole('button')){expect(button).toBeDisabled();await userEvent.click(button);}
    for(const fn of [change,undo,redo,remove,keep])expect(fn).not.toHaveBeenCalled();
  });
  it('only renders wired actions and forwards availability and keep drawing state',async()=>{
    const undo=vi.fn(),redo=vi.fn(),remove=vi.fn(),keep=vi.fn();
    render(<Fixture onUndo={undo} onRedo={redo} canUndo onDelete={remove} canDelete onKeepDrawingModeChange={keep} keepDrawingMode/>);
    await userEvent.click(screen.getByRole('button',{name:'Undo'}));expect(undo).toHaveBeenCalledOnce();
    expect(screen.getByRole('button',{name:'Redo'})).toBeDisabled();
    await userEvent.click(screen.getByRole('button',{name:'Delete selected'}));expect(remove).toHaveBeenCalledOnce();
    await userEvent.click(screen.getByRole('button',{name:'Keep drawing'}));expect(keep).toHaveBeenCalledExactlyOnceWith(false);
    expect(screen.queryByRole('button',{name:'Drawing removal actions'})).not.toBeInTheDocument();
  });
  it('portals beside the rail with the same scoped theme and custom variables',async()=>{
    const container=document.createElement('div');document.body.append(container);
    const {unmount}=render(<DrawingSidebar tools={all} onActiveToolChange={()=>{}} portalContainer={container} theme="dark" style={{'--ring':'180 50% 50%'} as React.CSSProperties}/>);
    const menu=await open('Trend tools');expect(container.contains(menu)).toBe(true);expect(menu).toHaveClass('dark');
    expect(menu.style.getPropertyValue('--ring')).toBe('180 50% 50%');
    fireEvent.keyDown(menu,{key:'Escape'});unmount();container.remove();
  });
  it('routes only the second Escape from restored rail focus through the host cancel command',async()=>{
    const cancel=vi.fn();const {rerender}=render(<Fixture onCancel={cancel}/>);
    await open('Trend tools');await userEvent.keyboard('{Escape}');
    expect(cancel).not.toHaveBeenCalled();expect(screen.getByRole('button',{name:'Open Trend tools menu'})).toHaveFocus();
    await userEvent.keyboard('{Escape}');expect(cancel).toHaveBeenCalledOnce();
    rerender(<Fixture disabled onCancel={cancel}/>);
    fireEvent.keyDown(screen.getByRole('toolbar'),{key:'Escape'});expect(cancel).toHaveBeenCalledOnce();
  });
});
