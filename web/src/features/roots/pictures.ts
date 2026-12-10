/** The public-domain archive pictures the example results use (copied from the demonstration portal's picture folder). Faces in them are not the family in the example: the example family is made up. */
export type PictureKey =
  | 'elder'
  | 'wedding'
  | 'mother'
  | 'soldier'
  | 'gweedore'
  | 'sisters'
  | 'home1946'
  | 'lady'
  | 'store'
  | 'picnic1946'
  | 'postcard'
  | 'census'
  | 'ellis'
  | 'edward';

export interface Picture {
  src: string;
  alt: string;
  /** Width over height, so a frame can hold its shape before the picture arrives. */
  ratio: number;
}

export const PICTURES: Record<PictureKey, Picture> = {
  elder: {
    src: '/roots/elder.webp',
    alt: 'An older man with white hair and a beard, in a frock coat, on a cabinet card',
    ratio: 616 / 900,
  },
  wedding: { src: '/roots/wedding.webp', alt: 'A young couple in wedding clothes, in a studio', ratio: 900 / 596 },
  mother: { src: '/roots/mother.webp', alt: 'A woman in a wide hat with two girls in matching capes, in a street', ratio: 900 / 759 },
  soldier: { src: '/roots/soldier.webp', alt: 'A young soldier in a wool tunic, on a metal plate photograph', ratio: 602 / 900 },
  gweedore: { src: '/roots/gweedore.webp', alt: 'A cottage and a cart on a coastal road in Donegal', ratio: 900 / 683 },
  sisters: { src: '/roots/sisters.webp', alt: 'Two girls side by side, in a studio', ratio: 900 / 669 },
  home1946: { src: '/roots/home1946.webp', alt: 'A family in front of their house, in 1946', ratio: 900 / 693 },
  lady: { src: '/roots/lady.webp', alt: 'A woman in a feathered hat, in a studio portrait', ratio: 721 / 900 },
  store: { src: '/roots/store.webp', alt: 'The front of a small family shop', ratio: 900 / 692 },
  picnic1946: { src: '/roots/picnic1946.webp', alt: 'A family picnic in a garden', ratio: 900 / 720 },
  postcard: { src: '/roots/postcard.webp', alt: 'A postcard with handwriting, laid flat', ratio: 900 / 636 },
  census: { src: '/roots/census.webp', alt: 'A page from a census book, in handwriting', ratio: 900 / 897 },
  ellis: { src: '/roots/ellis.webp', alt: 'People arriving by boat in 1903', ratio: 712 / 900 },
  edward: { src: '/roots/edward.jpg', alt: 'A man in a suit, photographed in 1946', ratio: 480 / 600 },
};
