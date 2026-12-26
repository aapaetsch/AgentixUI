import * as React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TechnicalChartView, type TechnicalChartAppearance } from '.';
import type { MarketChartEngine, MarketChartEngineFactory, MarketTimeAxis } from '../../core';
import { createMarketChartEngine } from '../../engine';
import { inlineBars, inlineState } from './inline-readout-fixture';

const emptySlot = (Number(inlineBars[4].time) + Number(inlineBars[5].time)) / 2;
const timeAxis: MarketTimeAxis = {
  mode: 'calendar',
  times: [...inlineBars.map(bar => bar.time), emptySlot].sort((a, b) => Number(a) - Number(b)),
};
const state = inlineState('none');
const rect = vi.fn();
const moveTo = vi.fn();
let width: number;
let ohlcHeight: number;
let boundsObserver: ResizeObserverCallback | undefined;

beforeEach(() => {
  width = 390;
  ohlcHeight = 14;
  boundsObserver = undefined;
  rect.mockClear();
  moveTo.mockClear();
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => width);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const height = this.hasAttribute('data-chart-pane-header') ? 16 : this.getAttribute('aria-label') === 'OHLC readout' ? ohlcHeight : 0;
    return new DOMRect(0, 0, width, height);
  });
  vi.stubGlobal('ResizeObserver', class {
    constructor(private callback: ResizeObserverCallback) {}
    observe(element: Element) {
      if (element.getAttribute('aria-label') === 'OHLC readout') boundsObserver = this.callback;
    }
    disconnect() {}
  });
  const methods = new Map<PropertyKey, unknown>([['rect', rect], ['moveTo', moveTo], ['measureText', (text: string) => ({ width: text.length * 6 })]]);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(new Proxy({}, {
    get: (_target, key) => {
      if (!methods.has(key)) methods.set(key, vi.fn());
      return methods.get(key);
    },
    set: (_target, key, value) => { methods.set(key, value); return true; },
  }) as CanvasRenderingContext2D);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function setup(spacing?: TechnicalChartAppearance['readoutSpacing']) {
  let engine: MarketChartEngine;
  const engineFactory: MarketChartEngineFactory = (host, options) => {
    engine = createMarketChartEngine(host, options);
    return engine;
  };
  const tile = (readoutSpacing?: TechnicalChartAppearance['readoutSpacing']) => (
    <TechnicalChartView
      symbol="SYNTHETIC" interval="5m" data={inlineBars} timeAxis={timeAxis}
      state={state} onStateChange={() => {}} engineFactory={engineFactory}
      calculationMode="supplied" paneMenuTrigger="none"
      appearance={{ height: 240, studyReadout: 'volume-only', readoutSpacing }}
      features={{ header: false, commands: false, footer: false, dataTable: false, drawingRail: false }}
    />
  );
  const view = render(tile(spacing));
  return {
    engine: () => engine,
    changeSpacing: (value?: TechnicalChartAppearance['readoutSpacing']) => view.rerender(tile(value)),
    plotTop: () => engine.coordinateFor({ time: inlineBars[4].time, price: engine.getSnapshot().scales.price.maximum })?.y,
  };
}

describe('Board readout spacing', () => {
  it.each([390, 820])('keeps omitted and explicit default scale geometry at %spx', async size => {
    width = size;
    const chart = setup();
    await waitFor(() => expect(chart.plotTop()).toBe(48));
    const initialDomain = chart.engine().getSnapshot().scales.price;
    chart.changeSpacing('compact');
    await waitFor(() => expect(chart.plotTop()).toBe(35));
    expect(chart.engine().getSnapshot().scales.price).toEqual(initialDomain);
    chart.changeSpacing('default');
    await waitFor(() => expect(chart.plotTop()).toBe(48));
    expect(boundsObserver).toBeDefined();
  });

  it('shares the measured edge with clipping, vertical grid and exact/empty-slot inspection', async () => {
    const chart = setup('compact');
    await waitFor(() => expect(chart.plotTop()).toBe(35));
    const engine = chart.engine();
    expect(rect.mock.calls.some(([, y]) => y === 35)).toBe(true);
    expect(moveTo.mock.calls.some(([, y]) => y === 35)).toBe(true);
    const canvas = screen.getByRole('img', { name: 'Interactive market price chart' });
    const exact = inlineBars[4];
    const x = engine.coordinateForTime!(exact.time)!;
    fireEvent(canvas, new MouseEvent('pointermove', { clientX: x, clientY: 34 }));
    expect(engine.getSnapshot().crosshair).toBeNull();
    fireEvent(canvas, new MouseEvent('pointermove', { clientX: x, clientY: 36 }));
    expect(engine.getSnapshot().crosshair?.bar).toEqual(exact);
    fireEvent(canvas, new MouseEvent('pointermove', { clientX: engine.coordinateForTime!(emptySlot)!, clientY: 36 }));
    expect(engine.getSnapshot().crosshair).toBeNull();
    expect(engine.getSnapshot().inspectionUnavailable).toBe(true);

    act(() => engine.setCrosshairPosition(inlineBars[0].time, inlineBars[0].close));
    expect(await screen.findByRole('listitem', { name: 'vol: 0' })).toBeVisible();
    act(() => engine.setCrosshairPosition(inlineBars[1].time, inlineBars[1].close));
    await waitFor(() => expect(chart.plotTop()).toBe(19));
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument();
    expect(screen.getByLabelText(`close: ${inlineBars[1].close}`)).toBeVisible();
    act(() => engine.clearCrosshairPosition());
    await waitFor(() => expect(chart.plotTop()).toBe(35));

    ohlcHeight = 52;
    act(() => boundsObserver?.([], {} as ResizeObserver));
    await waitFor(() => expect(chart.plotTop()).toBe(73));
    expect(screen.getByLabelText('OHLC readout').style.maxHeight).toBe('');
    expect(rect.mock.calls.some(([, y]) => y === 73)).toBe(true);
    expect(screen.getByRole('application', { name: 'Chart drawings' }).querySelector('clipPath rect')).toHaveAttribute('y', '73');
  });
});
