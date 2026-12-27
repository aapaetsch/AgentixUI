import * as React from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { TechnicalChartView, type TechnicalChartAppearance, type TechnicalChartTheme } from '.';
import type { MarketChartEngine, MarketChartEngineFactory, MarketTimeAxis } from '../../core';
import { createMarketChartEngine } from '../../engine';
import { inlineBars, inlineDefinitions, inlineResults, inlineState } from './inline-readout-fixture';

const meta = {
  title: 'Market Charts/Board Readout Spacing',
  component: Comparison,
  parameters: { layout: 'fullscreen', controls: { disable: true } },
} satisfies Meta<typeof Comparison>;
export default meta;

type Volume = 'visible' | 'hidden' | 'unavailable';
type Spacing = TechnicalChartAppearance['readoutSpacing'];
const emptySlot = (Number(inlineBars[4].time) + Number(inlineBars[5].time)) / 2;
const timeAxis: MarketTimeAxis = {
  mode: 'calendar',
  // Keep the first and last candle stems inside the visible canvas clip.
  times: [Number(inlineBars[0].time) - 300, ...inlineBars.map(bar => bar.time), emptySlot, Number(inlineBars.at(-1)!.time) + 300]
    .sort((a, b) => Number(a) - Number(b)),
};
const unavailableBars = inlineBars.map(bar => ({ ...bar, volume: undefined }));
const fixtureEngines = new Map<string, MarketChartEngine>();

function Tile({ theme, volume, spacing }: { theme: TechnicalChartTheme; volume: Volume; spacing?: Spacing }) {
  const [state, setState] = React.useState<ReturnType<typeof inlineState>>(() => ({
    ...inlineState('all', volume !== 'hidden'),
    chartType: 'candlestick',
  }));
  const results = React.useMemo(() => inlineResults(state), [state]);
  const label = spacing === 'compact' ? 'Compact spacing' : 'Default spacing';
  const factory = React.useCallback<MarketChartEngineFactory>((host, options) => {
    const engine = createMarketChartEngine(host, options);
    fixtureEngines.set(label, engine);
    const destroy = engine.destroy.bind(engine);
    engine.destroy = () => {
      fixtureEngines.delete(label);
      destroy();
    };
    return engine;
  }, [label]);

  return (
    <article aria-label={label} className="min-w-0 overflow-hidden rounded border border-border">
      <h2 className="flex min-h-11 items-center px-2 text-sm font-medium">{label}</h2>
      <TechnicalChartView
        symbol="SYNTHETIC" interval="5m" theme={theme}
        state={state} onStateChange={setState} paneMenuTrigger="none"
        data={volume === 'unavailable' ? unavailableBars : inlineBars} timeAxis={timeAxis}
        engineFactory={factory} calculationMode="supplied" calculationIdentity="board-inline"
        availableIndicators={inlineDefinitions} suppliedResults={results}
        priceReferences={[{ id: 'open', price: 32, label: 'Supplied session open', axisLabel: 'Open', showAxisLabel: true, showPlotLabel: false }]}
        appearance={{
          height: 265, heightMode: 'available', legends: 'compact', studyReadout: 'volume-only',
          readoutSpacing: spacing, suppliedStatus: 'host', suppliedDetails: false, timeZone: 'UTC',
          grid: { vertical: true }, badges: { density: 'compact', movingAverages: 'all-visible' },
          crosshair: { lineMarker: { visible: true } },
        }}
        features={{ header: false, commands: false, footer: false, drawingRail: false, dataTable: false }}
      />
    </article>
  );
}

function Comparison({ theme = 'light' }: { theme?: TechnicalChartTheme }) {
  const [volume, setVolume] = React.useState<Volume>('visible');
  React.useEffect(() => {
    const fixture = { engines: fixtureEngines, bars: inlineBars, emptySlot };
    const target = window as Window & { readoutSpacingFixture?: typeof fixture };
    target.readoutSpacingFixture = fixture;
    return () => { delete target.readoutSpacingFixture; };
  }, []);

  return (
    <main className={`${theme === 'dark' ? 'dark ' : ''}min-h-screen bg-background p-2 text-foreground`}>
      <label className="mb-2 flex items-center gap-2 text-sm">
        Volume
        <select className="min-h-11 rounded border border-border bg-background px-2" value={volume} onChange={event => setVolume(event.target.value as Volume)}>
          <option value="visible">Visible</option>
          <option value="hidden">Hidden</option>
          <option value="unavailable">Unavailable</option>
        </select>
      </label>
      <div className="grid gap-2 min-[640px]:grid-cols-2">
        <Tile key={`${volume}-default`} theme={theme} volume={volume}/>
        <Tile key={`${volume}-compact`} theme={theme} volume={volume} spacing="compact"/>
      </div>
    </main>
  );
}

export const Light: StoryObj<typeof meta> = { render: () => <Comparison theme="light"/> };
export const Dark: StoryObj<typeof meta> = { render: () => <Comparison theme="dark"/> };
