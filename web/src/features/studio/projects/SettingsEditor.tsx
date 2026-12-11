import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { ProjectSettings } from '../../../../../shared/contract/projects.ts';
import { understand } from '../../../../../shared/settingsWords.ts';
import { Button } from '../../../ui/Button.tsx';
import { Icon } from '../../../ui/Icon.tsx';
import { Tabs } from '../../../ui/Tabs.tsx';
import { SettingsForm } from './SettingsForm.tsx';
import styles from './SettingsEditor.module.css';

type Line = { who: 'you' | 'studio'; text: string; changes?: string[] };
const HELLO =
  'Tell me about this project in your own words: what kind of records, which languages, what to fill in on each page, any date range, and whether to start by itself. I fill in the form as we go, and nothing is saved until you press Save.';
const EXAMPLE =
  'Parish registers in Latin and English. We need name, date of baptism, parish and register number. Dates between 1850 and 1920. Name is required. Start by itself.';

/** Project settings two ways: describe them in a chat, or fill in the form by hand. Both change the same draft, so you can switch at any time. */
export function SettingsEditor(p: {
  value: ProjectSettings;
  onChange: (next: ProjectSettings) => void;
  readOnly?: boolean;
  workflows: readonly { id: string; name: string }[];
  idBase: string;
}): ReactNode {
  const [view, setView] = useState<'chat' | 'form'>('chat');
  if (p.readOnly) return <SettingsForm {...p} />;
  return (
    <div className={styles.editor}>
      <Tabs
        label="How to set up"
        idBase={`${p.idBase}-how`}
        value={view}
        onChange={(v) => setView(v === 'form' ? 'form' : 'chat')}
        items={[
          { id: 'chat', label: 'Describe it', icon: 'sparkle' },
          { id: 'form', label: 'Fill in by hand', icon: 'edit' },
        ]}
      />
      <div role="tabpanel" aria-labelledby={`${p.idBase}-how-tab-${view}`}>
        {view === 'chat' ? <SetupChat {...p} onReview={() => setView('form')} /> : <SettingsForm {...p} />}
      </div>
    </div>
  );
}

function SetupChat({
  value,
  onChange,
  onReview,
  idBase,
}: {
  value: ProjectSettings;
  onChange: (next: ProjectSettings) => void;
  onReview: () => void;
  idBase: string;
}): ReactNode {
  const [lines, setLines] = useState<Line[]>([{ who: 'studio', text: HELLO }]);
  const [text, setText] = useState('');
  const log = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const el = log.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines]);
  const send = (words: string): void => {
    const said = words.trim();
    if (!said) return;
    const r = understand(said, value);
    onChange(r.settings);
    setLines((l) => [
      ...l,
      { who: 'you', text: said },
      r.said.length
        ? { who: 'studio', text: 'I set these in the form:', changes: r.said }
        : {
            who: 'studio',
            text: 'I did not find settings in that. Try naming the records, the languages, what you need on each page (for example "we need name, date and parish"), a date range, or "start by itself".',
          },
    ]);
    setText('');
  };
  const summary = [
    `${value.tags.length} ${value.tags.length === 1 ? 'tag' : 'tags'}`,
    `${value.rules.length} ${value.rules.length === 1 ? 'rule' : 'rules'}`,
    `${value.languages.length} ${value.languages.length === 1 ? 'language' : 'languages'}`,
    value.auto_start ? 'starts by itself' : 'started by hand',
  ].join(' · ');
  return (
    <div className={styles.chat}>
      <ol ref={log} className={styles.log} aria-label="Set-up conversation" aria-live="polite">
        {lines.map((l, i) => (
          <li key={i} className={l.who === 'you' ? styles.you : styles.studio}>
            {l.who === 'studio' ? <Icon name="sparkle" size={16} /> : null}
            <div>
              <p>{l.text}</p>
              {l.changes ? (
                <ul className={styles.changes}>
                  {l.changes.map((c) => (
                    <li key={c}>
                      <Icon name="check" size={14} />
                      {c}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </li>
        ))}
      </ol>
      {lines.length === 1 ? (
        <button type="button" className={styles.example} data-icon-scope="" onClick={() => send(EXAMPLE)}>
          <Icon name="sparkle" size={14} motion="pop" />
          Try an example: “{EXAMPLE}”
        </button>
      ) : null}
      <form
        className={styles.box}
        onSubmit={(e) => {
          e.preventDefault();
          send(text);
        }}
      >
        <label htmlFor={`${idBase}-describe`} className={styles.sr}>
          Describe the project
        </label>
        <textarea
          id={`${idBase}-describe`}
          rows={2}
          maxLength={1000}
          value={text}
          placeholder="For example: letters in Hindi and English; we need sender, date and place"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              send(text);
            }
          }}
        />
        <Button type="submit" disabled={!text.trim()}>
          Send
        </Button>
      </form>
      <div className={styles.foot}>
        <span>
          <b>So far:</b> {summary}
        </span>
        <Button variant="ghost" onClick={onReview}>
          Check it in the form
        </Button>
      </div>
      <p className={styles.note}>
        This reads your words by simple rules on this computer, with no AI and nothing made up. What it did not understand stays for the
        form.
      </p>
    </div>
  );
}
