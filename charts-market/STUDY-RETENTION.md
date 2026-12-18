# Supplied study retention

Configured indicators belong to controlled `state.indicators` and `state.panes`.
Changing the symbol, interval, visible range, dataset revision or supplied result
status does not remove them. The incoming controlled state remains authoritative:
a removed instance is never restored from an older result or notification.

Every actual user add, parameter/visibility edit or removal emits its existing
`indicator-add`, `indicator-settings` or `indicator-remove` metadata with
`source: "user"`. The metadata field remains optional for callback compatibility.
Hosts should persist study edits only from these explicit user transactions.
Viewport, pane, drawing and host input updates have their existing separate meanings.

A period counts **bars of the selected chart interval**. SMA 200 on Daily, 1h and
Weekly means 200 daily, hourly and weekly bars, respectively. MACD fast/slow/signal
and other period parameters use that same interval. The renderer does no history
fetching, financial calculation, calendar inference, period shortening, resampling
or synthesis in supplied mode. The host supplies sufficient history and results.

Use `onCalculationRequest` and return its exact `requestKey` and result kind under
the configured instance ID. Revise `calculationIdentity` for every dataset/source/
currency/price-basis change and follow the existing data revision contract.
Pending, unavailable, partial and null warmup observations describe presentation;
they never change configured definitions. Missing points remain missing. Legends,
study editing and configured panes remain discoverable while results are pending.

The host may retain results as `stale: true` only while their existing request key
still matches, clearly exposing the stale context. When the interval or calculation
identity changes, previous results are rejected, even if marked stale. Never relabel
an old request key as a new one to keep a line visible. Keep any previous-interval
preview outside the current result channel and label its source interval explicitly.
Matching newly supplied results restore the existing configured lines and panes.

Existing compact Board `suppliedStatus: "host"` policies remain in effect; the host
must keep complete evidence discoverable. Default legends, exact tables and keyboard
controls are preserved. Stories under **TechnicalChartView / Study retention** show
loading, new results, insufficient history and same-identity host-retained stale data
at desktop and narrow dark widths. All values are synthetic observations.
