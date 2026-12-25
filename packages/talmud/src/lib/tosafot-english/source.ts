/**
 * Where the phrase-by-phrase English of Tosafot comes from.
 *
 * Rabbi Ephraim Piekarski's translation, as published on Sefaria under
 * CC-BY-NC: his name and the licence are shown wherever a phrase is, and it is
 * read from Sefaria rather than copied into this repository.
 */

import type { TosafotPhrase } from './parse';

/** Sefaria's own title for the version, spelling included. It is the lookup key. */
export const TOSAFOT_ENGLISH_VERSION = 'Tanslation by Rabbi Ephraim Piekarski';
export const TOSAFOT_ENGLISH_LICENSE = 'CC-BY-NC';

/** The tractates Sefaria has it for. Others are not asked about. */
const TRACTATES = new Set(['Gittin', 'Ketubot', 'Bava Batra']);
export const hasTosafotEnglish = (tractate: string) => TRACTATES.has(tractate);

export interface TosafotEnglishPage {
  /** By Sefaria's "S:P" place of the comment on the page. */
  comments: Record<string, TosafotPhrase[]>;
}

export const tosafotEnglishApiPath = (tractate: string, page: string) =>
  `/api/tosafot-english/${encodeURIComponent(tractate)}/${page}`;

export const tosafotSefariaUrl = (tractate: string, page: string, key: string) =>
  `https://www.sefaria.org/Tosafot_on_${tractate.replace(/ /g, '_')}.${page}.${key.replace(':', '.')}` +
  `?lang=bi&ven=${encodeURIComponent(TOSAFOT_ENGLISH_VERSION).replace(/%20/g, '_')}`;
