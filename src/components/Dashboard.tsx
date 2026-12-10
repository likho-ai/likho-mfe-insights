/** The last two weeks in numbers: calls and minutes a day, speed, languages, moods, and the QA score. The agents and campaigns are the paged tables under it. */
import {
  lastDays,
  useAnalyticsOverview,
  useAnalyticsTimeseries,
  type AnalyticsFacts,
} from '@likho-ai/web-sdk';
import { useMemo } from 'react';
import { Bars, Mix } from './Bars';

const card = 'rounded-card border border-line bg-surface p-5 shadow-card';

const SENTIMENT: Record<string, string> = {
  positive: 'Positive',
  neutral: 'Neutral',
  negative: 'Negative',
  mixed: 'Mixed',
};
const LANGUAGE: Record<string, string> = { hi: 'Hindi', ur: 'Urdu', en: 'English', '(none)': 'unknown' };

const one = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1));
const percent = (v: number) => `${Math.round(100 * v)}%`;

export function Dashboard({ facts, days = 14 }: { facts: AnalyticsFacts; days?: number }) {
  const window = useMemo(() => lastDays(days), [days]);
  const overview = useAnalyticsOverview(window, facts);
  const calls = useAnalyticsTimeseries('calls', window, facts);
  const minutes = useAnalyticsTimeseries('minutes', window, facts);
  const score = useAnalyticsTimeseries('score', window, facts);
  const o = overview.data;

  return (
    <section aria-labelledby="dashboard-title" className="space-y-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="dashboard-title" className="text-xl font-bold">
          The last {days} days
        </h2>
        {overview.isError && (
          <p role="alert" className="text-sm text-[var(--likho-status-failed-ink)]">
            {overview.error.message}
          </p>
        )}
      </div>

      <dl
        className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6"
        aria-label={`The last ${days} days in numbers`}
      >
        <Stat label="Calls" value={o ? String(o.calls) : '–'} />
        <Stat
          label="Transcribed"
          value={o ? String(o.transcribed) : '–'}
          note={o && o.failed > 0 ? `${o.failed} failed` : undefined}
        />
        <Stat label="Minutes" value={o ? one(o.minutes) : '–'} />
        <Stat
          label="Speed"
          value={o && o.realtimeFactor > 0 ? `${o.realtimeFactor.toFixed(2)}×` : '–'}
          note="work per audio second"
        />
        <Stat label="Analysed" value={o ? String(o.analysed) : '–'} />
        <Stat label="Average score" value={o && o.analysed > 0 ? percent(o.score) : '–'} />
      </dl>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className={card}>
          <Bars title="Calls a day" points={calls.data ?? []} />
        </div>
        <div className={card}>
          <Bars title="Minutes a day" points={minutes.data ?? []} format={one} />
        </div>
        <div className={card}>
          <Bars title="QA score a day" points={score.data ?? []} format={percent} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className={card}>
          <Mix
            title="Languages"
            parts={(o?.languages ?? []).map((l) => ({ key: LANGUAGE[l.key] ?? l.key, count: l.count }))}
          />
        </div>
        <div className={card}>
          <Mix
            title="Moods"
            parts={(o?.sentiments ?? []).map((s) => ({ key: SENTIMENT[s.key] ?? s.key, count: s.count }))}
          />
        </div>
      </div>
    </section>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className={card}>
      <dt className="text-sm text-ink-2">{label}</dt>
      <dd className="mt-1 text-2xl font-bold">{value}</dd>
      {note && <dd className="text-xs text-ink-3">{note}</dd>}
    </div>
  );
}
