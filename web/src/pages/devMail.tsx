// /dev/mail: the local mailbox. In local and test runs without SMTP, every message the server would send is kept here instead.
// Only the text version is shown; links to this app become real links, anything else stays plain text.
import type { ReactNode } from 'react';
import { account } from '../../../shared/contract/account.ts';
import { call } from '../api.ts';
import { agoText } from '../format.ts';
import { Button } from '../ui/Button.tsx';
import { ErrorState, Skeleton, useData } from '../ui.tsx';
import { linkify } from './mailLinks.ts';

export function DevMail(): ReactNode {
  const q = useData(() => call(account.devMail), 'dev-mail');
  if (q.status === 'error' && q.error) return <ErrorState error={q.error} onRetry={q.reload} />;
  const d = q.data;
  return (
    <main id="main" className="col" style={{ gap: 16, maxWidth: 760, margin: '32px auto', padding: '0 20px' }}>
      <div className="row" style={{ gap: 12, alignItems: 'baseline' }}>
        <h1 className="d2">Local mailbox</h1>
        <Button variant="ghost" size="sm" icon="refresh" onClick={q.reload}>
          Refresh
        </Button>
      </div>
      <p className="sub">
        Email is not sent from this computer. Every message the app would send is kept here instead. This page does not exist on a real
        server.
      </p>
      {!d ? (
        <Skeleton rows={4} />
      ) : d.messages.length === 0 ? (
        <div className="state">
          <p>No messages yet.</p>
          <p className="sub">Sign up, or press Forgot your password? on the sign-in page, to see a message here.</p>
        </div>
      ) : (
        d.messages.map((m) => (
          <article key={m.id} className="card col" style={{ gap: 6, padding: 16 }}>
            <b>{m.subject}</b>
            <span className="xs mut">
              To {m.to} · {agoText(m.at)}
            </span>
            <p style={{ whiteSpace: 'pre-wrap', margin: 0 }}>
              {linkify(m.text, window.location.origin).map((p, i) =>
                'link' in p ? (
                  <a key={i} href={p.link}>
                    {p.link}
                  </a>
                ) : (
                  <span key={i}>{p.text}</span>
                ),
              )}
            </p>
          </article>
        ))
      )}
    </main>
  );
}
