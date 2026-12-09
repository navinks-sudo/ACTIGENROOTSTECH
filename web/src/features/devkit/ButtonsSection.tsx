import { useState, type ReactNode } from 'react';
import {
  Button,
  IconButton,
  ToggleButton,
  type ButtonSize,
  type ButtonState,
  type ButtonVariant,
  type ForcedState,
} from '../../ui/Button.tsx';
import { Icon, type IconMotion, type IconName } from '../../ui/Icon.tsx';
import { Demo, Section } from './Demo.tsx';
import styles from './DevKit.module.css';

const VARIANTS: readonly ButtonVariant[] = ['primary', 'ghost', 'quiet', 'danger'];
const SIZES: readonly ButtonSize[] = ['sm', 'md', 'lg'];
const FORCED: readonly (ForcedState | undefined)[] = [undefined, 'hover', 'pressed', 'focus'];
const STATES: readonly ButtonState[] = ['loading', 'success'];
const MOTIONS: readonly IconMotion[] = ['draw', 'nudge', 'tilt', 'spin', 'pop'];
const SAMPLE_ICONS: readonly IconName[] = [
  'file',
  'image',
  'video',
  'mic',
  'tree',
  'clock',
  'search',
  'upload',
  'bell',
  'user',
  'lock',
  'check',
  'share',
  'shield',
  'eye',
  'folder',
  'wand',
  'download',
  'plus',
  'alert',
  'refresh',
  'edit',
  'sparkle',
  'archive',
  'trash',
  'send',
];

export function ButtonsSection(): ReactNode {
  const [on, setOn] = useState(false);
  return (
    <Section id="buttons" title="Buttons and icons">
      <Demo
        title="Button: variants and states"
        note="Default, then forced hover, pressed and focus (so you can see them without the pointer), then loading, success and disabled."
        replay={false}
      >
        <div className={styles.matrix}>
          {VARIANTS.map((v) => (
            <div key={v} className={styles.row}>
              {FORCED.map((f) => (
                <Button key={f ?? 'rest'} variant={v} icon="plus" {...(f ? { force: f } : {})}>
                  {f ?? v}
                </Button>
              ))}
              {STATES.map((s) => (
                <Button key={s} variant={v} state={s}>
                  {s}
                </Button>
              ))}
              <Button variant={v} disabled>
                disabled
              </Button>
            </div>
          ))}
        </div>
      </Demo>
      <Demo title="Button: sizes" replay={false}>
        <div className={styles.row}>
          {SIZES.map((s) => (
            <Button key={s} size={s} icon="upload">
              Size {s}
            </Button>
          ))}
        </div>
      </Demo>
      <Demo title="Icon button" note="No words, so the name is required: it is the tooltip and the screen reader name." replay={false}>
        <div className={styles.row}>
          {VARIANTS.map((v) => (
            <IconButton key={v} variant={v} icon="trash" label={`Delete (${v})`} />
          ))}
          <IconButton icon="refresh" label="Refresh (hover)" force="hover" iconMotion="spin" />
          <IconButton icon="download" label="Download (pressed)" force="pressed" />
          <IconButton icon="search" label="Search (focus)" force="focus" />
          <IconButton icon="check" label="Saved" state="success" variant="ghost" />
          <IconButton icon="send" label="Sending" state="loading" variant="ghost" />
          <IconButton icon="lock" label="Locked" disabled variant="ghost" />
        </div>
      </Demo>
      <Demo title="Toggle button" replay={false}>
        <div className={styles.row}>
          <ToggleButton pressed={on} onPressedChange={setOn} icon="eye">
            Show living people
          </ToggleButton>
          <ToggleButton pressed onPressedChange={() => undefined} icon="shield">
            Always on
          </ToggleButton>
          <ToggleButton pressed={false} onPressedChange={() => undefined} icon="lock" disabled>
            Disabled
          </ToggleButton>
        </div>
      </Demo>
      <Demo
        title="Icon motion"
        note="Hover the button around the icon. 'draw' plays when the icon appears. Press the replay button to see it again."
      >
        <div className={styles.row}>
          {MOTIONS.map((m) => (
            <Button key={m} variant="ghost" icon="sparkle" iconMotion={m}>
              {m}
            </Button>
          ))}
        </div>
      </Demo>
      <Demo
        title={`Icon set (${SAMPLE_ICONS.length} shown)`}
        note="One typed Icon component. A wrong name is a compile error."
        replay={false}
      >
        <div className={styles.icons}>
          {SAMPLE_ICONS.map((n) => (
            <span key={n} className={styles.icon} title={n}>
              <Icon name={n} size={22} label={n} />
            </span>
          ))}
        </div>
      </Demo>
    </Section>
  );
}
