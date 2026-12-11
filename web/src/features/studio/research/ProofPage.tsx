import { useState, type ReactNode } from 'react';
import { FIELDS, research, type ProofReport } from '../../../../../shared/contract/research.ts';
import { call } from '../../../api.ts';
import { Link, navigate, useRoute } from '../../../router.tsx';
import { useMe } from '../../../session.tsx';
import { Button } from '../../../ui/Button.tsx';
import { Chip } from '../../../ui/Chip.tsx';
import { Icon } from '../../../ui/Icon.tsx';
import { useCrumb } from '../context.tsx';
import { useResource } from '../hooks.ts';
import { PageHeader } from '../kit/PageHeader.tsx';
import { Panel } from '../kit/Panel.tsx';
import { Status } from '../kit/Status.tsx';
import { StatusWord } from '../kit/StatusWord.tsx';
import kit from '../kit/kit.module.css';
import { day, Field, KindChip, say, useSaveFile } from './common.tsx';
import styles from './research.module.css';

/** S5-23: a short written proof for one fact about one person. It starts from a fixed template made from the facts; a person edits it and a second person checks it. */
export function ProofPage({ params }: { params: Record<string, string> }): ReactNode {
  const id = params.id ?? '';
  const { query } = useRoute();
  const field = FIELDS.find((f) => f === query.get('field')) ?? 'Birth year';
  const q = useResource(() => call(research.proof, { field }, { id }), `proof-${id}-${field}`);
  useCrumb(
    'Proof report',
    q.data
      ? [
          { label: 'People', to: '/studio/people' },
          { label: q.data.person.name, to: `/studio/people/${q.data.person.id}/evidence` },
        ]
      : [{ label: 'People', to: '/studio/people' }],
  );
  return (
    <div className={kit.page}>
      <Status q={q} rows={6}>
        {(r) => <Report r={r} id={id} reload={q.reload} />}
      </Status>
    </div>
  );
}

function Report({ r, id, reload }: { r: ProofReport; id: string; reload: () => void }): ReactNode {
  const me = useMe();
  const save = useSaveFile();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState({ question: r.question, analysis: r.analysis, conclusion: r.conclusion });
  const [state, setState] = useState<'idle' | 'loading' | 'success'>('idle');
  const [problem, setProblem] = useState('');
  const start = (): void => {
    setText({ question: r.question, analysis: r.analysis, conclusion: r.conclusion });
    setEditing(true);
  };
  const submit = async (): Promise<void> => {
    setState('loading');
    setProblem('');
    try {
      await call(research.saveProof, { field: r.field, ...text }, { id });
      setState('success');
      window.setTimeout(() => {
        setState('idle');
        setEditing(false);
        reload();
      }, 500);
    } catch (e) {
      setProblem(say(e));
      setState('idle');
    }
  };
  const check = async (checked: boolean): Promise<void> => {
    setProblem('');
    try {
      await call(research.checkProof, { field: r.field, checked }, { id });
      reload();
    } catch (e) {
      setProblem(say(e));
    }
  };
  const get = (format: 'pdf' | 'docx'): Promise<void> =>
    save(`/api/research/people/${id}/proof/download?field=${encodeURIComponent(r.field)}&format=${format}`, `Proof report.${format}`);
  const edited = r.edited.question || r.edited.analysis || r.edited.conclusion;
  const mine = r.checkedBy !== null;
  return (
    <>
      <PageHeader
        title={`Proof report: ${r.person.name}, ${r.field.toLowerCase()}`}
        sub={
          <>
            {me.sample || r.person.sample ? <Chip tone="amber">Sample</Chip> : null} <StatusWord word="Working" />
          </>
        }
        actions={
          <>
            {r.may.edit ? (
              <Button variant="ghost" icon="edit" onClick={editing ? () => setEditing(false) : start}>
                {editing ? 'Stop editing' : 'Edit text'}
              </Button>
            ) : null}
            {r.may.download ? (
              <>
                <Button variant="ghost" icon="download" onClick={() => void get('pdf')}>
                  Download PDF
                </Button>
                <Button variant="ghost" icon="download" onClick={() => void get('docx')}>
                  Download Word
                </Button>
              </>
            ) : null}
          </>
        }
      />
      <div className={styles.inline}>
        <Field label="Which fact is this report about?">
          {(fid) => (
            <select
              id={fid}
              value={r.field}
              onChange={(e) => navigate(`/studio/people/${id}/proof?field=${encodeURIComponent(e.target.value)}`)}
            >
              {FIELDS.map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          )}
        </Field>
        <Link className={kit.link} to={`/studio/people/${id}/evidence`}>
          Back to the evidence
        </Link>
      </div>
      <div className={styles.cols}>
        <div className={styles.stack}>
          {editing ? (
            <Panel title="Edit the text">
              <form
                className={styles.form}
                onSubmit={(e) => {
                  e.preventDefault();
                  void submit();
                }}
              >
                <Field label="Question">
                  {(fid) => (
                    <textarea
                      id={fid}
                      rows={2}
                      maxLength={400}
                      value={text.question}
                      onChange={(e) => setText({ ...text, question: e.target.value })}
                    />
                  )}
                </Field>
                <Field label="Analysis" hint="The sources list below is made from the facts and cannot be typed over here.">
                  {(fid) => (
                    <textarea
                      id={fid}
                      rows={8}
                      maxLength={4000}
                      value={text.analysis}
                      onChange={(e) => setText({ ...text, analysis: e.target.value })}
                    />
                  )}
                </Field>
                <Field label="Conclusion">
                  {(fid) => (
                    <textarea
                      id={fid}
                      rows={3}
                      maxLength={1000}
                      value={text.conclusion}
                      onChange={(e) => setText({ ...text, conclusion: e.target.value })}
                    />
                  )}
                </Field>
                <div className={styles.buttons}>
                  <Button type="submit" state={state}>
                    Save my wording
                  </Button>
                  <Button variant="quiet" onClick={() => setEditing(false)}>
                    Cancel
                  </Button>
                </div>
                <p className={kit.mutInline}>Saving takes away any earlier check, because the text changed.</p>
              </form>
            </Panel>
          ) : (
            <article className={styles.paper} aria-label="Proof report">
              <h2>Question</h2>
              <p>{r.question}</p>
              <h2>Sources</h2>
              {r.sources.length === 0 ? (
                <p>No sources have been added for this fact yet.</p>
              ) : (
                <ul className={styles.sourceList}>
                  {r.sources.map((s) => (
                    <li key={s.letter}>
                      <span className={styles.letter} aria-hidden="true">
                        {s.letter}
                      </span>
                      <span className={styles.src}>
                        <b>
                          Source {s.letter}: {s.value}
                        </b>
                        <span>
                          {s.file ? s.file.name : s.fileHidden ? 'A file you may not see' : 'No file named'}
                          {s.cite ? `, ${s.cite}` : ''}
                        </span>
                        <span className={styles.chipsRow}>
                          <KindChip kind={s.kind} />
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <h2>Analysis</h2>
              <p>{r.analysis}</p>
              <h2>Conclusion</h2>
              <p>{r.conclusion}</p>
              <div className={styles.chipsRow} style={{ marginTop: 12 }}>
                <Chip tone={r.strength === 'Strong' ? 'ok' : r.strength === 'None' ? 'neutral' : 'amber'}>
                  Strength of sources: {r.strength.toLowerCase()}
                </Chip>
                <Chip tone="neutral">{edited ? `Edited by ${r.editedBy ?? 'a person'}` : 'Made from a template, edit before sharing'}</Chip>
                {r.checkedBy ? <Chip tone="ok">Checked by {r.checkedBy}</Chip> : null}
              </div>
            </article>
          )}
          {problem ? (
            <p className={styles.err} role="alert">
              {problem}
            </p>
          ) : null}
        </div>
        <aside className={styles.stack} aria-label="Checklist and sources">
          <Panel title="Proof checklist">
            <ul className={styles.checklist}>
              {r.checklist.map((c) => (
                <li key={c.id}>
                  <span className={styles.tick} data-ok={c.ok}>
                    {c.ok ? <Icon name="check" size={14} /> : null}
                  </span>
                  <span>
                    {c.label}
                    <span className={kit.cap}>{c.ok ? ': done' : ': not yet'}</span>
                  </span>
                </li>
              ))}
            </ul>
            {r.may.check ? (
              mine ? (
                <Button size="sm" variant="ghost" onClick={() => void check(false)}>
                  Take back my check
                </Button>
              ) : (
                <Button size="sm" onClick={() => void check(true)}>
                  Mark as checked by me
                </Button>
              )
            ) : (
              <p className={kit.mutInline}>A Checker, Operator or Admin ticks the last step.</p>
            )}
            <p className={kit.mutInline}>
              A second person must check it: not the one who last edited the text.{r.checkedAt ? ` Checked ${day(r.checkedAt)}.` : ''}
            </p>
          </Panel>
          <Panel title="How this was made">
            <p className={kit.mutInline}>
              The question, sources and first draft of the analysis come from the facts on the evidence page, by a fixed template. No AI
              wrote it. A person should read it and fix the wording before it is shared.
            </p>
          </Panel>
        </aside>
      </div>
    </>
  );
}
