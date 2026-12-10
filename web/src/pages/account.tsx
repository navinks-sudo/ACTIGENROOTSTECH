import { useState, type ReactNode } from 'react';
import { t } from '../messages.ts';
import { Link } from '../router.tsx';
import { useMe, useSession } from '../session.tsx';
import { Banner, Blade, Button, Card, PageHead, Pill } from '../ui.tsx';
import { ChangePassword, EnrolFlow } from './auth.tsx';

/** Settings: the person's own sign-in, and plain facts about what this installation can and cannot do. */
export function SettingsPage(): ReactNode {
  const me = useMe();
  const { refresh } = useSession();
  const [enrol, setEnrol] = useState(false);
  return (
    <div className="stack-lg">
      <PageHead title={t('nav.settings')} sub={t('settings.sub')} />
      <div className="cols">
        <div className="stack-lg">
          <Card>
            <h2>{t('settings.account')}</h2>
            <dl className="stack" style={{ margin: 0 }}>
              <div>
                <dt className="lbl">{t('field.name')}</dt>
                <dd style={{ margin: 0 }}>{me.name}</dd>
              </div>
              <div>
                <dt className="lbl">{t('field.email')}</dt>
                <dd style={{ margin: 0 }}>{me.email}</dd>
              </div>
              <div>
                <dt className="lbl">{t('settings.role')}</dt>
                <dd style={{ margin: 0 }}>{me.roleLabel}</dd>
              </div>
              <div>
                <dt className="lbl">{t('settings.space')}</dt>
                <dd style={{ margin: 0 }}>{me.spaceName}</dd>
              </div>
            </dl>
          </Card>
          <ChangePassword />
          <Card>
            <h2>{t('settings.mfa')}</h2>
            <div className="stack">
              <p>
                <Pill tone={me.mfa.enabled ? 'ok' : 'warn'}>{me.mfa.enabled ? t('settings.mfaOn') : t('settings.mfaOff')}</Pill>{' '}
                {me.mfa.required ? t('settings.mfaRequired') : ''}
              </p>
              {!me.mfa.enabled ? (
                <div>
                  <Button kind="primary" onClick={() => setEnrol(true)}>
                    {t('settings.mfaTurnOn')}
                  </Button>
                </div>
              ) : (
                <p className="hint">{t('settings.mfaFixed')}</p>
              )}
            </div>
          </Card>
        </div>
        <div className="stack-lg">
          <Card>
            <h2>{t('settings.thisBuild')}</h2>
            <div className="stack">
              <p>
                <Pill tone={me.engine.connected ? 'ok' : 'warn'}>
                  {me.engine.connected ? t('settings.engineOn') : t('settings.engineOff')}
                </Pill>
              </p>
              <p className="mut sm">{me.engine.connected ? '' : t('settings.engineWhy')}</p>
              <p>
                <Pill tone={me.scanner.available ? 'ok' : 'warn'}>
                  {me.scanner.available ? t('settings.scanOn', { name: me.scanner.name }) : t('settings.scanOff')}
                </Pill>
              </p>
              <p className="mut sm">{me.scanner.available ? '' : t('settings.scanWhy')}</p>
              <Banner tone="info">{t('settings.noOutside')}</Banner>
            </div>
          </Card>
          <Card>
            <h2>{t('settings.more')}</h2>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {me.nav.some((n) => n.key === 'admin.sessions') ? (
                <li>
                  <Link to="/admin/sessions">{t('admin.sessions')}</Link>
                </li>
              ) : null}
              {me.nav.some((n) => n.key === 'admin.privacy') ? (
                <li>
                  <Link to="/admin/privacy-rules">{t('admin.privacy')}</Link>
                </li>
              ) : null}
              <li>
                <Link to="/app/tools/151">{t('settings.export')}</Link>
              </li>
              <li>
                <Link to="/app/features">{t('nav.features')}</Link>
              </li>
            </ul>
          </Card>
        </div>
      </div>
      {enrol ? (
        <Blade title={t('enrol.title')} onClose={() => setEnrol(false)}>
          <EnrolFlow
            onCancel={() => setEnrol(false)}
            onDone={() => {
              setEnrol(false);
              void refresh();
            }}
          />
        </Blade>
      ) : null}
    </div>
  );
}
