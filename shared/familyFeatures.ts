// Family and personal features (story films, Memory Fun, talking portraits, family pages). An organisation or archive does not see them
// until its Admin switches them on: a bank, library or ministry should not meet "Talk with Grandpa" by default. Genealogy research tools
// (Family tree, Family tree file, Voice to tree, Place time machine) stay on, because Studio People and the tree import use them.
export const FAMILY_FEATURES: ReadonlySet<number> = new Set([
  90, 91, 107, 108, 109, 110, 111, 112, 113, 114, 115, 116, 117, 118, 121, 122, 123, 124, 125, 126, 127, 128, 129, 130, 131, 132, 133, 134,
  139, 143, 150,
]);
/** The space setting that switches them on for an organisation or archive. */
export const FAMILY_KEY = 'features.family';
