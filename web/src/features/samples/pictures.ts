// The public-domain sample pictures in web/public/samples, with a plain description for each and the credit line from the portal's own list.
// Nothing here was made by a tool: these are the same pictures the roots demo shows.
import type { PicId } from './types.ts';

export interface Pic {
  src: string;
  /** Size in pixels, so the page keeps its room while the picture loads. */
  w: number;
  h: number;
  alt: string;
  credit: string;
}

export const PICS: Readonly<Record<PicId, Pic>> = {
  wedding: {
    src: '/samples/wedding.webp',
    w: 900,
    h: 596,
    alt: 'A wedding portrait of a couple, about 1903',
    credit: 'Harry & Minnie Miller c 1903. Unknown photographer, Demitz files acquired by … Public domain.',
  },
  elder: {
    src: '/samples/elder.webp',
    w: 616,
    h: 900,
    alt: 'A portrait of an older man',
    credit: 'Henry Kayser. 1811-1884. Genelli Studio. Public domain.',
  },
  lady: {
    src: '/samples/lady.webp',
    w: 721,
    h: 900,
    alt: 'A formal portrait of a woman in a feathered hat',
    credit: 'Florence Georgiana Spooner Carr (later Gray) formal … C & R Lavis, Eastbourne. Public domain.',
  },
  mother: {
    src: '/samples/mother.webp',
    w: 900,
    h: 759,
    alt: 'A woman with two young girls, a studio portrait',
    credit: 'Portrait of a woman with two young girls, 1900-1930. Australian National Maritime Museum on The … No restrictions.',
  },
  sisters: {
    src: '/samples/sisters.webp',
    w: 900,
    h: 669,
    alt: 'A double portrait of two children',
    credit: 'Double portrait, kids, girl Fortepan 26658. Fortepan. Public domain.',
  },
  home1946: {
    src: '/samples/home1946.webp',
    w: 900,
    h: 693,
    alt: 'A family at home, 1946',
    credit: 'Photograph of Coal Miner Harry Benner and His Family - … Russell Lee. Public domain.',
  },
  picnic1946: {
    src: '/samples/picnic1946.webp',
    w: 900,
    h: 720,
    alt: 'A family outdoors, 1946',
    credit: 'Photograph of a Mr. Orinick and His Family - NARA - … Russell Lee. Public domain.',
  },
  ellis: {
    src: '/samples/ellis.webp',
    w: 712,
    h: 900,
    alt: 'An immigrant family with their bundles in a baggage room',
    credit: 'Lewis W. Hine - Immigrant Family in the Baggage Room of … Lewis Hine. Public domain.',
  },
  donegal: {
    src: '/samples/donegal.webp',
    w: 900,
    h: 693,
    alt: 'A roadside inn at Gweedore in County Donegal',
    credit: 'Halfway House at Gweedore in Co. Donegal. Photographer: Almost certainly Robert French of … No restrictions.',
  },
  galway: {
    src: '/samples/galway.webp',
    w: 900,
    h: 689,
    alt: 'A cottage in the west of Ireland with people outside',
    credit: 'America, Co. Mayo?! Yes, although actually in Co. … Robert French. No restrictions.',
  },
  census: {
    src: '/samples/census.webp',
    w: 900,
    h: 897,
    alt: 'A handwritten page from the 1900 census',
    credit: '1900 census Adams. US Census. Public domain.',
  },
  postcard: {
    src: '/samples/postcard.webp',
    w: 900,
    h: 636,
    alt: 'A handwritten postcard',
    credit: "'Chateau de Ker-Leon, a KERHUON (Environs de Brest) a … Unknown. No restrictions.",
  },
  store: {
    src: '/samples/store.webp',
    w: 900,
    h: 692,
    alt: 'A shop front with people standing outside, 1913',
    credit: 'Flinton Store - September 1913. CDHS. No restrictions.',
  },
  wac: {
    src: '/samples/wac.webp',
    w: 900,
    h: 699,
    alt: 'Six women in uniform seated together, 1943',
    credit: 'Six female war correspondents who covered the U.S. Army … U.S. Army Official Photograph. 111-SC 180662, … Public domain.',
  },
  microfilm: {
    src: '/samples/microfilm.webp',
    w: 900,
    h: 675,
    alt: 'A library worker using a microfilm reader',
    credit: 'Library Staff operate a Microfilm Reader at the Lewis … NASA Glenn Research Center. Public domain.',
  },
  archive: {
    src: '/samples/archive.webp',
    w: 900,
    h: 675,
    alt: 'Rows of shelves in a records store',
    credit: 'National Fish and Aquatic Conservation Archives. USFWS Mountain Prairie. Public domain.',
  },
  soldier: {
    src: '/samples/soldier.webp',
    w: 602,
    h: 900,
    alt: 'A seated soldier in a half-length portrait, 1910s',
    credit:
      'World War I soldier, half-length portrait, seated, … Unknown photographer (Library of Congress, LCCN … Public domain (no known restrictions).',
  },
  gweedore: {
    src: '/samples/gweedore.webp',
    w: 900,
    h: 683,
    alt: 'A stone cottage at Gweedore in County Donegal',
    credit: 'At Gweedore, Co. Donegal. Robert French, Lawrence Collection, National … No known copyright restrictions.',
  },
  lady_dust: {
    src: '/samples/lady_dust.webp',
    w: 721,
    h: 900,
    alt: 'The same portrait with dust and spots',
    credit: 'Florence Georgiana Spooner Carr (later Gray) formal … C & R Lavis, Eastbourne. Public domain.',
  },
  lady_fixed: {
    src: '/samples/lady_fixed.webp',
    w: 721,
    h: 900,
    alt: 'The same portrait after the spots were removed',
    credit: 'Florence Georgiana Spooner Carr (later Gray) formal … C & R Lavis, Eastbourne. Public domain.',
  },
  census_ink: {
    src: '/samples/census_ink.webp',
    w: 900,
    h: 897,
    alt: 'The census page with its faded ink',
    credit: '1900 census Adams. US Census. Public domain.',
  },
  census_reveal: {
    src: '/samples/census_reveal.webp',
    w: 900,
    h: 897,
    alt: 'The census page with the faded ink brought out',
    credit: '1900 census Adams. US Census. Public domain.',
  },
  postcard_reveal: {
    src: '/samples/postcard_reveal.webp',
    w: 900,
    h: 636,
    alt: 'The postcard with its stains reduced',
    credit: "'Chateau de Ker-Leon, a KERHUON (Environs de Brest) a … Unknown. No restrictions.",
  },
  film_k0: {
    src: '/samples/film_k0.webp',
    w: 320,
    h: 240,
    alt: 'A frame from a 1903 film of people landing at Ellis Island',
    credit: 'Emigrants [i.e. immigrants] landing at Ellis Island. Thomas A. Edison, Inc. · Library of Congress. Public domain.',
  },
  film_k1: {
    src: '/samples/film_k1.webp',
    w: 320,
    h: 240,
    alt: 'A frame from a 1903 film of people landing at Ellis Island',
    credit: 'Emigrants [i.e. immigrants] landing at Ellis Island. Thomas A. Edison, Inc. · Library of Congress. Public domain.',
  },
  film_k2: {
    src: '/samples/film_k2.webp',
    w: 320,
    h: 240,
    alt: 'A frame from a 1903 film of people landing at Ellis Island',
    credit: 'Emigrants [i.e. immigrants] landing at Ellis Island. Thomas A. Edison, Inc. · Library of Congress. Public domain.',
  },
  film_k3: {
    src: '/samples/film_k3.webp',
    w: 320,
    h: 240,
    alt: 'A frame from a 1903 film of people landing at Ellis Island',
    credit: 'Emigrants [i.e. immigrants] landing at Ellis Island. Thomas A. Edison, Inc. · Library of Congress. Public domain.',
  },
  film_k4: {
    src: '/samples/film_k4.webp',
    w: 320,
    h: 240,
    alt: 'A frame from a 1903 film of people landing at Ellis Island',
    credit: 'Emigrants [i.e. immigrants] landing at Ellis Island. Thomas A. Edison, Inc. · Library of Congress. Public domain.',
  },
  film_k5: {
    src: '/samples/film_k5.webp',
    w: 320,
    h: 240,
    alt: 'A frame from a 1903 film of people landing at Ellis Island',
    credit: 'Emigrants [i.e. immigrants] landing at Ellis Island. Thomas A. Edison, Inc. · Library of Congress. Public domain.',
  },
};
