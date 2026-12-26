import {createCalculationRequests, type SuppliedCalculationResults, type SuppliedResultMetadata} from '../../core';
import {suppliedStudyDefinitions} from '../../indicators';
import {suppliedBars, suppliedFixtureState} from './supplied-fixtures';

/** Synthetic supplied observations only. No study calculation or history inference. */
export function retentionState() {
  const state = suppliedFixtureState();
  state.indicators = state.indicators.filter(item => ['sma', 'rsi', 'macd', 'adx', 'bb'].includes(item.definitionId));
  state.indicators = state.indicators.map(item => item.definitionId === 'sma' ? {...item, parameters: {period: 200}} : item);
  state.panes = state.panes.filter(pane => pane.id === 'price' || state.indicators.some(item => item.id === pane.id));
  state.panes = state.panes.map(pane => ({...pane, studyIds: pane.studyIds.filter(id => state.indicators.some(item => item.id === id))}));
  state.profiles = []; state.drawings = [];
  return state;
}
export function retentionResults(state = retentionState(), interval = '1D', identity = 'retention-v1', status: SuppliedResultMetadata['status'] = 'available', stale = false): SuppliedCalculationResults {
  return Object.fromEntries(createCalculationRequests(identity, 'MOCK', interval, state).map(request => {
    const definition = suppliedStudyDefinitions.find(item => item.id === request.settings.definitionId)!;
    return [request.instanceId, {kind: 'indicator', requestKey: request.requestKey, status, stale,
      provenanceLabel: 'Synthetic interval-specific supplied fixture', coverageSummary: '32 synthetic observations; no inferred history',
      warning: status === 'unavailable' ? 'Insufficient history supplied by host; configured periods retained' : stale ? 'Host retained previous results for this same calculation identity' : undefined,
      points: suppliedBars.map((bar, index) => ({time: bar.time, values: Object.fromEntries(definition.lines.map((line, output) => [line.id, index < 3 || status === 'unavailable' ? null : definition.placement === 'overlay' ? 101.125 + output : 25.125 + output]))})),
    }];
  }));
}
