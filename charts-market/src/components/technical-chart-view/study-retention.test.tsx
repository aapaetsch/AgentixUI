import * as React from 'react';
import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {TechnicalChartView} from '.';
import {createCalculationRequests, marketDataCalculationIdentity, serializeTechnicalChartViewState, type MarketChartEngine, type MarketChartEngineOptions, type SuppliedCalculationResults, type TechnicalChartViewChangeMetadata, type TechnicalChartViewState} from '../../core';
import {suppliedStudyDefinitions} from '../../indicators';
import {suppliedBars} from './supplied-fixtures';
import {retentionResults, retentionState} from './study-retention-fixtures';

afterEach(() => {cleanup(); vi.restoreAllMocks();});
function engine(): MarketChartEngine {
  return {setData: vi.fn(), appendOrUpdate: vi.fn(), setChartType: vi.fn(), setScaleMode: vi.fn(), setMarkers: vi.fn(), setExtendedSessions: vi.fn(), setVolumeVisible: vi.fn(), setIndicatorSeries: vi.fn(), setOverlays: vi.fn(), resize: vi.fn(), fitContent: vi.fn(), scrollToRealtime: vi.fn(), destroy: vi.fn(), setRenderLayers: vi.fn(), setPaneSizes: vi.fn(), setVisibleRange: vi.fn(), setCrosshairPosition: vi.fn(), clearCrosshairPosition: vi.fn(), coordinateForTime: vi.fn(() => 100), coordinateFor: vi.fn(() => ({x: 100, y: 100})), pointForCoordinate: vi.fn(() => ({time: suppliedBars[0].time, price: 100})), getSnapshot: vi.fn(() => ({visibleRange: null, panes: retentionState().panes.map((pane, index) => ({id: pane.id, top: index * 150, width: 800, height: 150})), scales: {}, crosshair: null}))};
}
function bindEngine(api: MarketChartEngine, options: MarketChartEngineOptions) {
  queueMicrotask(() => options.onSnapshotChange?.(api.getSnapshot!()));
  return api;
}
describe('controlled supplied study retention', () => {
  it('retains SMA 200, RSI, MACD, ADX and null-warmup BB through interval/range changes without study transactions', async () => {
    const state = retentionState(), original = serializeTechnicalChartViewState(state), api = engine(), onStateChange = vi.fn(), onCalculationRequest = vi.fn();
    const definitions = suppliedStudyDefinitions.map(definition => ({...definition, calculate: vi.fn(() => {throw Error('No formulas');})}));
    const props = {symbol: 'MOCK', data: suppliedBars, state, onStateChange, onCalculationRequest, calculationMode: 'supplied' as const, calculationIdentity: 'retention-v1', availableIndicators: definitions, engineFactory: (_host: HTMLElement, options: MarketChartEngineOptions) => bindEngine(api, options)};
    const view = render(<TechnicalChartView {...props} interval="1D" suppliedResults={retentionResults(state)} />);
    for (const interval of ['1D', '1h', '1W', '1D']) {
      for (const range of [{from: suppliedBars[10].time, to: suppliedBars[20].time}, state.viewport.visibleRange!]) {
        const controlled = {...state, viewport: {...state.viewport, visibleRange: range}};
        view.rerender(<TechnicalChartView {...props} state={controlled} interval={interval} loading suppliedResults={{}} />);
        await act(async () => {});
        expect(onStateChange.mock.calls.filter(([, meta]) => meta.type.startsWith('indicator-'))).toEqual([]);
        expect(screen.getByLabelText('Supplied calculation status')).toHaveTextContent('loading');
        const results = retentionResults(controlled, interval);
        view.rerender(<TechnicalChartView {...props} state={controlled} interval={interval} suppliedResults={results} />);
        await waitFor(() => expect(vi.mocked(api.setIndicatorSeries).mock.calls.at(-1)![0]).toHaveLength(11));
        const request = createCalculationRequests('retention-v1', 'MOCK', interval, controlled)[0];
        expect(request.settings.parameters).toEqual({period: 200});
        expect(onCalculationRequest.mock.calls.some(([item]) => item.requestKey === request.requestKey && item.interval === interval)).toBe(true);
        const lines = vi.mocked(api.setIndicatorSeries).mock.calls.at(-1)![0];
        expect(lines.find(item => item.id === 'bb:middle')!.points[0].value).toBeNull();
        expect(controlled.indicators).toBe(state.indicators); expect(controlled.panes).toBe(state.panes);
      }
    }
    expect(serializeTechnicalChartViewState(state)).toBe(original);
    definitions.forEach(definition => expect(definition.calculate).not.toHaveBeenCalled());
    fireEvent.click(screen.getByRole('button', {name: 'View chart data'}));
    expect(screen.getByRole('region', {name: 'Chart data tables'})).toHaveTextContent('plus_di');
  });
  it('keeps definitions and legends during loading/failure, missing identity, null observations and rejected late results', async () => {
    const state = retentionState(), api = engine(), onStateChange = vi.fn();
    const props = {symbol: 'MOCK', interval: '1h', data: suppliedBars, state, onStateChange, calculationMode: 'supplied' as const, calculationIdentity: 'hour-v2', engineFactory: () => api};
    const view = render(<TechnicalChartView {...props} suppliedResults={retentionResults(state)} />);
    expect(screen.getByLabelText('Supplied calculation status')).toHaveTextContent('Stale response rejected');
    await waitFor(() => expect(vi.mocked(api.setIndicatorSeries).mock.calls.at(-1)![0]).toEqual([]));
    for(const status of ['loading', 'unavailable', 'partial', 'available'] as const) {
      view.rerender(<TechnicalChartView {...props} suppliedResults={retentionResults(state, '1h', 'hour-v2', status)} error={status === 'unavailable' ? 'Host load failed' : undefined} />);
      await act(async () => {});
      expect(screen.getByLabelText('Supplied calculation status')).toHaveTextContent(status);
      expect(screen.getByLabelText('Supplied calculation status')).toHaveTextContent('SMA 200');
    }
    view.rerender(<TechnicalChartView {...props} calculationIdentity={undefined} suppliedResults={retentionResults(state)} />);
    expect(screen.getByLabelText('Supplied calculation status')).toHaveTextContent('calculationIdentity is required');
    view.rerender(<TechnicalChartView {...props} symbol="OTHER" suppliedResults={retentionResults(state, '1h', 'hour-v2')} />);
    expect(screen.getByLabelText('Supplied calculation status')).toHaveTextContent('Stale response rejected');
    expect(onStateChange.mock.calls.filter(([, meta]) => meta.type.startsWith('indicator-'))).toEqual([]);
    expect(state.indicators[0].parameters).toEqual({period: 200});
  });
  it('renders explicitly stale same-identity results but never admits them under a new interval or revision', async () => {
    const state = retentionState(), api = engine(), onStateChange = vi.fn();
    const props = {symbol: 'MOCK', interval: '1D', data: suppliedBars, state, onStateChange, calculationMode: 'supplied' as const, calculationIdentity: 'retention-v1', engineFactory: () => api};
    const results = retentionResults(state, '1D', 'retention-v1', 'partial', true);
    const view = render(<TechnicalChartView {...props} suppliedResults={results} />);
    expect(screen.getByLabelText('Supplied calculation status')).toHaveTextContent('Stale');
    await waitFor(() => expect(vi.mocked(api.setIndicatorSeries).mock.calls.at(-1)![0]).toHaveLength(11));
    view.rerender(<TechnicalChartView {...props} interval="1W" suppliedResults={results} />);
    await waitFor(() => expect(vi.mocked(api.setIndicatorSeries).mock.calls.at(-1)![0]).toEqual([]));
    view.rerender(<TechnicalChartView {...props} dataIdentity="dataset" dataRevision={{identity: 'dataset', revision: 2}} suppliedResults={results} />);
    await waitFor(() => expect(vi.mocked(api.setIndicatorSeries).mock.calls.at(-1)![0]).toEqual([]));
    const identity = marketDataCalculationIdentity('retention-v1', 2, 'dataset');
    view.rerender(<TechnicalChartView {...props} dataIdentity="dataset" dataRevision={{identity: 'dataset', revision: 2}} suppliedResults={retentionResults(state, '1D', identity)} />);
    await waitFor(() => expect(vi.mocked(api.setIndicatorSeries).mock.calls.at(-1)![0]).toHaveLength(11));
    view.rerender(<TechnicalChartView {...props} dataIdentity="dataset" dataRevision={{identity: 'dataset', revision: 1}} suppliedResults={results} />);
    expect(onStateChange.mock.calls.filter(([, meta]) => meta.type.startsWith('indicator-'))).toEqual([]);
  });
  it('marks real add/settings/hide/remove as user actions and never resurrects a controlled removal from late results', async () => {
    const api = engine(), edits = vi.fn(), initial = retentionState(), lateResults = retentionResults(initial);
    function Host({results}: {results: SuppliedCalculationResults}) {
      const [state, setState] = React.useState(initial);
      return <TechnicalChartView symbol="MOCK" interval="1D" data={suppliedBars} state={state} onStateChange={(next: TechnicalChartViewState, meta: TechnicalChartViewChangeMetadata) => {edits(next, meta); setState(next);}} calculationMode="supplied" calculationIdentity="retention-v1" suppliedResults={results} engineFactory={(_host, options) => bindEngine(api, options)} />;
    }
    const view = render(<Host results={lateResults} />);
    fireEvent.keyDown(await screen.findByRole('button', {name: 'MOCK pane actions'}), {key: 'Enter'});
    fireEvent.click(await screen.findByRole('menuitem', {name: /Edit SMA/}));
    expect(screen.getByText(/Periods count bars/)).toHaveTextContent('200 daily, hourly or weekly bars');
    fireEvent.change(screen.getByRole('spinbutton', {name: 'period'}), {target: {value: '199'}});
    expect(edits.mock.calls.at(-1)![1]).toMatchObject({type: 'indicator-settings', source: 'user', id: 'sma'});
    fireEvent.click(screen.getByRole('button', {name: 'Hide study'}));
    expect(edits.mock.calls.at(-1)![1]).toMatchObject({type: 'indicator-settings', source: 'user'});
    fireEvent.click(screen.getByRole('button', {name: 'Show study'}));
    fireEvent.click(screen.getByRole('button', {name: 'Remove study'}));
    expect(edits.mock.calls.at(-1)![1]).toMatchObject({type: 'indicator-remove', source: 'user', id: 'sma'});
    view.rerender(<Host results={lateResults} />);
    await act(async () => {await new Promise(resolve => setTimeout(resolve, 180));});
    expect(screen.queryByRole('button', {name: /Edit SMA/})).not.toBeInTheDocument();
    expect(edits.mock.calls.at(-1)![0].indicators.some((item: {id: string}) => item.id === 'sma')).toBe(false);
    fireEvent.click(screen.getByRole('button', {name: 'Add indicators'}));
    fireEvent.click(screen.getByRole('button', {name: /^SMA/}));
    expect(edits.mock.calls.at(-1)![1]).toMatchObject({type: 'indicator-add', source: 'user'});
    expect(edits.mock.calls.at(-1)![0].indicators.some((item: {id: string}) => item.id === 'sma')).toBe(false);
  });
  it('merges delayed engine viewport notifications into the current controlled document after a removal', async () => {
    const state = retentionState(), api = engine(), changed = vi.fn();
    let callbacks: MarketChartEngineOptions;
    const factory = (_host: HTMLElement, options: MarketChartEngineOptions) => {callbacks = options; return bindEngine(api, options);};
    const props = {symbol: 'MOCK', interval: '1D', data: suppliedBars, state, onStateChange: changed, calculationMode: 'supplied' as const, calculationIdentity: 'retention-v1', engineFactory: factory};
    const view = render(<TechnicalChartView {...props} suppliedResults={retentionResults(state)} />);
    await waitFor(() => expect(api.setData).toHaveBeenCalled());
    act(() => callbacks.onViewportChange?.({visibleRange: {from: suppliedBars[8].time, to: suppliedBars[15].time}}, {source: 'api'}));
    const removed = {...state, indicators: state.indicators.filter(item => item.id !== 'sma'), panes: state.panes.map(pane => ({...pane, studyIds: pane.studyIds.filter(id => id !== 'sma')}))};
    view.rerender(<TechnicalChartView {...props} state={removed} interval="1h" suppliedResults={retentionResults(state)} />);
    await act(async () => {await new Promise(resolve => setTimeout(resolve, 180));});
    expect(changed).not.toHaveBeenCalled();
    act(() => callbacks.onViewportChange?.({visibleRange: {from: suppliedBars[8].time, to: suppliedBars[15].time}}, {source: 'api'}));
    await act(async () => {await new Promise(resolve => setTimeout(resolve, 180));});
    expect(changed).toHaveBeenCalled();
    for(const [next, metadata] of changed.mock.calls) {
      expect(next.indicators).toBe(removed.indicators);
      expect(next.indicators.some((item: {id: string}) => item.id === 'sma')).toBe(false);
      expect(metadata).toMatchObject({type: 'viewport', source: 'api'});
    }
    expect(vi.mocked(api.setIndicatorSeries).mock.calls.at(-1)![0]).toEqual([]);
  });
});
