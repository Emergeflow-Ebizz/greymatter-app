import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Layout from '../components/Layout';
import { CallsTable, FeatureTable, ModelTable, Section, StatTiles, TopUsersTable } from '../components/UsageTables';
import { api } from '../api';
import { errorMessage } from '../api/client';

const PERIODS = [7, 30, 90];

export default function AiUsage() {
  const [params, setParams] = useSearchParams();
  const days = PERIODS.includes(Number(params.get('days'))) ? Number(params.get('days')) : 30;
  const [usage, setUsage] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    setUsage(null);
    setError('');
    api.aiUsage({ days })
      .then((u) => live && setUsage(u))
      .catch((e) => live && setError(errorMessage(e)));
    return () => { live = false; };
  }, [days]);

  const periodTabs = (
    <div className="row gap-8">
      {PERIODS.map((d) => (
        <button key={d} className={`tab-sq ${d === days ? 'on' : ''}`} onClick={() => setParams(d === 30 ? {} : { days: d })}>
          {d} days
        </button>
      ))}
    </div>
  );

  return (
    <Layout kicker="AI features" title="AI usage" actions={periodTabs}>
      {error && <div className="banner banner-error">{error}</div>}
      {!usage && !error && <p className="fine">Loading usage…</p>}

      {usage && (
        <>
          <StatTiles totals={usage.totals} />
          <Section
            title="AI features and endpoints"
            sub={`Every endpoint that calls the AI provider, where doctors trigger it, and its usage over the last ${days} days.`}
          >
            <FeatureTable byFeature={usage.by_feature} />
          </Section>
          <Section title="By model" sub="Token and image usage per AI model.">
            <ModelTable byModel={usage.by_model} />
          </Section>
          <Section title="Top doctors by tokens" sub="Select a doctor to see their account and usage.">
            <TopUsersTable rows={usage.top_users} />
          </Section>
          <Section title="Recent AI calls" sub="Latest requests to the AI provider across all doctors.">
            <CallsTable calls={usage.recent} />
          </Section>
        </>
      )}
    </Layout>
  );
}
