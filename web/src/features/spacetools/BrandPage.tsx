import { useState, type ReactNode } from 'react';
import type { z } from 'zod';
import { LOGO_MAX_BYTES, accentProblem, spaceTools } from '../../../../shared/contract/spaceTools.ts';
import { call } from '../../api.ts';
import { useLevel } from '../../session.tsx';
import { Button } from '../../ui/Button.tsx';
import { Card } from '../../ui/Card.tsx';
import { cssVars } from '../../ui/cssVars.ts';
import { msg, useData, useToast } from '../../ui.tsx';
import { Loaded, Page } from '../archives/components/Page.tsx';
import { BRAND_EVENT } from './useBrand.ts';
import s from './SpaceTools.module.css';

const DEFAULT_ACCENT = '#0e6a62';
const toBase64 = async (f: File): Promise<string> => {
  const bytes = new Uint8Array(await f.arrayBuffer());
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
};

/** Your own brand (158): a display name, a readable colour and a logo, shown in the menu of this space. */
export function BrandPage(): ReactNode {
  const q = useData(() => call(spaceTools.brand), 'brand-page');
  return (
    <Page title="Your own brand" sub="Your name, colour and logo in the menu, for everyone in this space.">
      <Loaded q={q} feature={158}>
        {(d) => <Body d={d} reload={q.reload} />}
      </Loaded>
    </Page>
  );
}

function Body({ d, reload }: { d: z.infer<typeof spaceTools.brand.out>; reload: () => void }): ReactNode {
  const can = useLevel()(158) === 'Full';
  const toast = useToast();
  const [name, setName] = useState(d.name);
  const [accent, setAccent] = useState(d.accent ?? DEFAULT_ACCENT);
  const [problem, setProblem] = useState<string | null>(null);
  const colourProblem = accentProblem(accent);
  const done = (): void => {
    reload();
    window.dispatchEvent(new Event(BRAND_EVENT));
    toast('Saved.');
  };
  const attempt = async (p: () => Promise<unknown>): Promise<void> => {
    setProblem(null);
    try {
      await p();
      done();
    } catch (e) {
      setProblem(msg(e));
    }
  };
  const pickLogo = (f: File | undefined): void => {
    if (!f) return;
    if (f.size > LOGO_MAX_BYTES) return setProblem('That picture is too large. Use one under 100 KB.');
    void attempt(async () => call(spaceTools.saveLogo, { data: await toBase64(f) }));
  };
  return (
    <div className={s.split}>
      <Card as="section" className={s.card}>
        <h2 className={s.h2}>Name and colour</h2>
        <label className={s.field}>
          <span>Name shown in the menu</span>
          <input value={name} maxLength={60} disabled={!can} onChange={(e) => setName(e.target.value)} />
        </label>
        <div className={s.colourRow}>
          <label className={s.field}>
            <span>Colour</span>
            <input
              type="color"
              value={/^#[0-9a-f]{6}$/i.test(accent) ? accent : DEFAULT_ACCENT}
              disabled={!can}
              onChange={(e) => setAccent(e.target.value)}
            />
          </label>
          <label className={s.field}>
            <span>Or type it</span>
            <input value={accent} maxLength={7} disabled={!can} onChange={(e) => setAccent(e.target.value.trim())} />
          </label>
        </div>
        {colourProblem ? (
          <p className={s.problem} role="alert">
            {colourProblem}
          </p>
        ) : (
          <p className={s.swatch} style={cssVars({ '--accent': accent })}>
            <span>A button</span> <u>a link</u>
          </p>
        )}
        <div className={s.actions}>
          <Button
            icon="check"
            disabled={!can || colourProblem !== null}
            onClick={() => void attempt(() => call(spaceTools.saveBrand, { name: name.trim(), accent }))}
          >
            Save
          </Button>
          <Button
            variant="ghost"
            disabled={!can}
            onClick={() => void attempt(() => call(spaceTools.saveBrand, { name: '', accent: null }))}
          >
            Back to the ACTIGEN look
          </Button>
        </div>
        <p className={s.hint}>
          The colour must be readable on the page, so very light and near-black colours are not taken. The dark theme keeps its own colour.
        </p>
      </Card>
      <Card as="section" className={s.card}>
        <h2 className={s.h2}>Logo</h2>
        {d.logo ? <img className={s.logo} src={d.logo} alt="Your logo" /> : <p className={s.hint}>No logo yet.</p>}
        <label className={s.field}>
          <span>A PNG or SVG picture, under 100 KB</span>
          <input type="file" accept="image/png,image/svg+xml" disabled={!can} onChange={(e) => pickLogo(e.target.files?.[0])} />
        </label>
        {d.logo ? (
          <div className={s.actions}>
            <Button variant="danger" size="sm" disabled={!can} onClick={() => void attempt(() => call(spaceTools.removeLogo))}>
              Remove the logo
            </Button>
          </div>
        ) : null}
        <p className={s.hint}>The picture is checked from its contents. An SVG that could run code or load other files is refused.</p>
        {problem ? (
          <p className={s.problem} role="alert">
            {problem}
          </p>
        ) : null}
        {can ? null : <p className={s.hint}>Only the Owner changes the brand.</p>}
      </Card>
    </div>
  );
}
