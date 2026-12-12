import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../src/App';
import { fakeApi, person, renderAt } from './helpers';

const insights = (summary: string, sentiment: string, scoreTotal: number) => ({
  id: `ins_${summary.length}`,
  transcriptId: 'trn_1',
  recordingId: 'rec_1',
  transcriptVersion: 1,
  summary,
  intent: 'order',
  products: ['Ashwagandha'],
  sentiment,
  checks: [],
  scores: [],
  scoreTotal,
  scoreMax: 20,
  model: 'fake/one',
  inputTokens: 1,
  outputTokens: 1,
  formVersion: 'example-1',
  createdAt: '2026-10-05T05:00:00.000Z',
});

const call = (id: string, agent: string, campaign: string, made: ReturnType<typeof insights> | null) => ({
  id,
  originalName: `${id}.mp3`,
  mediaId: `med_${id}`,
  sizeBytes: 1000,
  sha256: '',
  durationSeconds: 61.5,
  channels: 1,
  sampleRate: 8000,
  source: 'ameyo',
  externalId: id,
  status: 'done',
  failureReason: '',
  latestTranscriptId: 'trn_1',
  detectedLanguage: 'hi',
  languageProbability: 0.9,
  callTime: '2026-10-05T04:30:00.000Z',
  createdAt: '2026-10-05T04:40:00.000Z',
  updatedAt: '2026-10-05T04:45:00.000Z',
  attributes: [
    { key: 'agent', value: agent },
    { key: 'campaign', value: campaign },
  ],
  jobs: [],
  insights: made,
});

/** What likho-analytics answers for the last two weeks. */
const analytics = {
  AnalyticsOverview: () => ({
    analyticsOverview: {
      calls: 240,
      transcribed: 230,
      failed: 4,
      minutes: 512.5,
      realtimeFactor: 0.9,
      analysed: 120,
      score: 0.82,
      sentiments: [
        { key: 'positive', count: 80 },
        { key: 'negative', count: 20 },
        { key: 'neutral', count: 20 },
      ],
      languages: [
        { key: 'hi', count: 200 },
        { key: 'ur', count: 30 },
      ],
    },
  }),
  AnalyticsTimeseries: (v: Record<string, unknown>) => ({
    analyticsTimeseries: [
      { at: '2026-09-22T00:00:00.000Z', value: v.metric === 'score' ? 0.8 : 10 },
      { at: '2026-09-23T00:00:00.000Z', value: v.metric === 'score' ? 0.9 : 20 },
    ],
  }),
  AnalyticsBreakdownPage: (v: Record<string, unknown>) => ({
    analyticsBreakdownPage: {
      total: v.by === 'agent' ? 2 : 1,
      rows:
        v.by === 'agent'
          ? [
              {
                key: 'asha',
                calls: 150,
                transcribed: 150,
                minutes: 300,
                analysed: 80,
                score: 0.85,
                negative: 10,
              },
              {
                key: 'ravi',
                calls: 90,
                transcribed: 80,
                minutes: 212.5,
                analysed: 40,
                score: 0.76,
                negative: 10,
              },
            ]
          : [
              {
                key: 'sale',
                calls: 240,
                transcribed: 230,
                minutes: 512.5,
                analysed: 120,
                score: 0.82,
                negative: 20,
              },
            ],
    },
  }),
};

const status = {
  InsightsStatus: () => ({
    insightsStatus: { enabled: true, model: 'fake/one', formVersion: 'example-1' },
  }),
};

/** Sixty calls in the window; the page the client asked for carries these three. */
const someCalls = () => ({
  analyticsCalls: {
    total: 60,
    items: [
      call('rec_1', 'asha', 'sale', insights('Ordered Ashwagandha; delivery in two days.', 'positive', 16)),
      call('rec_2', 'asha', 'sale', insights('Complained that the parcel is late.', 'negative', 8)),
      call('rec_3', 'ravi', 'support', null),
    ],
  },
});

const asked = (calls: { name: string; variables: unknown }[], name: string) =>
  calls.filter((c) => c.name === name).map((c) => c.variables as Record<string, unknown>);

describe('the insights page', () => {
  it('shows the period in numbers, charts and the agents and campaigns, counted on the server', async () => {
    const { client, calls } = fakeApi({
      Me: () => ({ me: person }),
      ...analytics,
      ...status,
      AnalyticsCalls: () => ({ analyticsCalls: { total: 0, items: [] } }),
      RecordingFacets: () => ({ recordingFacets: [] }),
    });
    renderAt('/insights?campaign=sale', <App />, client);
    const numbers = await screen.findByLabelText('The last 14 days in numbers');
    await waitFor(() => expect(numbers).toHaveTextContent('Calls240'));
    expect(numbers).toHaveTextContent('Transcribed2304 failed');
    expect(numbers).toHaveTextContent('Minutes512.5');
    expect(numbers).toHaveTextContent('Speed0.90×');
    expect(numbers).toHaveTextContent('Average score82%');
    expect(await screen.findByRole('img', { name: /Calls a day: 22\/9: 10, 23\/9: 20/ })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /QA score a day: 22\/9: 80%, 23\/9: 90%/ })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Languages: Hindi 87%, Urdu 13%' })).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: 'Moods: Positive 67%, Negative 17%, Neutral 17%' }),
    ).toBeInTheDocument();
    const period = screen.getByLabelText('Last 14 days in numbers');
    expect(period).toHaveTextContent('Negative calls20');
    const agents = within(await screen.findByRole('table', { name: 'By agent' }))
      .getAllByRole('row')
      .slice(1);
    expect(agents[0]!.textContent).toMatch(/^asha\s*150\s*300\s*80\s*85%\s*10$/);
    expect(screen.getByRole('navigation', { name: 'By agent pages' })).toHaveTextContent(
      '1–2 of 2 · page 1 of 1',
    );
    expect(await screen.findByText('No calls in this window.')).toBeInTheDocument();
    // The campaign from the address narrows the numbers and the tables.
    expect(asked(calls, 'AnalyticsOverview')[0]!.facts).toEqual({ campaign: 'sale', agent: undefined });
    expect(asked(calls, 'AnalyticsBreakdownPage')[0]).toMatchObject({
      facts: { campaign: 'sale' },
      first: 10,
      offset: 0,
      sort: 'calls',
      ascending: false,
    });
  });

  it('pages and sorts the calls on the server', async () => {
    const { client, calls } = fakeApi({
      Me: () => ({ me: person }),
      ...analytics,
      ...status,
      AnalyticsCalls: someCalls,
      RecordingFacets: (v) => ({
        recordingFacets:
          v.key === 'campaign'
            ? [
                { value: 'sale', count: 2 },
                { value: 'support', count: 1 },
              ]
            : [
                { value: 'asha', count: 2 },
                { value: 'ravi', count: 1 },
              ],
      }),
    });
    renderAt('/insights?day=2026-10-05', <App />, client);
    const user = userEvent.setup();

    const table = await screen.findByRole('table', { name: 'Calls' });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent('Ordered Ashwagandha; delivery in two days.');
    expect(rows[0]).toHaveTextContent('Positive');
    expect(rows[0]).toHaveTextContent('16 / 20');
    expect(within(rows[0]!).getByRole('link', { name: 'rec_1.mp3' })).toHaveAttribute(
      'href',
      '/recordings/rec_1',
    );
    expect(rows[2]).toHaveTextContent('Not analysed');

    // The day's bounds went to the API, in the browser's zone, newest first, 25 a page.
    const first = asked(calls, 'AnalyticsCalls')[0]!;
    expect(first).toMatchObject({
      since: new Date('2026-10-05T00:00:00').toISOString(),
      until: new Date('2026-10-06T00:00:00').toISOString(),
      first: 25,
      offset: 0,
      sort: 'callTime',
      ascending: false,
    });
    const pages = screen.getByRole('navigation', { name: 'Calls pages' });
    expect(pages).toHaveTextContent('1–25 of 60 · page 1 of 3');
    expect(within(table).getByRole('columnheader', { name: /Time/ })).toHaveAttribute(
      'aria-sort',
      'descending',
    );

    // Next asks for the second page.
    await user.click(within(pages).getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(asked(calls, 'AnalyticsCalls').at(-1)).toMatchObject({ offset: 25 }));
    expect(pages).toHaveTextContent('26–50 of 60 · page 2 of 3');

    // A column sorts from the first page: scores highest first, then the other way round.
    await user.click(within(table).getByRole('button', { name: /Score/ }));
    await waitFor(() =>
      expect(asked(calls, 'AnalyticsCalls').at(-1)).toMatchObject({
        sort: 'score',
        ascending: false,
        offset: 0,
      }),
    );
    await user.click(within(table).getByRole('button', { name: /Score/ }));
    await waitFor(() =>
      expect(asked(calls, 'AnalyticsCalls').at(-1)).toMatchObject({ sort: 'score', ascending: true }),
    );
    expect(within(table).getByRole('columnheader', { name: /Score/ })).toHaveAttribute(
      'aria-sort',
      'ascending',
    );
    // Names read A to Z first.
    await user.click(within(table).getByRole('button', { name: /Agent/ }));
    await waitFor(() =>
      expect(asked(calls, 'AnalyticsCalls').at(-1)).toMatchObject({ sort: 'agent', ascending: true }),
    );

    // More rows a page.
    await user.selectOptions(within(pages).getByLabelText('Rows'), '100');
    await waitFor(() =>
      expect(asked(calls, 'AnalyticsCalls').at(-1)).toMatchObject({ first: 100, offset: 0 }),
    );

    // Choosing an agent narrows the calls, in the address too, from the first page.
    await user.selectOptions(screen.getByLabelText('Agent'), 'ravi');
    await waitFor(() =>
      expect(asked(calls, 'AnalyticsCalls').at(-1)).toMatchObject({
        facts: { agent: 'ravi' },
        offset: 0,
        sort: 'callTime',
      }),
    );
  });

  it('shows an agent the lists do not have, and drops the agent when the campaign changes', async () => {
    const { client, calls } = fakeApi({
      Me: () => ({ me: person }),
      ...analytics,
      ...status,
      AnalyticsCalls: someCalls,
      RecordingFacets: (v) => ({
        recordingFacets:
          v.key === 'campaign'
            ? [
                { value: 'sale', count: 2 },
                { value: 'support', count: 1 },
              ]
            : [{ value: 'asha', count: 2 }],
      }),
    });
    renderAt('/insights?agent=meera', <App />, client);
    const agent = screen.getByLabelText('Agent');
    await waitFor(() => expect(within(agent).getAllByRole('option')).toHaveLength(3));
    // The data is narrowed by meera, and the select says so rather than falling back to "Any agent".
    expect(agent).toHaveValue('meera');
    expect(within(agent).getByRole('option', { name: 'meera' })).toBeInTheDocument();

    await userEvent.setup().selectOptions(screen.getByLabelText('Campaign'), 'sale');
    await waitFor(() =>
      expect(asked(calls, 'AnalyticsCalls').at(-1)!.facts).toEqual({ campaign: 'sale', agent: undefined }),
    );
    expect(agent).toHaveValue('');
  });

  it('says when insights are off, and when the window has no calls', async () => {
    const { client } = fakeApi({
      Me: () => ({ me: person }),
      ...analytics,
      InsightsStatus: () => ({ insightsStatus: { enabled: false, model: '', formVersion: 'example-1' } }),
      AnalyticsCalls: () => ({ analyticsCalls: { total: 0, items: [] } }),
      RecordingFacets: () => ({ recordingFacets: [] }),
    });
    renderAt('/insights', <App />, client);
    expect(await screen.findByRole('status')).toHaveTextContent('no model is configured');
    expect(await screen.findByText('No calls in this window.')).toBeInTheDocument();
  });
});
