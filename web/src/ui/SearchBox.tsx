import type { ReactNode } from 'react';
import { Icon } from './Icon.tsx';
import styles from './SearchBox.module.css';

export interface SearchBoxProps {
  /** Names the box for screen readers, for example "Search documents". */
  label: string;
  value: string;
  onChange: (text: string) => void;
  placeholder?: string;
}

/** A search box for the bar above a list. It filters as the person types. */
export function SearchBox({ label, value, onChange, placeholder }: SearchBoxProps): ReactNode {
  return (
    <label className={styles.box}>
      <Icon name="search" size={16} />
      <input
        type="search"
        aria-label={label}
        placeholder={placeholder ?? label}
        value={value}
        maxLength={100}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
