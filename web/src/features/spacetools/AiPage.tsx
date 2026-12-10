import { useState, type ReactNode } from 'react';
import type { z } from 'zod';
import { AI_PROVIDERS, HttpsUrl, spaceTools } from '../../../../shared/contract/spaceTools.ts';
import { call } from '../../api.ts';
import { useLevel } from '../../session.tsx';
import { Button } from '../../ui/Button.tsx';
import { Card } from '../../ui/Card.tsx';
import { NotConnected } from '../../ui/NotConnected.tsx';
import { msg, useData, useToast, when } from '../../ui.tsx';
import { Loaded, Page } from '../archives/components/Page.tsx';
import s from './SpaceTools.module.css';

type Provider = (typeof AI_PROVIDERS)[number];
const PROVIDER_WORDS: Readonly<Record<Provider, string>> = {
  none: 'None chosen',
  anthropic: 'Anthropic',
  openai: 'OpenAI',
  google: 'Google',
  azure: 'Microsoft Azure',
  own_server: 'Our own server',
};

/** Connect your AI (160) and Bring your own AI key (161): which service the space would use, and its key kept locked. Nothing is called. */
export function AiPage({ n }: { n: 160 | 161 }): ReactNode {
  const q = useData(() => call(spaceTools.ai), 'ai-settings');
  return (
    <Page
      title={n === 160 ? 'Connect your AI' : 'Bring your own AI key'}
      sub="Record which AI service this space would use, and keep its key locked away."
    >
      <Loaded q={q} feature={n}>
        {(d) => <Body d={d} reload={q.reload} />}
      </Loaded>
    </Page>
  );
}

function Body({ d, reload }: { d: z.infer<typeof spaceTools.ai.out>; reload: () => void }): ReactNode {
  const level = useLevel();
  const canService = level(160) === 'Full';
  const canKey = level(161) === 'Full';
  const toast = useToast();
  const [provider, setProvider] = useState<Provider>(d.provider);
  const [endpoint, setEndpoint] = useState(d.endpoint);
  const [key, setKey] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const endpointOk = endpoint.trim() === '' || HttpsUrl.safeParse(endpoint).success;
  const attempt = async (p: () => Promise<unknown>, done: string): Promise<void> => {
    setProblem(null);
    try {
      await p();
      setKey('');
      reload();
      toast(done);
    } catch (e) {
      setProblem(msg(e));
    }
  };
  return (
    <>
      <NotConnected>{d.reason}</NotConnected>
      <div className={s.split}>
        <Card as="section" className={s.card}>
          <h2 className={s.h2}>The service</h2>
          <label className={s.field}>
            <span>AI service</span>
            <select
              value={provider}
              disabled={!canService}
              onChange={(e) => setProvider(AI_PROVIDERS.find((p) => p === e.target.value) ?? provider)}
            >
              {AI_PROVIDERS.map((p) => (
                <option key={p} value={p}>
                  {PROVIDER_WORDS[p]}
                </option>
              ))}
            </select>
          </label>
          <label className={s.field}>
            <span>Address, if your service gave you one (https:// only)</span>
            <input value={endpoint} maxLength={500} disabled={!canService} inputMode="url" onChange={(e) => setEndpoint(e.target.value)} />
          </label>
          {endpointOk ? null : <p className={s.problem}>Use an address that starts with https://</p>}
          <div className={s.actions}>
            <Button
              icon="check"
              disabled={!canService || !endpointOk}
              onClick={() => void attempt(() => call(spaceTools.saveAi, { provider, endpoint: endpoint.trim() }), 'Saved.')}
            >
              Save
            </Button>
          </div>
        </Card>
        <Card as="section" className={s.card}>
          <h2 className={s.h2}>The key</h2>
          {d.key ? (
            <p>
              A key ending in <code>…{d.key.last4}</code> is kept, added by {d.key.by} on {when(d.key.at)}. It is never shown again.
            </p>
          ) : (
            <p className={s.hint}>No key is kept.</p>
          )}
          <label className={s.field}>
            <span>{d.key ? 'Replace it with a new key' : 'Paste the key'}</span>
            <input
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={key}
              maxLength={500}
              disabled={!canKey}
              onChange={(e) => setKey(e.target.value)}
            />
          </label>
          <div className={s.actions}>
            <Button
              icon="key"
              disabled={!canKey || key.trim().length < 8}
              onClick={() => void attempt(() => call(spaceTools.saveAiKey, { key: key.trim() }), 'The key is kept.')}
            >
              {d.key ? 'Replace the key' : 'Keep the key'}
            </Button>
            {d.key ? (
              <Button
                variant="danger"
                disabled={!canKey}
                onClick={() => void attempt(() => call(spaceTools.removeAiKey), 'The key is removed.')}
              >
                Remove the key
              </Button>
            ) : null}
          </div>
          <p className={s.hint}>
            The key is locked with this server’s data key before it is stored, and only its last four characters are shown.
          </p>
          {canKey ? null : <p className={s.hint}>Only the Owner adds, replaces or removes the key.</p>}
        </Card>
      </div>
      {problem ? (
        <p className={s.problem} role="alert">
          {problem}
        </p>
      ) : null}
    </>
  );
}
