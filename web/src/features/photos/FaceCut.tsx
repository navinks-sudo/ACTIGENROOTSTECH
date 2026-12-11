import type { ReactNode } from 'react';
import { contentUrl } from '../../api.ts';
import { cssVars } from '../../ui/cssVars.ts';
import { cropOf, type Box } from './geometry.ts';
import s from './Photos.module.css';

/** A face cut out of a photo for a person's page (feature 120): that box of the photo fills a round frame. No new image is made, so deleting the box deletes the cut-out too. */
export function FaceCut({
  fileId,
  box,
  name,
  size = 72,
  fill = false,
}: {
  fileId: string;
  box: Box;
  name: string;
  size?: number;
  fill?: boolean;
}): ReactNode {
  const crop = cropOf(box);
  return (
    <span
      className={fill ? s.cutFill : s.cut}
      role="img"
      aria-label={`${name}, cut from a photo`}
      style={cssVars({ '--pic': `url("${contentUrl(fileId)}")`, '--size': crop.size, '--pos': crop.position, '--side': `${size}px` })}
    />
  );
}
