import { useState, type ReactNode } from 'react';
import type { z } from 'zod';
import { HttpsUrl, WEBHOOK_EVENTS, spaceTools } from '../../../../shared/contract/spaceTools.ts';
import { call } from '../../api.ts';
import { useLevel } from '../../session.tsx';
import { Button } from '../../ui/Button.tsx';
import { Card } from '../../ui/Card.tsx';
import { NotConnected } from '../../ui/NotConnected.tsx';
import { msg, useData, useToast, when } from '../../ui.tsx';
import { Loaded, Page } from '../archives/components/Page.tsx';
import { Toggle } from '../archives/components/Toggle.tsx';
import s from './SpaceTools.module.css';

type Event = (typeof WEBHOOK_EVENTS)[number];
const EVENT_WORDS: Readonly<Record<Event, string>> = {
  'file.added': 'A file is added',
  'page.checked': 'A page is checked',
  'person.added': 'A person is added to the tree',
  'share.created': 'A family link or public page is made',
  'export.made': 'Something is exported',
};

/** Connect your systems (157): addresses another system gives you, told when chosen things happen. Made, tested and removed here. */
export function WebhooksPage(): ReactNode {
  const q = useData(() => call(spaceTools.webhooks), 'webhooks');
  return (
    <Page title="Connect your systems" sub="Tell another system when something happens in this space.">
      <Loaded q={q} feature={157}>
        {(d) => <Body d={d} reload={q.reload} />}
      </Loaded>
    </Page>
  );
}

function Body({ d, reload }: { d: z.infer<typeof spaceTools.webhooks.out>; reload: () => void }): ReactNode {
  const can = useLevel()(157) === 'Full';
  const toast = useToast();
  const [url, setUrl] = useState('');
  const [events, setEvents] = useState<readonly Event[]>([]);
  const [secret, setSecret] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const urlOk = HttpsUrl.safeParse(url).success;
  const add = async (): Promise<void> => {
    setProblem(null);
    try {
      const r = await call(spaceTools.addWebhook, { url: url.trim(), events: WEBHOOK_EVENTS.filter((e) => events.includes(e)) });
      setSecret(r.secret);
      setUrl('');
      setEvents([]);
      reload();
    } catch (e) {
      setProblem(msg(e));
    }
  };
  const act = (p: Promise<unknown>): void => void p.then(reload, (e: unknown) => toast(msg(e)));
  return (
    <>
      <NotConnected title="Sending: not connected">{d.reason}</NotConnected>
      <div className={s.split}>
        <Card as="section" className={s.card}>
          <h2 className={s.h2}>Addresses</h2>
          {d.hooks.length === 0 ? <p className={s.hint}>None yet.</p> : null}
          <ul className={s.rows}>
            {d.hooks.map((h) => (
              <li key={h.id}>
                <div>
                  <b className={s.url}>{h.url}</b>
                  <span className={s.hint}>
                    {h.events.map((e) => EVENT_WORDS[e]).join(', ')}. Added {when(h.created)}.
                  </span>
                </div>
                {can ? (
                  <div className={s.actions}>
                    <Button size="sm" variant="ghost" icon="send" onClick={() => act(call(spaceTools.testWebhook, {}, { id: h.id }))}>
                      Send a test
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      aria-label={`Remove ${h.url}`}
                      onClick={() => act(call(spaceTools.removeWebhook, {}, { id: h.id }))}
                    >
                      Remove
                    </Button>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
          <h3 className={s.h3}>Recent tries</h3>
          {d.attempts.length === 0 ? <p className={s.hint}>No tries yet.</p> : null}
          <ul className={s.rows}>
            {d.attempts.map((a) => (
              <li key={a.id}>
                <span>
                  {when(a.at)}: {a.event === 'test' ? 'test' : a.event}, {a.sent ? 'sent' : 'not sent'}
                </span>
                <span className={s.hint}>{a.reason}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card as="section" className={s.card}>
          <h2 className={s.h2}>New address</h2>
          <label className={s.field}>
            <span>Address (must start with https://)</span>
            <input value={url} maxLength={500} disabled={!can} inputMode="url" onChange={(e) => setUrl(e.target.value)} />
          </label>
          <fieldset className={s.box}>
            <legend>Tell it when</legend>
            {d.events.map((e) => (
              <Toggle
                key={e}
                label={EVENT_WORDS[e]}
                checked={events.includes(e)}
                disabled={!can}
                onChange={(on) => setEvents(on ? [...events, e] : events.filter((x) => x !== e))}
              />
            ))}
          </fieldset>
          {secret ? (
            <p className={s.note} role="status">
              <b>The signing secret, shown only now:</b> <code>{secret}</code>. Give it to the other system so it can tell our messages
              apart from fakes. It is kept locked and cannot be shown again.
            </p>
          ) : null}
          {problem ? (
            <p className={s.problem} role="alert">
              {problem}
            </p>
          ) : null}
          <div className={s.actions}>
            <Button icon="plus" disabled={!can || !urlOk || events.length === 0} onClick={() => void add()}>
              Add the address
            </Button>
          </div>
          {can ? null : <p className={s.hint}>Only the Owner adds or removes addresses.</p>}
        </Card>
      </div>
    </>
  );
}
