import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon.tsx';
import styles from './Collection.module.css';

interface Look {
  /** The item's own picture. Left out, the icon is shown instead. */
  picture?: string | null;
  icon?: IconName;
  /** A small label on the corner (a Chip, a count). */
  badge?: ReactNode;
}
function Picture({ picture, icon = 'file', size }: Pick<Look, 'picture' | 'icon'> & { size: number }): ReactNode {
  return picture ? <img src={picture} alt="" loading="lazy" decoding="async" /> : <Icon name={icon} size={size} strokeWidth={1.4} />;
}

export interface CollectionCardProps extends Look {
  title: string;
  /** A few short facts (a date, a size, a person). */
  facts?: readonly string[];
  /** Buttons or links for this item. They sit above the part of the card that opens it. */
  actions?: ReactNode;
}
/** The Grid card: a picture or icon, the title, a few facts and the actions. */
export function CollectionCard({ picture, icon, badge, title, facts, actions }: CollectionCardProps): ReactNode {
  return (
    <div className={styles.card}>
      <div className={styles.cardPic}>
        <Picture picture={picture} icon={icon} size={34} />
        {badge ? <span className={styles.badge}>{badge}</span> : null}
      </div>
      <div className={styles.cardBody}>
        <strong className={styles.cardTitle}>{title}</strong>
        {facts && facts.length > 0 ? <span className={styles.facts}>{facts.join(' \u00b7 ')}</span> : null}
        {actions ? <div className={styles.actions}>{actions}</div> : null}
      </div>
    </div>
  );
}

export interface CollectionThumbProps extends Look {
  /** Shown over the picture when the pointer or the keyboard is on the tile (always on a touch screen). */
  caption: string;
}
/** The Thumbnails tile: the picture fills it; the caption slides up on hover or focus. */
export function CollectionThumb({ picture, icon, badge, caption }: CollectionThumbProps): ReactNode {
  return (
    <div className={styles.thumb}>
      <Picture picture={picture} icon={icon} size={28} />
      {badge ? <span className={styles.badge}>{badge}</span> : null}
      <span className={styles.thumbCaption}>{caption}</span>
    </div>
  );
}
