/**
 * The insights app: the period's (or one day's) calls with what the model said about each one - the summary, the
 * customer's mood and the auditor's score - and the same numbers by agent and by campaign. The tables are sorted and paged
 * on the server, so they cover every call of the window, not only the newest.
 * Exposed to the shell as ./App; mounted at /insights. Everyone sees it.
 */
import { lastDays, useAnalyticsOverview, useInsightsStatus, useRecordingFacets } from '@likho-ai/web-sdk';
import { useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { Dashboard } from './components/Dashboard';
import { PagedBreakdown, PagedCalls } from './components/Paged';
import './app.css';

const field =
  'min-h-11 rounded-input border border-line-strong bg-surface px-3 text-ink focus-visible:outline-accent';
const card = 'rounded-card border border-line bg-surface p-5 shadow-card';

const pad = (n: number) => String(n).padStart(2, '0');

/** Today as YYYY-MM-DD in the browser's zone (the date input's format). */
function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** The day's bounds in the browser's zone, as the API wants them. */
function dayBounds(day: string): { since: string; until: string } {
  const start = new Date(`${day}T00:00:00`);
  if (Number.isNaN(start.getTime())) return dayBounds(today());
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { since: start.toISOString(), until: end.toISOString() };
}

/** The periods the dashboard and the lists of campaigns and agents can cover, in days. */
const PERIODS: [number, string][] = [
  [7, 'Last 7 days'],
  [14, 'Last 14 days'],
  [30, 'Last 30 days'],
  [90, 'Last 3 months'],
  [365, 'Last year'],
  [730, 'Last 2 years'],
];

/**
 * The values to choose from, with the one chosen first when the list does not have it (a link from
 * elsewhere, or a value without calls in the period), so the select shows what the data is narrowed by.
 */
function withCurrent(values: { value: string; count: number }[] | undefined, current: string) {
  const known = values ?? [];
  return current && !known.some((v) => v.value === current)
    ? [{ value: current, count: 0 }, ...known]
    : known;
}

export default function App() {
  const [params, setParams] = useSearchParams();
  // No day chosen: the numbers and the calls cover the whole period, as the dashboard does.
  const day = params.get('day') ?? '';
  const campaign = params.get('campaign') ?? '';
  const agent = params.get('agent') ?? '';
  const asked = Number(params.get('days'));
  const days = PERIODS.some(([d]) => d === asked) ? asked : 14;
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    // The agents to choose from are the campaign's: a new campaign starts again at any agent.
    if (key === 'campaign') next.delete('agent');
    setParams(next, { replace: true });
  };
  const period = useMemo(() => lastDays(days), [days]);
  const bounds = day ? dayBounds(day) : period;
  const periodLabel = PERIODS.find(([d]) => d === days)?.[1] ?? `Last ${days} days`;
  const span = day
    ? new Date(`${day}T00:00:00`).toLocaleDateString(undefined, { dateStyle: 'long' })
    : periodLabel;
  const facts = useMemo(
    () => ({ campaign: campaign || undefined, agent: agent || undefined }),
    [campaign, agent],
  );
  // The tables start again at their first page when the window or the filters change.
  const scope = `${bounds.since} ${bounds.until} ${campaign} ${agent}`;
  const status = useInsightsStatus();
  // The window's numbers, counted on the server over all its calls.
  const overview = useAnalyticsOverview(bounds, facts);
  const o = overview.data;
  // The campaigns and agents to choose from come from the dashboard's period, with their
  // counts, so the lists are there even on a day without calls.
  const campaigns = useRecordingFacets('campaign', period);
  const agents = useRecordingFacets('agent', { ...period, campaign: campaign || undefined });
  const off = status.data?.enabled === false;

  return (
    <div data-mfe="insights" className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Insights</h1>
        <p className="mt-1 max-w-2xl text-ink-2">
          What the model says about the calls: a summary of each, the customer&apos;s mood, and the
          auditor&apos;s form pre-filled with a score. Open a call to read the checks beside its transcript.
        </p>
        {off && (
          <p role="status" className="mt-2 text-sm text-ink-2">
            Insights are off: no model is configured, so no transcript text leaves this installation.
          </p>
        )}
      </div>

      <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => e.preventDefault()}>
        <label className="grid gap-1 text-sm">
          <span className="text-ink-2">Period</span>
          <select
            value={String(days)}
            onChange={(e) => set('days', e.target.value === '14' ? '' : e.target.value)}
            className={field}
          >
            {PERIODS.map(([d, label]) => (
              <option key={d} value={String(d)}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          <span className="text-ink-2">Day</span>
          <span className="flex gap-2">
            <input
              type="date"
              value={day}
              max={today()}
              onChange={(e) => set('day', e.target.value)}
              className={field}
              aria-describedby="day-hint"
            />
            {day && (
              <button
                type="button"
                onClick={() => set('day', '')}
                className="text-sm text-link hover:underline"
              >
                Any day
              </button>
            )}
          </span>
          <span id="day-hint" className="sr-only">
            Leave empty for the whole period
          </span>
        </label>
        <label className="grid gap-1 text-sm">
          <span className="text-ink-2">Campaign</span>
          <select value={campaign} onChange={(e) => set('campaign', e.target.value)} className={field}>
            <option value="">Any campaign</option>
            {withCurrent(campaigns.data, campaign).map((f) => (
              <option key={f.value} value={f.value}>
                {f.value}
                {f.count ? ` (${f.count})` : ''}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          <span className="text-ink-2">Agent</span>
          <select value={agent} onChange={(e) => set('agent', e.target.value)} className={field}>
            <option value="">Any agent</option>
            {withCurrent(agents.data, agent).map((f) => (
              <option key={f.value} value={f.value}>
                {f.value}
                {f.count ? ` (${f.count})` : ''}
              </option>
            ))}
          </select>
        </label>
      </form>

      <Dashboard days={days} facts={{ campaign: campaign || undefined, agent: agent || undefined }} />

      <h2 className="text-xl font-bold">{span}</h2>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label={`${span} in numbers`}>
        <Stat label="Calls" value={o ? String(o.calls) : '–'} />
        <Stat label="Analysed" value={o ? String(o.analysed) : '–'} />
        <Stat label="Average score" value={o && o.analysed > 0 ? `${Math.round(100 * o.score)}%` : '–'} />
        <Stat
          label="Negative calls"
          value={o ? String(o.sentiments.find((s) => s.key === 'negative')?.count ?? 0) : '–'}
        />
      </dl>

      {/* Side by side only where both tables fit with all their columns. */}
      <div className="grid gap-6 2xl:grid-cols-2">
        <PagedBreakdown key={`agent ${scope}`} by="agent" title="By agent" window={bounds} facts={facts} />
        <PagedBreakdown
          key={`campaign ${scope}`}
          by="campaign"
          title="By campaign"
          window={bounds}
          facts={facts}
        />
      </div>

      <PagedCalls key={`calls ${scope}`} window={bounds} facts={facts} showDate={!day} />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className={card}>
      <dt className="text-sm text-ink-2">{label}</dt>
      <dd className="mt-1 text-2xl font-bold">{value}</dd>
    </div>
  );
}
