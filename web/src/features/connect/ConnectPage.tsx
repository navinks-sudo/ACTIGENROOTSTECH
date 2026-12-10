import { useState, type ReactNode } from 'react';
import { people } from '../../../../shared/contract/people.ts';
import { call } from '../../api.ts';
import { Link } from '../../router.tsx';
import { ErrorState, msg, useData } from '../../ui.tsx';
import { Button, type ButtonState } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { Collection, type Column } from '../../ui/Collection.tsx';
import { CollectionCard, CollectionThumb } from '../../ui/CollectionParts.tsx';
import { Icon, type IconName } from '../../ui/Icon.tsx';
import { NotConnected } from '../../ui/NotConnected.tsx';
import { PageHeader } from '../../ui/PageHeader.tsx';
import { Tabs, type TabItem } from '../../ui/Tabs.tsx';
import { useAccess } from '../roots/access.ts';
import { Denied, RootsNav, SampleStrip, pageById } from '../roots/kit.tsx';
import k from '../roots/Roots.module.css';
import c from './Connect.module.css';

const page = pageById('connect');
const TABS: readonly (TabItem & { tools: readonly number[] })[] = [
  { id: 'ai', label: 'Connect your AI', icon: 'flow', tools: [160] },
  { id: 'share', label: 'Export and share', icon: 'share', tools: [137, 142, 151] },
];

interface Way {
  id: string;
  name: string;
  icon: IconName;
  about: string;
  /** What state it is in, in plain words. */
  state: 'works' | 'page' | 'no';
  why: string;
}
const WAYS: readonly Way[] = [
  {
    id: 'tree',
    name: 'Family tree file (GEDCOM)',
    icon: 'tree',
    about: 'The tree, with its sources, for other family history programs.',
    state: 'works',
    why: '',
  },
  { id: 'all', name: 'Everything (one archive)', icon: 'archive', about: 'The whole archive in one go.', state: 'page', why: '' },
  { id: 'pdf', name: 'PDF or archive PDF', icon: 'file', about: 'Archive-grade copies.', state: 'no', why: 'Not built yet.' },
  { id: 'word', name: 'Word', icon: 'edit', about: 'Editable, with the page layout kept.', state: 'no', why: 'Not built yet.' },
  { id: 'sheet', name: 'Excel or CSV', icon: 'list', about: 'Registers and census rows.', state: 'no', why: 'Not built yet.' },
  { id: 'film', name: 'MP4 film', icon: 'video', about: 'Films and story reels.', state: 'no', why: 'No film is made here yet.' },
  { id: 'audio', name: 'MP3 audio', icon: 'sound', about: 'Tapes and podcasts.', state: 'no', why: 'Not built yet.' },
  { id: 'iiif', name: 'Library format (IIIF)', icon: 'book', about: 'For libraries and archives.', state: 'no', why: 'Not built yet.' },
];
const SEND: readonly { id: string; name: string; icon: IconName }[] = [
  { id: 'msg', name: 'Messaging app', icon: 'send' },
  { id: 'soc', name: 'Social site', icon: 'share' },
  { id: 'mail', name: 'Email', icon: 'mail' },
  { id: 'cloud', name: 'Cloud drive', icon: 'folder' },
  { id: 'gen', name: 'Family history sites', icon: 'tree' },
  { id: 'ai', name: 'My AI assistant', icon: 'flow' },
  { id: 'print', name: 'Print a book', icon: 'book' },
  { id: 'web', name: 'Embed on a website', icon: 'globe' },
  { id: 'qr', name: 'QR code', icon: 'qr' },
  { id: 'day', name: '“On this day” email', icon: 'cal' },
];

const CHAT: readonly { who: 'you' | 'tool' | 'ai'; text: string }[] = [
  { who: 'you', text: 'What did my grandfather say about the family store?' },
  { who: 'tool', text: 'Searched the archive and read one tape.' },
  {
    who: 'ai',
    text: 'Edward said his mother ran the counter and his father did the deliveries with a horse called Captain. Sources: Edward’s tape, 1987, at 1:35; The family store, 1913.',
  },
  { who: 'you', text: 'Add a note that Captain was their horse.' },
  { who: 'tool', text: 'Asked permission first: “Add notes” is off for this assistant.' },
];

function Ai(): ReactNode {
  return (
    <div className={c.two}>
      <section className={k.panel} aria-labelledby="ai-what">
        <div className={k.between}>
          <h2 id="ai-what">Use your archive from an AI assistant</h2>
          <Chip tone="amber">Preview</Chip>
        </div>
        <p>
          You would add ACTIGEN to your assistant as a connector. Answers keep their sources, and you choose what the assistant may do.
          Nothing from your archive trains anyone’s AI.
        </p>
        <h3>What you would choose for each assistant</h3>
        <ul className={c.perms}>
          <li>
            <Chip tone="ok">On by default</Chip> Read records and tapes
          </li>
          <li>
            <Chip>Off by default</Chip> Add notes
          </li>
          <li>
            <Chip>Off by default</Chip> Add people to the tree
          </li>
        </ul>
        <NotConnected title="Connecting an assistant: not connected">
          No connector is published yet, so there is no address to add and nothing to sign in to. This page shows how it would work.
        </NotConnected>
        <NotConnected title="Your own AI key: not connected">
          Bringing your own key, so heavy use is billed to your own account, is not built yet. No key is asked for here.
        </NotConnected>
      </section>
      <section className={k.panel} aria-labelledby="ai-chat">
        <div className={k.between}>
          <h2 id="ai-chat">What it would look like</h2>
          <Chip tone="ok" icon="link">
            Answers keep their sources
          </Chip>
        </div>
        <SampleStrip>A prepared example conversation about a made-up family.</SampleStrip>
        <ol className={c.chat} aria-label="Example conversation">
          {CHAT.map((m) => (
            <li key={m.text} className={c[m.who]}>
              {m.text}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

function TreeFile(): ReactNode {
  const [state, setState] = useState<ButtonState>('idle');
  const [said, setSaid] = useState<string | null>(null);
  const [bad, setBad] = useState<string | null>(null);
  const go = async (): Promise<void> => {
    setState('loading');
    setBad(null);
    try {
      const r = await call(people.gedcom, { living: '0' });
      const url = URL.createObjectURL(new Blob([r.text], { type: 'text/plain' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'family-tree.ged';
      a.click();
      URL.revokeObjectURL(url);
      setSaid(`${r.people} people saved. ${r.leftOut} left out because they may be alive.`);
      setState('success');
      window.setTimeout(() => setState('idle'), 1500);
    } catch (e) {
      setBad(msg(e));
      setState('idle');
    }
  };
  return (
    <span className={k.row}>
      <Button size="sm" icon="download" state={state} onClick={() => void go()}>
        Download the tree file
      </Button>
      {said ? (
        <span role="status" className={k.small}>
          {said}
        </span>
      ) : null}
      {bad ? (
        <span role="alert" className={k.error}>
          {bad}
        </span>
      ) : null}
    </span>
  );
}

function Privacy(): ReactNode {
  const q = useData(() => call(people.tree, undefined), 'connect-tree');
  const hidden = (q.data?.people ?? []).filter((x) => x.masked).length;
  return (
    <section className={k.panel} aria-labelledby="pv-title">
      <div className={k.between}>
        <h2 id="pv-title">Privacy check, before anything leaves</h2>
        <Chip tone="ok" icon="shield">
          Always on
        </Chip>
      </div>
      <ul className={c.perms}>
        <li>
          <Icon name="check" size={15} />{' '}
          {q.status === 'ready'
            ? `${hidden} ${hidden === 1 ? 'person who may be alive is' : 'people who may be alive are'} hidden from the tree file`
            : 'Counting people who may be alive…'}{' '}
          <Chip tone="ok">Yours</Chip>
        </li>
        <li>
          <Icon name="check" size={15} /> Every AI picture or film keeps its “AI imagined” label
        </li>
        <li>
          <Icon name="check" size={15} /> Your original files are never changed
        </li>
      </ul>
      <NotConnected title="Content Credentials: not connected">Signed proof of where a picture came from is not attached yet.</NotConnected>
    </section>
  );
}

function ShareTab({ may }: { may: (n: number) => boolean }): ReactNode {
  const ways = WAYS.filter((w) => (w.id === 'tree' ? may(137) : w.id === 'all' ? may(151) : may(151) || may(137)));
  const cols: readonly Column<Way>[] = [
    {
      id: 'n',
      header: 'Format',
      cell: (w) => (
        <span className={k.row}>
          <Icon name={w.icon} size={16} />
          <b>{w.name}</b>
        </span>
      ),
      sortValue: (w) => w.name,
      sortWords: ['A to Z', 'Z to A'],
    },
    { id: 'a', header: 'What it is', cell: (w) => w.about, phoneHidden: true },
    {
      id: 's',
      header: 'What you can do',
      cell: (w) =>
        w.state === 'works' ? (
          <TreeFile />
        ) : w.state === 'page' ? (
          <Link to="/app/export">Open Export everything</Link>
        ) : (
          <Chip tone="amber">Not connected · {w.why}</Chip>
        ),
    },
  ];
  const dests: readonly Column<(typeof SEND)[number]>[] = [
    {
      id: 'n',
      header: 'Send to',
      cell: (d) => (
        <span className={k.row}>
          <Icon name={d.icon} size={16} />
          <b>{d.name}</b>
        </span>
      ),
      sortValue: (d) => d.name,
      sortWords: ['A to Z', 'Z to A'],
    },
    { id: 's', header: 'Status', cell: () => <Chip tone="amber">Not connected</Chip> },
  ];
  return (
    <div className={k.stack}>
      <section className={k.panel} aria-labelledby="ex-title">
        <div className={k.between}>
          <h2 id="ex-title">Export</h2>
          <Chip tone="ok" icon="download">
            Your data, any time
          </Chip>
        </div>
        <Collection<Way>
          id="connect-export"
          label="Export formats"
          items={ways}
          defaultView="table"
          mirrorUrl={false}
          getKey={(w) => w.id}
          getLabel={(w) => w.name}
          columns={cols}
          renderCard={(w) => (
            <CollectionCard title={w.name} icon={w.icon} facts={[w.about, w.state === 'no' ? `Not connected · ${w.why}` : 'Available']} />
          )}
          renderThumb={(w) => <CollectionThumb caption={w.name} icon={w.icon} />}
        />
      </section>
      <section className={k.panel} aria-labelledby="sh-title">
        <h2 id="sh-title">Share</h2>
        <p>Family links, who can view or edit, and when a link ends are set on the Sharing page.</p>
        <p>
          <Link to="/app/share">Open Sharing</Link>
        </p>
        <Collection<(typeof SEND)[number]>
          id="connect-send"
          label="Send to"
          items={SEND}
          defaultView="table"
          mirrorUrl={false}
          getKey={(d) => d.id}
          getLabel={(d) => d.name}
          columns={dests}
          renderCard={(d) => <CollectionCard title={d.name} icon={d.icon} facts={['Not connected']} />}
          renderThumb={(d) => <CollectionThumb caption={d.name} icon={d.icon} />}
        />
        <NotConnected title="Sending to other places: not connected">
          Nothing leaves your space unless you choose it, and no outside account is connected yet.
        </NotConnected>
      </section>
      <Privacy />
    </div>
  );
}

/** Connect and share: your tree file and exports, and how an AI assistant could use your archive. */
export function ConnectPage(): ReactNode {
  const { loading, error, reload, may, pages } = useAccess();
  const [tab, setTab] = useState('share');
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading) return <PageHeader title="Connect and share" sub="Opening" />;
  const items = TABS.filter((x) => x.tools.some(may));
  if (!items.length) return <Denied page={page} />;
  const shown = items.some((x) => x.id === tab) ? tab : (items[0]?.id ?? 'share');
  return (
    <div className={k.stack}>
      <PageHeader
        title="Connect and share"
        sub="Use your archive from an AI assistant, and export or share anything, with privacy checks built in."
      />
      <Tabs items={items} value={shown} onChange={setTab} label="Connect and share views" idBase="cn" />
      <div role="tabpanel" aria-labelledby={`cn-tab-${shown}`}>
        {shown === 'ai' ? <Ai /> : <ShareTab may={may} />}
      </div>
      <RootsNav current="connect" pages={pages} />
    </div>
  );
}
