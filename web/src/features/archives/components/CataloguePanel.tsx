import { useEffect, useId, useState, type ReactNode, type SyntheticEvent } from 'react';
import { FIELD_LABELS, type CatalogueRecord, type RecordFields, type WallItem } from '../../../../../shared/contract/archive.ts';
import { Button } from '../../../ui/Button.tsx';
import { Card } from '../../../ui/Card.tsx';
import { Chip, type ChipProps } from '../../../ui/Chip.tsx';
import { cssVars } from '../../../ui/cssVars.ts';
import styles from './CataloguePanel.module.css';

export interface CataloguePanelProps {
  item: WallItem;
  /** The newest record for this item, or null when it has none yet. */
  record: CatalogueRecord | null;
  can: { correct: boolean; approve: boolean };
  meId: string;
  /** The record on show belongs to the item before this one and the new one is still arriving. */
  stale: boolean;
  onSave: (fields: RecordFields) => Promise<void>;
  onAccept: () => Promise<void>;
  /** Why a call failed, in plain words, or null. Shown above the buttons. */
  problem: string | null;
}
const BLANK: RecordFields = { title: '', date: '', creator: '', extent: '', rights: '', reference: '' };

/** The chip says who made the fields. "AI draft" appears only when an AI engine made them, which no engine does in this build. */
function chipFor(record: CatalogueRecord | null): Pick<ChipProps, 'tone' | 'icon'> & { text: string } {
  if (!record) return { tone: 'neutral', text: 'No record yet' };
  if (record.state === 'accepted') return { tone: 'ok', icon: 'check', text: `Accepted by ${record.decidedBy ?? 'a checker'}` };
  if (record.source === 'engine') return { tone: 'teal', icon: 'sparkle', text: 'AI draft' };
  return { tone: 'amber', text: `Draft by ${record.by}` };
}

/** One catalogue record: six fields, who made them, and the two things a person can do. When the item changes the fields fade in one after another. */
export function CataloguePanel({ item, record, can, meId, stale, onSave, onAccept, problem }: CataloguePanelProps): ReactNode {
  const uid = useId();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<RecordFields>(BLANK);
  const [pending, setPending] = useState<'save' | 'accept' | null>(null);
  useEffect(() => setEditing(false), [item.id]);
  const chip = chipFor(record);
  const accepted = record?.state === 'accepted';
  const own = record?.byId === meId;
  const edit = (): void => {
    setForm(record?.fields ?? BLANK);
    setEditing(true);
  };
  const submit = async (e: SyntheticEvent): Promise<void> => {
    e.preventDefault();
    setPending('save');
    try {
      await onSave(form);
      setEditing(false);
    } finally {
      setPending(null);
    }
  };
  const accept = async (): Promise<void> => {
    setPending('accept');
    try {
      await onAccept();
    } finally {
      setPending(null);
    }
  };
  return (
    <Card as="section" className={styles.panel}>
      <div data-state={accepted ? 'accepted' : (record?.state ?? 'none')} aria-busy={stale}>
        <header className={styles.head}>
          <h2 className={styles.h2}>Catalogue record</h2>
          <span key={chip.text} className={styles.chip}>
            <Chip tone={chip.tone} {...(chip.icon ? { icon: chip.icon } : {})}>
              {chip.text}
            </Chip>
          </span>
        </header>
        {editing ? (
          <form className={styles.form} onSubmit={(e) => void submit(e)}>
            {FIELD_LABELS.map(([key, label]) => (
              <label key={key} htmlFor={`${uid}-${key}`} className={styles.field}>
                <span>{label}</span>
                <input
                  id={`${uid}-${key}`}
                  value={form[key]}
                  maxLength={key === 'title' || key === 'rights' ? 300 : 120}
                  onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                  required={key === 'title' || key === 'reference'}
                />
              </label>
            ))}
            <div className={styles.actions}>
              <Button type="submit" state={pending === 'save' ? 'loading' : 'idle'}>
                Save as draft
              </Button>
              <Button variant="ghost" onClick={() => setEditing(false)}>
                Cancel
              </Button>
            </div>
          </form>
        ) : (
          <dl className={styles.fields} key={item.id} data-stale={stale || undefined}>
            {FIELD_LABELS.map(([key, label], q) => (
              <div key={key} className={styles.fld} style={cssVars({ '--q': q })}>
                <dt>{label}</dt>
                <dd>{record?.fields[key] || 'Not set yet'}</dd>
              </div>
            ))}
          </dl>
        )}
        {problem ? (
          <p className={styles.problem} role="alert">
            {problem}
          </p>
        ) : null}
        {!editing ? (
          <div className={styles.actions}>
            {record && can.approve ? (
              <Button
                icon={accepted ? 'check' : undefined}
                iconMotion="draw"
                state={pending === 'accept' ? 'loading' : 'idle'}
                disabled={accepted || own || stale}
                aria-describedby={own && !accepted ? 'accept-note' : undefined}
                onClick={() => void accept()}
              >
                {accepted ? 'Accepted' : 'Accept all'}
              </Button>
            ) : null}
            {can.correct ? (
              <Button variant="ghost" onClick={edit} disabled={stale}>
                {record ? 'Edit fields' : 'Start a record'}
              </Button>
            ) : null}
          </div>
        ) : null}
        <p className={styles.note} id="accept-note">
          {!record
            ? 'Nothing has been written for this item yet.'
            : own && !accepted
              ? 'You made the last change, so a second person accepts it.'
              : record.source === 'engine'
                ? 'Fields from the file. Edit before it goes to your catalogue system.'
                : `Filled in by ${record.by}. Check them, then accept. Edit before it goes to your catalogue system.`}
        </p>
      </div>
    </Card>
  );
}
