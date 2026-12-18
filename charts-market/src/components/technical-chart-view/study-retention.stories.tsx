import * as React from 'react';
import type {Meta, StoryObj} from '@storybook/react';
import {TechnicalChartView} from '.';
import {suppliedBars} from './supplied-fixtures';
import {retentionResults, retentionState} from './study-retention-fixtures';

function RetentionDemo({mode = 'available', narrow = false, dark = false}: {mode?: 'loading' | 'available' | 'unavailable' | 'stale'; narrow?: boolean; dark?: boolean}) {
  const [state, setState] = React.useState(retentionState);
  const [interval, setInterval] = React.useState('1D');
  const [phase, setPhase] = React.useState(mode);
  const results = phase === 'loading' ? {} : retentionResults(state, interval, 'retention-v1', phase === 'stale' ? 'partial' : phase, phase === 'stale');
  return <div className="grid gap-3 p-3" style={{width: narrow ? '23rem' : '100%', maxWidth: '100%'}}>
    <p>Supplied synthetic SMA 200, RSI, MACD, ADX and Bollinger bands. Periods count bars of the selected interval.</p>
    <div className="flex flex-wrap gap-2">
      <label>Result state <select aria-label="Result state" value={phase} onChange={event => setPhase(event.target.value as typeof phase)}>
        <option value="loading">Loading</option><option value="available">Matching new results</option><option value="unavailable">Insufficient history</option><option value="stale">Host retained stale results (same identity)</option>
      </select></label>
      <button type="button" onClick={() => setState(current => ({...current, viewport: {...current.viewport, visibleRange: {from: suppliedBars[10].time, to: suppliedBars[20].time}}}))}>Narrow range</button>
      <button type="button" onClick={() => setState(current => ({...current, viewport: {...current.viewport, visibleRange: {from: suppliedBars[0].time, to: suppliedBars[31].time}}}))}>Full range</button>
    </div>
    <TechnicalChartView symbol="MOCK" interval={interval} onIntervalChange={next => {setInterval(next); setPhase('loading');}} intervalOptions={[{value: '1D', label: 'Daily'}, {value: '1h', label: '1h'}, {value: '1W', label: 'Weekly'}]} data={suppliedBars} state={state} onStateChange={setState} calculationMode="supplied" calculationIdentity="retention-v1" suppliedResults={results} theme={dark ? 'midnight' : undefined} appearance={{height: 780}} loading={phase === 'loading'} />
  </div>;
}
const meta = {title: 'Market Charts/TechnicalChartView/Study retention', component: RetentionDemo, parameters: {layout: 'fullscreen'}} satisfies Meta<typeof RetentionDemo>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Loading: Story = {args: {mode: 'loading'}};
export const MatchingNewResults: Story = {args: {mode: 'available'}};
export const InsufficientHistory: Story = {args: {mode: 'unavailable'}};
export const HostRetainedStale: Story = {args: {mode: 'stale'}};
export const NarrowDarkLoading: Story = {args: {mode: 'loading', narrow: true, dark: true}};
export const NarrowDarkSuccess: Story = {args: {mode: 'available', narrow: true, dark: true}};
export const NarrowDarkInsufficient: Story = {args: {mode: 'unavailable', narrow: true, dark: true}};
export const NarrowDarkStale: Story = {args: {mode: 'stale', narrow: true, dark: true}};
