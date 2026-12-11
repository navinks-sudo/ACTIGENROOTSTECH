import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { library, type FileOut } from '../../../../shared/contract/library.ts';
import type { DocPage } from '../../../../shared/contract/studio.ts';
import { longDate, sourceNote, splitLines } from '../../../../shared/recordText.ts';
import { call, contentUrl } from '../../api.ts';
import { Link } from '../../router.tsx';
import { useLevel, useMe } from '../../session.tsx';
import { StateView, useData, useToast } from '../../ui.tsx';
import { Button } from '../../ui/Button.tsx';
import { Chip } from '../../ui/Chip.tsx';
import { Icon } from '../../ui/Icon.tsx';
import { Tabs } from '../../ui/Tabs.tsx';
import { SampleTags } from '../roots/kit.tsx';
import { FileResults } from '../studio/files/FileResults.tsx';
import { FileTools } from '../studio/files/ToolCatalog.tsx';
import { AiLab } from './AiLab.tsx';
import { Census } from './Census.tsx';
import { CleanCopy } from './CleanCopy.tsx';
import { Compare, type Mark } from './Compare.tsx';
import { ExportDialog } from './ExportDialog.tsx';
import { PhotoPanels } from '../photos/PhotoDetails.tsx';
import { FoundPanel } from './FoundTabs.tsx';
import { PhotoWords } from './PhotoWords.tsx';
import { Scenes } from './Scenes.tsx';
import {
  BACK,
  CENSUS_TAB,
  FOUND,
  KIND_CHIP,
  TABS,
  aboutRows,
  exampleFor,
  isCensus,
  mediaOf,
  mightBeAlive,
  variantOf,
  type PageRow,
  type TabId,
} from './model.ts';
import { POSTCARD } from './sample.ts';
import { useListen } from './useListen.ts';
import { SampleReading, WordsTab } from './WordsTab.tsx';
import { Workbench } from '../audio/Workbench.tsx';
import s from './Record.module.css';

/** The screen for one file of an Individual account: the file itself, what has been saved about it, and every way to correct, clean, listen to and export it. */
export function RecordPage({ id }: { id: string }): ReactNode {
  const q = useData(() => call(library.file, {}, { id }), id);
  return <StateView q={q}>{(d) => <Record key={d.file.id} file={d.file} pages={d.pages} steps={d.steps} reload={q.reload} />}</StateView>;
}

const SAY = /\[\?(.*?)\?\]/g;

function Record({
  file,
  pages,
  steps,
  reload,
}: {
  file: FileOut;
  pages: readonly PageRow[];
  steps: readonly DocPage[];
  reload: () => void;
}): ReactNode {
  const me = useMe();
  const level = useLevel();
  const toast = useToast();
  const variant = variantOf(file);
  const example = exampleFor(file);
  const postcard = example === 'postcard' && variant === 'paper';
  const [tab, setTab] = useState<TabId>('words');
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);
  const [cleaned, setCleaned] = useState<{ url: string; label: string } | null>(null);
  // the cleaned copy kept beside the original (Module 3, simple view)
  const [kept, setKept] = useState<{ url: string; label: string } | null>(null);
  const showKept = useCallback((url: string | null, label: string) => setKept(url ? { url, label } : null), []);
  const run = level(14);

  const edit = level(37);
  const canEdit = edit === 'Full' || edit === 'Limited';
  const exp = level(151);
  const canExport = exp === 'Full' || exp === 'Limited' || exp === 'Request approval';
  const media = mediaOf(file);
  const title = file.name.replace(/\.[a-z0-9]{2,5}$/i, '');

  const row = pages.find((p) => p.page === page) ?? null;
  const step = steps.find((p) => p.page === page);
  // words the run took from the file itself are machine-made until a person checks them
  const machine = step?.source === 'file_text' && row !== null && row.state === 'draft';
  const readLines = postcard ? POSTCARD.lines.map((l) => l.text) : splitLines(row?.text ?? '').map((l) => l.text.replace(SAY, '$1'));
  const listen = useListen(readLines);
  // A tape or a film: where it is now, so the transcript can follow it, and a way to jump to a time.
  const player = useRef<HTMLMediaElement | null>(null);
  const timed = media === 'audio' || media === 'video';
  const [time, setTime] = useState<number | null>(null);
  useEffect(() => {
    const el = player.current;
    if (!el) return;
    const now = (): void => setTime(el.currentTime);
    const on = ['timeupdate', 'seeked', 'loadedmetadata'] as const;
    on.forEach((e) => el.addEventListener(e, now));
    return () => on.forEach((e) => el.removeEventListener(e, now));
  }, [file.id]);
  const seek = (seconds: number): void => {
    const el = player.current;
    if (!el) return;
    el.currentTime = seconds;
    void el.play().catch(() => undefined);
  };

  const base = TABS[variant].filter((t) => t.id === 'words' || t.id === 'scenes' || FOUND[variant][t.id]);
  const items = isCensus(file) ? [...base.slice(0, 1), CENSUS_TAB, ...base.slice(1)] : base;
  const shown = items.some((t) => t.id === tab) ? tab : 'words';

  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(sourceNote(file, me.spaceName));
      toast('Copied the source note.');
    } catch {
      toast('This browser would not copy. Open Export and copy it from there.');
    }
  };

  const marks: Mark[] = [];
  if (postcard && shown === 'words') {
    for (const u of POSTCARD.unsure) {
      const l = u.line >= 0 ? POSTCARD.lines[u.line] : undefined;
      marks.push(
        l
          ? { id: u.id, top: l.top, left: Math.max(l.left, l.right - 12), width: 12, height: 4.1, tone: 'unsure', label: 'Not sure' }
          : {
              id: u.id,
              top: POSTCARD.extra.top,
              left: POSTCARD.extra.left,
              width: POSTCARD.extra.right - POSTCARD.extra.left,
              height: 6,
              tone: 'unsure',
              label: 'Not sure',
            },
      );
    }
    const l = listen.speaking === null ? undefined : POSTCARD.lines[listen.speaking];
    if (l) marks.push({ id: 'say', top: l.top, left: l.left, width: l.right - l.left, height: 4.1, tone: 'line' });
  }

  const after = cleaned?.url ?? kept?.url ?? (postcard ? POSTCARD.after : null);
  const afterLabel = cleaned?.label ?? kept?.label ?? 'Cleaned (sample)';

  return (
    <div className={s.page}>
      <header className={s.head}>
        <nav className={s.crumb} aria-label="You are here">
          <Link to={BACK[variant]}>{me.spaceName}</Link>
          <Icon name="chev" size={14} />
          <span aria-current="page">{title}</span>
        </nav>
        <div className={s.between}>
          <h1 className={s.title}>{title}</h1>
          <div className={s.row}>
            <FileTools file={file} size="sm" />
            <Button variant="ghost" size="sm" icon="link" onClick={() => void copy()}>
              Copy source note
            </Button>
            {canExport ? (
              <Button variant="ghost" size="sm" icon="download" onClick={() => setExporting(true)}>
                Export
              </Button>
            ) : null}
            {listen.available ? (
              <Button
                variant="ghost"
                size="sm"
                icon={listen.speaking === null ? 'sound' : 'pause'}
                aria-pressed={listen.speaking !== null}
                onClick={listen.toggle}
              >
                {listen.speaking === null ? 'Listen' : 'Stop'}
              </Button>
            ) : null}
          </div>
        </div>
        <div className={s.row}>
          <Chip icon={variant === 'tape' ? 'mic' : variant === 'film' ? 'video' : variant === 'photo' ? 'image' : 'file'}>
            {KIND_CHIP[variant]}
          </Chip>
          <Chip icon="cal">Added {longDate(file.created)}</Chip>
          {pages.length > 0 ? (
            <Chip tone={pages.every((p) => p.state === 'checked') ? 'ok' : 'neutral'}>
              {pages.every((p) => p.state === 'checked') ? 'Checked' : 'Words saved'}
            </Chip>
          ) : null}
          {row !== null && !machine && !postcard ? <Chip icon="user">Typed by a person</Chip> : null}
          {mightBeAlive(file) ? (
            <Chip tone="amber" icon="eye">
              Might show someone alive
            </Chip>
          ) : null}
          {postcard ? (
            <>
              <Chip>{POSTCARD.language}</Chip>
              <Chip tone="teal">Read · {POSTCARD.agree}% agree</Chip>
              <SampleTags />
            </>
          ) : null}
        </div>
      </header>

      <div className={s.layout}>
        <div className={s.media}>
          <Original file={file} media={media} after={after} afterLabel={afterLabel} marks={marks} player={player} />
          {media === 'image' && after !== null ? (
            <p className={s.hint}>
              {cleaned
                ? 'Drag the handle to compare your original with the copy the AI lab made in this browser.'
                : kept
                  ? 'Drag the handle to compare your original with the cleaned copy.'
                  : 'Drag the handle to compare the original card with the cleaned copy. Marked words are ones the reader was not sure about. The cleaned copy is a prepared example.'}
            </p>
          ) : null}
          {step?.notCleaned ? <p className={s.hint}>Not cleaned: the original was used.</p> : null}
          {media === 'image' && (variant === 'paper' || variant === 'photo') ? (
            <CleanCopy file={file} page={page} photo={variant === 'photo'} canRun={run === 'Full'} onShow={showKept} />
          ) : null}
          {media === 'image' && (variant === 'paper' || variant === 'photo') ? (
            <AiLab file={file} onResult={(url, label) => setCleaned(url ? { url, label } : null)} />
          ) : null}
          {media === 'image' && variant === 'photo' ? (
            <PhotoWords file={file} onResult={(url, label) => setCleaned(url ? { url, label } : null)} onNotes={() => setTab('words')} />
          ) : null}
          {media === 'image' && variant === 'photo' ? <PhotoPanels file={file} /> : null}
        </div>

        <section className={s.found} aria-label="What ACTIGEN found">
          <h2 className={s.foundTitle}>What ACTIGEN found</h2>
          <div className={s.tabsWrap}>
            <Tabs
              items={items}
              value={shown}
              onChange={(t) => setTab(items.find((i) => i.id === t)?.id ?? 'words')}
              label="What ACTIGEN found"
              idBase="rec"
            />
          </div>
          <div role="tabpanel" id={`rec-panel-${shown}`} aria-labelledby={`rec-tab-${shown}`} className={s.panelBody}>
            {shown === 'words' && timed ? (
              <>
                <Workbench file={file} view="simple" player={player} />
                {pages.some((p) => p.text.trim()) ? (
                  <details className={s.about}>
                    <summary>Words typed earlier on this file</summary>
                    <WordsTab
                      file={file}
                      variant={variant}
                      pages={pages}
                      page={Math.min(page, Math.max(file.pages, 1))}
                      onPage={setPage}
                      canEdit={canEdit}
                      canCheck={canEdit}
                      reload={reload}
                      speaking={null}
                      word={null}
                      time={time}
                      onSeek={seek}
                    />
                  </details>
                ) : null}
              </>
            ) : shown === 'words' ? (
              <>
                {postcard ? <SampleReading speaking={listen.speaking} word={listen.word} /> : null}
                {postcard ? <h3 className={s.sub}>Words saved for this file</h3> : null}
                {machine ? (
                  <p className={s.aiDraft} role="note">
                    <b>AI draft, please check.</b> These words were taken by the machine from the text inside the file. Nobody has checked
                    them yet.
                  </p>
                ) : null}
                <WordsTab
                  file={file}
                  variant={variant}
                  pages={pages}
                  page={Math.min(page, Math.max(file.pages, 1))}
                  onPage={setPage}
                  canEdit={canEdit}
                  canCheck={canEdit}
                  reload={reload}
                  speaking={postcard ? null : listen.speaking}
                  word={postcard ? null : listen.word}
                  time={timed ? time : null}
                  onSeek={timed && (variant === 'tape' || variant === 'film') ? seek : null}
                />
              </>
            ) : shown === 'scenes' ? (
              <Scenes pages={pages} time={time} onSeek={seek} />
            ) : shown === 'census' ? (
              <Census pages={pages} sample={example !== null} onWords={() => setTab('words')} />
            ) : (
              <FoundPanel file={file} variant={variant} tab={shown} example={example} pages={pages} />
            )}
          </div>
          <FileResults fileId={file.id} />
          <details className={s.about}>
            <summary>About this file</summary>
            <dl className={s.facts}>
              {aboutRows(file).map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </details>
        </section>
      </div>
      {canExport ? (
        <ExportDialog file={file} open={exporting} onClose={() => setExporting(false)} asks={exp === 'Request approval'} />
      ) : null}
    </div>
  );
}

function Original({
  file,
  media,
  after,
  afterLabel,
  marks,
  player,
}: {
  file: FileOut;
  player: { current: HTMLMediaElement | null };
  media: ReturnType<typeof mediaOf>;
  after: string | null;
  afterLabel: string;
  marks: readonly Mark[];
}): ReactNode {
  const src = contentUrl(file.id);
  if (media === 'image') return <Compare before={src} after={after} alt={file.name} afterLabel={afterLabel} marks={marks} />;
  if (media === 'audio')
    return (
      <figure className={s.player}>
        <Icon name="wave" size={28} />
        <audio ref={(el) => void (player.current = el)} controls preload="metadata" src={src} aria-label={`The recording ${file.name}`} />
        <figcaption className={s.small}>The original recording, exactly as it was added.</figcaption>
      </figure>
    );
  if (media === 'video')
    return (
      <figure className={s.player}>
        <video ref={(el) => void (player.current = el)} controls preload="metadata" src={src} aria-label={`The film ${file.name}`} />
        <figcaption className={s.small}>The original film, exactly as it was added.</figcaption>
      </figure>
    );
  return (
    <div className={s.player}>
      <Icon name="file" size={32} />
      <p>This kind of file opens in its own tab.</p>
      <a className="btn btn--ghost" href={contentUrl(file.id)} target="_blank" rel="noreferrer">
        Open the original
      </a>
    </div>
  );
}
