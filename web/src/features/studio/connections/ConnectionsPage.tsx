import type { ReactNode } from 'react';
import { admin } from '../../../../../shared/contract/admin.ts';
import { call } from '../../../api.ts';
import { Link } from '../../../router.tsx';
import { useMe } from '../../../session.tsx';
import { Icon, type IconName } from '../../../ui/Icon.tsx';
import { Reveal } from '../../../motion/Reveal.tsx';
import { staggerDelay } from '../../../motion/tokens.ts';
import { useCrumb } from '../context.tsx';
import { useResource } from '../hooks.ts';
import { ToolLinks } from '../files/ToolCatalog.tsx';
import { Closed } from '../kit/Closed.tsx';
import { PageHeader } from '../kit/PageHeader.tsx';
import { Panel } from '../kit/Panel.tsx';
import { StatusWord, type Word } from '../kit/StatusWord.tsx';
import kit from '../kit/kit.module.css';
import layout from '../kit/layout.module.css';

interface Line {
  id: string;
  icon: IconName;
  title: string;
  words: string;
  word: Word;
  /** A page that explains or manages it, when there is one that works. */
  to?: string;
  toLabel?: string;
}

/** S5-27: what this workspace is connected to. Each line says Working, Preview or Not connected and why. Nothing here collects a key or a password: there is no safe place to keep one yet. */
export function ConnectionsPage(): ReactNode {
  useCrumb('Connections');
  const me = useMe();
  const mayPage = me.platform['roles.manage'] !== undefined && me.platform['roles.manage'] !== 'Hidden';
  const mayKeys = me.platform['apikeys.manage'] !== undefined && me.platform['apikeys.manage'] !== 'Hidden';
  const keys = useResource(() => (mayKeys ? call(admin.keys, {}) : Promise.resolve(null)), 'studio-connections-keys');
  const active = keys.data ? keys.data.keys.filter((k) => !k.revoked).length : 0;
  const systems: Line[] = [
    {
      id: 'engine',
      icon: 'cpu',
      title: 'Reading engine',
      words: me.engine.connected
        ? `Reads pages and finds words${me.engine.name ? ` (${me.engine.name})` : ''}.`
        : 'Reads pages, repairs pictures and finds words. None is switched on for this workspace yet, so reading and repair runs wait and nothing is made up.',
      word: me.engine.connected ? 'Working' : 'Not connected',
    },
    {
      id: 'scan',
      icon: 'shield',
      title: 'Virus check on uploads',
      words: me.scanner.available
        ? 'Every file is checked before it is kept.'
        : 'Files are kept without a virus check until a scanner is set up.',
      word: me.scanner.available ? 'Working' : 'Not connected',
    },
    {
      id: 'keys',
      icon: 'key',
      title: 'Access keys for your own systems',
      words: mayKeys
        ? `${active} ${active === 1 ? 'key is' : 'keys are'} in use. Keys let another system read or add files.`
        : 'Keys let another system read or add files. Only an Admin manages them.',
      word: mayKeys ? 'Working' : 'Preview',
      ...(mayKeys ? { to: '/admin/api-keys', toLabel: 'Manage keys' } : {}),
    },
    {
      id: 'catalogue',
      icon: 'archive',
      title: 'Catalogue system',
      words: 'Send finished records to a catalogue by file or web address. Not built yet.',
      word: 'Not connected',
    },
    { id: 'folder', icon: 'folder', title: 'Cloud folder', words: 'Watch a folder for new scans. Not built yet.', word: 'Not connected' },
    {
      id: 'sso',
      icon: 'link',
      title: 'Single sign-on',
      words: 'Staff sign in with your organisation. The owner has to register ACTIGEN with the sign-in provider first.',
      word: 'Not connected',
    },
    {
      id: 'hook',
      icon: 'globe',
      title: 'Web address for results',
      words: 'Tell your system when a file is ready. Not built yet.',
      word: 'Not connected',
    },
  ];
  const own: Line[] = [
    {
      id: 'brand',
      icon: 'image',
      title: 'Your own brand',
      words: 'Show your logo and name on shared pages. Uploading a logo is not built yet.',
      word: 'Not connected',
      to: '/studio/tools/158',
      toLabel: 'See the preview',
    },
    {
      id: 'ai',
      icon: 'sparkle',
      title: 'Use your own AI service',
      words:
        'Your files would go only to the service you choose. Not switched on: choosing a service needs the engine to be connected first.',
      word: 'Not connected',
      to: '/studio/tools/160',
      toLabel: 'See the preview',
    },
    {
      id: 'aikey',
      icon: 'lock',
      title: 'Bring your own AI key',
      words: 'There is no safe place to keep a key yet, so this page does not ask for one. Never send a key by chat or e-mail.',
      word: 'Not connected',
      to: '/studio/tools/161',
      toLabel: 'See the preview',
    },
  ];
  if (!mayPage) return <Closed who="the Admin" />;
  const archive = me.accountType === 'archives';
  const now: [string, string, string][] = [
    ['Add files', '/studio/intake', 'Upload scans, photos, tapes and films. Each is kept and checked.'],
    ['Files', '/studio/files', 'Open any file, type or correct its words, crop and adjust it by hand.'],
    ['Review queue', '/studio/review', 'Approve, correct or send back what waits for a person.'],
    [archive ? 'Collections' : 'Projects', archive ? '/studio/collections' : '/studio/projects', 'Tag, sort and export finished records.'],
  ];
  const show = (l: Line, i: number): ReactNode => (
    <Reveal as="li" key={l.id} delay={staggerDelay(i)} className={layout.row}>
      <span className={layout.rowIcon}>
        <Icon name={l.icon} size={22} />
      </span>
      <span className={layout.rowText}>
        <b>{l.title}</b>
        <span>{l.words}</span>
      </span>
      <StatusWord word={l.word} />
      {l.to ? (
        <Link className={kit.link} to={l.to}>
          {l.toLabel}
        </Link>
      ) : (
        <span />
      )}
    </Reveal>
  );
  return (
    <div className={kit.page}>
      <PageHeader
        title="Connections and brand"
        sub="Admin only. What this workspace is connected to, and what is not."
        actions={
          <Link to="/studio/rules" className={kit.link}>
            Safety, privacy and sharing rules
          </Link>
        }
      />
      {me.engine.connected ? null : (
        <Panel title="Reading engine: not connected" aside={<StatusWord word="Not connected" />}>
          <p className={kit.mutInline}>
            There is no key to type in here. The reading engine runs on the ACTIGEN servers, and the team that runs ACTIGEN for{' '}
            {me.spaceName} switches it on for this workspace. Ask them to connect it. Nothing you add now is lost: when it is switched on,
            waiting runs can be started again from each batch.
          </p>
          <h3 className={layout.legend}>What works now, without it</h3>
          <ul className={layout.rows} aria-label="What works now">
            {now.map(([title, to, words], i) => (
              <Reveal as="li" key={to} delay={staggerDelay(i)} className={layout.row}>
                <span className={layout.rowIcon}>
                  <Icon name="check" size={20} />
                </span>
                <span className={layout.rowText}>
                  <b>{title}</b>
                  <span>{words}</span>
                </span>
                <StatusWord word="Working" />
                <Link className={kit.link} to={to}>
                  Open
                </Link>
              </Reveal>
            ))}
          </ul>
        </Panel>
      )}
      <div className={layout.two}>
        <Panel title="Connect your systems">
          <ul className={layout.rows} aria-label="Systems">
            {systems.map(show)}
          </ul>
        </Panel>
        <Panel title="Your own brand and AI">
          <ul className={layout.rows} aria-label="Brand and AI">
            {own.map(show)}
          </ul>
        </Panel>
      </div>
      <ToolLinks title="Set up" nos={[157, 158, 160, 161, 150]} />
      <p className={kit.mutInline}>If a connection fails, files still go in and the result waits. Nothing is lost.</p>
    </div>
  );
}
