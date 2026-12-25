/**
 * Where the published English of Tosafot comes from. All of it is read from
 * Sefaria rather than copied into this repository, and each translator's name
 * and licence are shown wherever the words are.
 */

import type { TosafotPhrase } from './parse';

export interface TosafotTranslation {
  /** Sefaria's own title for the version, spelling included. It is the lookup key. */
  version: string;
  license: string;
}

export const TOSAFOT_TRANSLATIONS = {
  /** Written phrase by phrase, each under its own line of Hebrew. */
  piekarski: { version: 'Tanslation by Rabbi Ephraim Piekarski', license: 'CC-BY-NC' },
  /** These two have no Hebrew in them, so they are shown for the whole comment.
   *  The first in the list wins where both have a comment. */
  buckler: { version: 'Tosafot, Translated by Jan Buckler.', license: 'CC-BY' },
  community: { version: 'Sefaria Community Translation', license: 'CC0' },
} satisfies Record<string, TosafotTranslation>;

export type TosafotTranslator = keyof typeof TOSAFOT_TRANSLATIONS;
export const WHOLE_COMMENT_TRANSLATORS = ['buckler', 'community'] as const;

/** The tractates Sefaria has any of them for. Others are not asked about. */
const TRACTATES = new Set([
  'Berakhot',
  'Shabbat',
  'Eruvin',
  'Pesachim',
  'Rosh Hashanah',
  'Yoma',
  'Sukkah',
  'Beitzah',
  'Taanit',
  'Megillah',
  'Chagigah',
  'Yevamot',
  'Ketubot',
  'Nedarim',
  'Nazir',
  'Sotah',
  'Gittin',
  'Kiddushin',
  'Bava Kamma',
  'Bava Metzia',
  'Bava Batra',
  'Sanhedrin',
  'Makkot',
  'Avodah Zarah',
  'Zevachim',
  'Menachot',
  'Chullin',
  'Bekhorot',
  'Arakhin',
  'Niddah',
]);
export const hasTosafotEnglish = (tractate: string) => TRACTATES.has(tractate);

export interface WholeComment {
  by: (typeof WHOLE_COMMENT_TRANSLATORS)[number];
  html: string;
}

/** Both are kept by Sefaria's "S:P" place of the comment on the page. */
export interface TosafotEnglishPage {
  comments: Record<string, TosafotPhrase[]>;
  whole: Record<string, WholeComment>;
}

export const tosafotEnglishApiPath = (tractate: string, page: string) =>
  `/api/tosafot-english/${encodeURIComponent(tractate)}/${page}`;

export const tosafotSefariaUrl = (
  tractate: string,
  page: string,
  key: string,
  by: TosafotTranslator,
) =>
  `https://www.sefaria.org/Tosafot_on_${tractate.replace(/ /g, '_')}.${page}.${key.replace(':', '.')}` +
  `?lang=bi&ven=${encodeURIComponent(TOSAFOT_TRANSLATIONS[by].version).replace(/%20/g, '_')}`;
