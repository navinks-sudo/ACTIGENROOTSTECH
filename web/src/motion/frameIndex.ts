/** The picture to show for a place across a card: 0 to 1 spread evenly over the pictures. */
export const frameIndex = (u: number, count: number): number => (count < 1 ? 0 : Math.min(count - 1, Math.max(0, Math.floor(u * count))));
