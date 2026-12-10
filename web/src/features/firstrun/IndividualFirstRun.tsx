import { useState, type ReactNode } from 'react';
import { admin } from '../../../../shared/contract/admin.ts';
import { library } from '../../../../shared/contract/library.ts';
import { call } from '../../api.ts';
import { Link, navigate } from '../../router.tsx';
import { useMe } from '../../session.tsx';
import { Switch, msg, useData } from '../../ui.tsx';
import { Button } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { NotConnected } from '../../ui/NotConnected.tsx';
import styles from './FirstRun.module.css';

/** The first ten minutes for an Individual account (S3-02): three steps that each open a real screen, and what is already set for you. It can be skipped. */
export function IndividualFirstRun(): ReactNode {
  const me = useMe();
  const q = useData(async () => {
    const [privacy, files] = await Promise.all([
      call(admin.privacy).catch(() => null),
      call(library.files, { limit: 1, offset: 0 }).catch(() => null),
    ]);
    return { privacy, total: files?.total ?? null };
  }, 'first-run');
  const [failed, setFailed] = useState<string | null>(null);
  const privacy = q.data?.privacy ?? null;
  const total = q.data?.total ?? 0;
  const hidden = privacy !== null && privacy.roles.every((r) => privacy.hideFrom.includes(r));
  const mayChange = (me.platform['privacy.rules'] ?? 'Hidden') === 'Full';
  const setHidden = async (on: boolean): Promise<void> => {
    if (!privacy) return;
    setFailed(null);
    try {
      await call(admin.setPrivacy, { hideFrom: on ? privacy.roles : [] });
      q.reload();
    } catch (e) {
      setFailed(msg(e));
    }
  };
  return (
    <div className="fr" style={{ minHeight: '100dvh' }}>
      <main id="main" className={styles.page}>
        <div className={styles.wrap}>
          <header>
            <span className={styles.eyebrow}>First run</span>
            <h1>Your first ten minutes</h1>
            <p className={styles.lead}>
              A short guide that can be skipped. Each step is one screen, no more. It ends with something already in your library.
            </p>
          </header>
          <section className={styles.card} aria-label="Your first steps">
            <div className={`${styles.step} ${total > 0 ? styles.done : ''}`}>
              <span className={styles.num} aria-hidden>
                {total > 0 ? '✓' : '1'}
              </span>
              <h2>Add your first thing</h2>
              <p>
                A photo, a letter, a tape.{' '}
                {total > 0 ? `You already have ${total} in your library.` : 'Your original is kept and never changed.'}
              </p>
              <div className={styles.row}>
                <Button icon="plus" onClick={() => navigate('/app/add')}>
                  Add your first thing
                </Button>
              </div>
            </div>
            <div className={styles.step}>
              <span className={styles.num} aria-hidden>
                2
              </span>
              <h2>Watch it work</h2>
              <p>Live progress, then the reading, then you tick what is right.</p>
              {me.engine.connected ? null : (
                <NotConnected title="Reading: not connected">
                  Nothing is read yet. Your file is saved and the original is never changed. You can type what a page says yourself.
                </NotConnected>
              )}
              <div className={styles.row}>
                <Link to="/app/files" className="btn">
                  See my files
                </Link>
              </div>
            </div>
            <div className={styles.step}>
              <span className={styles.num} aria-hidden>
                3
              </span>
              <h2>Choose your privacy</h2>
              <p>Hide people who may be alive. Face tools stay off until each person says yes.</p>
              {privacy ? (
                <Switch label="Hide people who may be alive" on={hidden} disabled={!mayChange} onChange={(on) => void setHidden(on)} />
              ) : null}
              {failed ? (
                <p className={styles.error} role="alert">
                  {failed}
                </p>
              ) : null}
              <div className={styles.row}>
                <Link to="/app/space/who-can-look" className="btn">
                  Who can look
                </Link>
              </div>
            </div>
            <div className={styles.set}>
              <h3>Already set for you</h3>
              <div className={styles.chips}>
                {hidden ? <Chip tone="teal">Living people hidden</Chip> : null}
                <Chip tone="teal">Face tools off</Chip>
                <Chip tone="teal">Originals kept</Chip>
              </div>
            </div>
          </section>
          <div className={styles.go}>
            <Button onClick={() => navigate('/app/home')}>Continue to Home</Button>
            <Button variant="ghost" onClick={() => navigate('/app/home')}>
              Skip for now
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}
