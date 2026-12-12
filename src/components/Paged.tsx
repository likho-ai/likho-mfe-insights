/**
 * Tables the server sorts and pages: the agents or campaigns of a window with their numbers, and
 * the window's calls with what the model said. A column header sorts by that column; choosing it
 * again turns the order round. The pager under a table moves a page at a time.
 */
import { Tag } from '@likho-ai/ui';
import {
  useAnalyticsBreakdownPage,
  useAnalyticsCalls,
  type AnalyticsFacts,
  type AnalyticsSort,
  type AnalyticsWindow,
} from '@likho-ai/web-sdk';
import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';

const card = 'rounded-card border border-line bg-surface p-5 shadow-card';
const th = 'px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-ink-3';
const td = 'px-3 py-2 align-top';
const num = `${td} text-right font-mono text-xs`;

const SENTIMENT: Record<string, string> = {
  positive: 'Positive',
  neutral: 'Neutral',
  negative: 'Negative',
  mixed: 'Mixed',
};

const SIZES = [10, 25, 50, 100];

const one = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1));
const percent = (v: number) => `${Math.round(100 * v)}%`;

/** The order a table is in: by what, and which way. */
export interface Order {
  sort: AnalyticsSort;
  ascending: boolean;
}

/** Text reads best A to Z; numbers, times and scores largest or newest first. */
const TEXT: AnalyticsSort[] = ['key', 'name', 'agent', 'campaign'];
const firstWay = (sort: AnalyticsSort) => TEXT.includes(sort);

/** The order after choosing a column: the other way round when it is already the one. */
export function nextOrder(order: Order, sort: AnalyticsSort): Order {
  return order.sort === sort ? { sort, ascending: !order.ascending } : { sort, ascending: firstWay(sort) };
}

function SortHeader({
  label,
  sort,
  order,
  onSort,
  right,
}: {
  label: string;
  sort: AnalyticsSort;
  order: Order;
  onSort: (o: Order) => void;
  right?: boolean;
}) {
  const active = order.sort === sort;
  const way = active ? (order.ascending ? 'ascending' : 'descending') : 'none';
  return (
    <th className={`${th} ${right ? 'text-right' : ''}`} aria-sort={way}>
      <button
        type="button"
        onClick={() => onSort(nextOrder(order, sort))}
        className={`inline-flex min-h-8 items-center gap-1 uppercase tracking-wide hover:text-ink focus-visible:outline-accent ${
          active ? 'text-ink' : ''
        }`}
        title={`Sort by ${label.toLowerCase()}`}
      >
        {label}
        <span aria-hidden="true" className={active ? '' : 'opacity-30'}>
          {active ? (order.ascending ? '▲' : '▼') : '↕'}
        </span>
      </button>
    </th>
  );
}

/** Rows a to b of the total, previous and next, and how many rows a page shows. */
export function Pager({
  label,
  total,
  page,
  size,
  onPage,
  onSize,
  busy,
}: {
  label: string;
  total: number;
  page: number;
  size: number;
  onPage: (page: number) => void;
  onSize: (size: number) => void;
  busy?: boolean;
}) {
  const pages = Math.max(1, Math.ceil(total / size));
  // When the total drops the page may be past the end: go to the last one there is.
  useEffect(() => {
    if (total > 0 && page >= pages) onPage(pages - 1);
  }, [total, page, pages, onPage]);
  const from = total === 0 ? 0 : page * size + 1;
  const to = Math.min(total, (page + 1) * size);
  const button =
    'min-h-9 rounded-input border border-line-strong px-3 text-sm hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-accent';
  return (
    <nav
      aria-label={`${label} pages`}
      className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm"
    >
      <p className="text-ink-2" aria-live="polite" aria-busy={busy}>
        {from}–{to} of {total} · page {page + 1} of {pages}
      </p>
      <div className="flex items-center gap-2">
        <label className="flex items-center gap-2 text-ink-2">
          Rows
          <select
            value={String(size)}
            onChange={(e) => onSize(Number(e.target.value))}
            className="min-h-9 rounded-input border border-line-strong bg-surface px-2 text-ink"
          >
            {SIZES.map((s) => (
              <option key={s} value={String(s)}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className={button}
          disabled={page === 0}
          onClick={() => onPage(0)}
          aria-label="First page"
        >
          «
        </button>
        <button type="button" className={button} disabled={page === 0} onClick={() => onPage(page - 1)}>
          Previous
        </button>
        <button
          type="button"
          className={button}
          disabled={page + 1 >= pages}
          onClick={() => onPage(page + 1)}
        >
          Next
        </button>
        <button
          type="button"
          className={button}
          disabled={page + 1 >= pages}
          onClick={() => onPage(pages - 1)}
          aria-label="Last page"
        >
          »
        </button>
      </div>
    </nav>
  );
}

/** A page, its size and its order; a new order or size starts again at the first page. */
function usePaging(initial: Order, initialSize: number) {
  const [order, setOrder] = useState(initial);
  const [size, setSize] = useState(initialSize);
  const [page, setPage] = useState(0);
  return {
    order,
    size,
    page,
    setPage,
    sortBy: (o: Order) => {
      setOrder(o);
      setPage(0);
    },
    sizeTo: (s: number) => {
      setSize(s);
      setPage(0);
    },
  };
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section className={card} aria-labelledby={id}>
      <h2 id={id} className="text-xl font-bold">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Status({ pending, error, empty }: { pending: boolean; error: Error | null; empty: string | null }) {
  if (pending)
    return (
      <p className="mt-3 text-sm text-ink-3" aria-busy="true">
        Loading…
      </p>
    );
  if (error)
    return (
      <p role="alert" className="mt-3 text-sm text-[var(--likho-status-failed-ink)]">
        {error.message}
      </p>
    );
  return empty ? <p className="mt-3 text-sm text-ink-2">{empty}</p> : null;
}

/**
 * The agents or the campaigns of the window, a page at a time, sorted on the server.
 * Remount it (a `key`) when the window or the facts change, so it starts at the first page.
 */
export function PagedBreakdown({
  by,
  title,
  window,
  facts,
}: {
  by: 'agent' | 'campaign';
  title: string;
  window: AnalyticsWindow;
  facts: AnalyticsFacts;
}) {
  const p = usePaging({ sort: 'calls', ascending: false }, 10);
  const q = useAnalyticsBreakdownPage(
    by,
    window,
    {
      first: p.size,
      offset: p.page * p.size,
      sort: p.order.sort,
      ascending: p.order.ascending,
    },
    facts,
  );
  const rows = q.data?.rows ?? [];
  const id = `by-${by}`;
  const head = (label: string, sort: AnalyticsSort, right = true) => (
    <SortHeader label={label} sort={sort} order={p.order} onSort={p.sortBy} right={right} />
  );
  return (
    <Section id={id} title={title}>
      <Status
        pending={q.isPending}
        error={q.error}
        empty={q.data && q.data.total === 0 ? 'No calls.' : null}
      />
      {q.data && q.data.total > 0 && (
        <>
          <div className={`mt-3 overflow-x-auto ${q.isPlaceholderData ? 'opacity-60' : ''}`}>
            <table className="w-full text-sm" aria-label={title}>
              <thead>
                <tr className="border-b border-line">
                  {head('Name', 'key', false)}
                  {head('Calls', 'calls')}
                  {head('Minutes', 'minutes')}
                  {head('Analysed', 'analysed')}
                  {head('Score', 'score')}
                  {head('Negative', 'negative')}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.key} className="border-b border-line last:border-0">
                    <td className={td}>{r.key || '(none)'}</td>
                    <td className={num}>{r.calls}</td>
                    <td className={num}>{one(r.minutes)}</td>
                    <td className={num}>{r.analysed}</td>
                    <td className={num}>{r.analysed > 0 ? percent(r.score) : '–'}</td>
                    <td className={num}>{r.negative}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager
            label={title}
            total={q.data.total}
            page={p.page}
            size={p.size}
            onPage={p.setPage}
            onSize={p.sizeTo}
            busy={q.isFetching}
          />
        </>
      )}
    </Section>
  );
}

const attribute = (attributes: { key: string; value: string }[], key: string) =>
  attributes.find((a) => a.key === key)?.value ?? '';

/** The window's calls with their insights, a page at a time, sorted on the server. Remount on a new window. */
export function PagedCalls({
  window,
  facts,
  showDate,
}: {
  window: AnalyticsWindow;
  facts: AnalyticsFacts;
  /** Show the date beside the time: the window is longer than a day. */
  showDate: boolean;
}) {
  const p = usePaging({ sort: 'callTime', ascending: false }, 25);
  const q = useAnalyticsCalls(
    window,
    { first: p.size, offset: p.page * p.size, sort: p.order.sort, ascending: p.order.ascending },
    facts,
  );
  const items = q.data?.items ?? [];
  const head = (label: string, sort: AnalyticsSort, right = false) => (
    <SortHeader label={label} sort={sort} order={p.order} onSort={p.sortBy} right={right} />
  );
  const when = (t: string) =>
    showDate
      ? new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
      : new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return (
    <Section id="calls-title" title="Calls">
      <Status
        pending={q.isPending}
        error={q.error}
        empty={q.data && q.data.total === 0 ? 'No calls in this window.' : null}
      />
      {q.data && q.data.total > 0 && (
        <>
          <div className={`mt-3 overflow-x-auto ${q.isPlaceholderData ? 'opacity-60' : ''}`}>
            <table className="w-full text-sm" aria-label="Calls">
              <thead>
                <tr className="border-b border-line">
                  {head('Time', 'callTime')}
                  {head('Call', 'name')}
                  {head('Agent', 'agent')}
                  {head('Campaign', 'campaign')}
                  {head('Minutes', 'minutes', true)}
                  {head('Mood', 'sentiment')}
                  {head('Score', 'score')}
                  <th className={th}>Summary</th>
                </tr>
              </thead>
              <tbody>
                {items.map((r) => (
                  <tr key={r.id} className="border-b border-line last:border-0">
                    <td className={`${td} whitespace-nowrap font-mono text-xs`}>
                      {r.callTime ? when(r.callTime) : ''}
                    </td>
                    <td className={td}>
                      <Link to={`/recordings/${r.id}`} className="break-all font-medium hover:underline">
                        {r.originalName}
                      </Link>
                    </td>
                    <td className={td}>{attribute(r.attributes, 'agent')}</td>
                    <td className={td}>{attribute(r.attributes, 'campaign')}</td>
                    <td className={num}>{r.durationSeconds ? one(r.durationSeconds / 60) : ''}</td>
                    <td className={td}>
                      {r.insights ? (
                        <Tag>{SENTIMENT[r.insights.sentiment] ?? r.insights.sentiment}</Tag>
                      ) : null}
                    </td>
                    <td className={`${td} whitespace-nowrap font-mono text-xs`}>
                      {r.insights && r.insights.scoreMax > 0
                        ? `${one(r.insights.scoreTotal)} / ${one(r.insights.scoreMax)}`
                        : ''}
                    </td>
                    <td className={`${td} min-w-64 max-w-xl text-ink-2`}>
                      {r.insights ? (
                        <span className="line-clamp-3" title={r.insights.summary}>
                          {r.insights.summary}
                        </span>
                      ) : (
                        <span className="text-ink-3">Not analysed</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager
            label="Calls"
            total={q.data.total}
            page={p.page}
            size={p.size}
            onPage={p.setPage}
            onSize={p.sizeTo}
            busy={q.isFetching}
          />
        </>
      )}
    </Section>
  );
}
