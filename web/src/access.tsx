import { Lock, ShieldCheck } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { admin } from '../../shared/contract/admin.ts';
import type { FeatureDetail } from '../../shared/contract/features.ts';
import type { Level } from '../../shared/schema.ts';
import { ApiError, call } from './api.ts';
import { Link } from './router.tsx';
import { t } from './messages.ts';
import { Banner, Button, Card, Field, LevelPill, Pill, RoleChip, msg, useToast, when } from './ui.tsx';

/** The screen a person gets when the server says no. It always says why, who decides, and how to ask. Never a dead end. */
export function RequestAccessCard({ error, feature, what }: { error: ApiError; feature?: number; what?: string }): ReactNode {
  const [reason, setReason] = useState('');
  const [days, setDays] = useState(7);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const toast = useToast();
  const r = error.refusal;
  const canAsk = Boolean(r?.can_request) && feature !== undefined;
  const send = async (): Promise<void> => {
    if (feature === undefined) return;
    setBusy(true);
    setProblem(null);
    try {
      await call(admin.ask, { feature, wants: 'View only', days, reason });
      setSent(true);
      toast(t('request.sent'));
    } catch (e) {
      setProblem(msg(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card>
      <div className="stack">
        <div className="row">
          <Lock size={20} aria-hidden />
          <h2>{what ?? t('denied.title')}</h2>
        </div>
        <p>{error.message}</p>
        {r?.approver ? (
          <p className="mut">
            {t('denied.decider')} <b>{r.approver}</b>
          </p>
        ) : null}
        {sent ? (
          <Banner tone="ok" live="polite">
            {t('request.sent')}
          </Banner>
        ) : canAsk ? (
          <div className="stack">
            <Field label={t('request.reason')} hint={t('request.reasonHint')} error={problem}>
              {(p) => <textarea {...p} className="inp" value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />}
            </Field>
            <Field label={t('request.days')}>
              {(p) => (
                <select {...p} className="inp" value={days} onChange={(e) => setDays(Number(e.target.value))}>
                  {[1, 3, 7, 14, 30].map((d) => (
                    <option key={d} value={d}>
                      {t('request.daysN', { n: d })}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <div className="row">
              <Button kind="primary" loading={busy} disabled={reason.trim().length < 3} onClick={() => void send()}>
                {t('request.ask')}
              </Button>
              <Link to="/app/home" className="btn btn--quiet">
                {t('denied.back')}
              </Link>
            </div>
          </div>
        ) : (
          <div className="row">
            <p className="mut">{t('denied.cannotAsk')}</p>
            <Link to="/app/home" className="btn">
              {t('denied.back')}
            </Link>
          </div>
        )}
      </div>
    </Card>
  );
}

export function ApprovalPending({
  approver,
  requestId,
  onChange,
}: {
  approver: string;
  requestId?: string;
  onChange?: () => void;
}): ReactNode {
  const toast = useToast();
  const cancel = async (): Promise<void> => {
    if (!requestId) return;
    try {
      await call(admin.cancelRequest, undefined, { id: requestId });
      toast(t('approval.cancelled'));
      onChange?.();
    } catch (e) {
      toast(msg(e));
    }
  };
  return (
    <Banner tone="warn" live="polite">
      <b>{t('approval.waiting')}</b> {t('approval.who', { who: approver })}
      <div className="row" style={{ marginTop: 8 }}>
        <Button size="sm" onClick={onChange}>
          {t('approval.check')}
        </Button>
        {requestId ? (
          <Button size="sm" kind="quiet" onClick={() => void cancel()}>
            {t('approval.cancel')}
          </Button>
        ) : null}
      </div>
    </Banner>
  );
}

export const ReadOnlyBanner = ({ text }: { text: string }): ReactNode => (
  <Banner tone="info">
    <b>{t('banner.viewOnly')}</b> {text}
  </Banner>
);
export const LimitedBanner = ({ text }: { text: string }): ReactNode => (
  <Banner tone="warn">
    <b>{t('banner.limited')}</b> {text}
  </Banner>
);
export function BreakGlassBanner({ until, onEnd }: { until: string | null; onEnd: () => void }): ReactNode {
  return (
    <Banner tone="warn" live="polite">
      <b>{t('support.active')}</b> {until ? t('support.until', { when: when(until) }) : ''} {t('support.written')}
      <div style={{ marginTop: 8 }}>
        <Button size="sm" onClick={onEnd}>
          {t('support.leave')}
        </Button>
      </div>
    </Banner>
  );
}
/** A control that is off says why, in plain words, next to it. */
export function DisabledWithReason({ reason, children }: { reason: string; children: ReactNode }): ReactNode {
  return (
    <div className="stack" style={{ gap: 4 }}>
      {children}
      <p className="hint row" style={{ gap: 6 }}>
        <Lock size={13} aria-hidden />
        {reason}
      </p>
    </div>
  );
}

export function PermissionStrip({
  cells,
  cls,
  mine,
}: {
  cells: FeatureDetail['cells'];
  cls: FeatureDetail['cls'];
  mine: string;
}): ReactNode {
  return (
    <Card>
      <h2>{t('strip.title')}</h2>
      <p className="mut sm" style={{ marginBottom: 12 }}>
        {t('strip.sub', { cls: cls.label })}
      </p>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0 }} className="stack">
        {cells.map((c) => (
          <li key={c.role} style={{ borderTop: '1px solid var(--line)', paddingTop: 8, opacity: c.role === mine ? 1 : 0.85 }}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <RoleChip label={c.role} />
              <span className="row" style={{ gap: 6 }}>
                {c.role === mine ? <Pill tone="teal">{t('strip.you')}</Pill> : null}
                <LevelPill level={c.level} />
              </span>
            </div>
            <p className="mut sm">{c.detail}</p>
          </li>
        ))}
      </ul>
    </Card>
  );
}
export function RecordedCard({ cls }: { cls: FeatureDetail['cls'] }): ReactNode {
  return (
    <Card>
      <h2 className="row" style={{ gap: 8 }}>
        <ShieldCheck size={18} aria-hidden />
        {t('recorded.title')}
      </h2>
      <dl className="stack" style={{ margin: 0 }}>
        <div>
          <dt className="lbl">{t('recorded.approves')}</dt>
          <dd style={{ margin: 0 }}>{cls.approver}</dd>
        </div>
        <div>
          <dt className="lbl">{t('recorded.audited')}</dt>
          <dd style={{ margin: 0 }}>{cls.audited}</dd>
        </div>
        <div>
          <dt className="lbl">{t('recorded.private')}</dt>
          <dd style={{ margin: 0 }}>{cls.privateRule}</dd>
        </div>
      </dl>
    </Card>
  );
}
export type { Level };
