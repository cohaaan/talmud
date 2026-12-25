/**
 * The published English of the Tosafot phrase a reader tapped.
 *
 * The phrases are lined up against the words actually on the page, one comment
 * at a time and only when it is tapped.
 */

import {
  type PageComment,
  type PlacedComment,
  phraseAtWord,
  placeTosafotComment,
} from '../lib/tosafot-english/match';
import {
  hasTosafotEnglish,
  type TosafotEnglishPage,
  tosafotEnglishApiPath,
  tosafotSefariaUrl,
} from '../lib/tosafot-english/source';
import type { TappedPhrase } from './tappedPhrase';

/** A page's English. An empty answer means words are translated the usual way. */
export async function fetchPublishedTosafot(ref: {
  tractate: string;
  page: string;
}): Promise<PublishedTosafot | null> {
  if (!hasTosafotEnglish(ref.tractate)) return null;
  try {
    const res = await fetch(tosafotEnglishApiPath(ref.tractate, ref.page));
    if (!res.ok) return null;
    const { comments } = (await res.json()) as TosafotEnglishPage;
    return { ...ref, comments, placed: new Map() };
  } catch {
    return null;
  }
}

export interface PublishedTosafot extends TosafotEnglishPage {
  tractate: string;
  page: string;
  placed: Map<string, PlacedComment>;
}

const wordsIn = (piece: Element) => Array.from(piece.querySelectorAll<HTMLElement>('.daf-word'));

export function findPublishedPhrase(
  tapped: HTMLElement,
  english: PublishedTosafot | null | undefined,
): TappedPhrase | undefined {
  if (!english) return;
  const selector = '.daf-comm-piece[data-comm="tosafot"][data-piece-key]';
  const piece = tapped.closest<HTMLElement>(selector);
  const column = piece?.closest('.daf-text');
  const key = piece?.dataset.pieceKey;
  if (!piece || !column || !key) return;
  let placed = english.placed.get(key);
  if (!placed) {
    const comments: PageComment[] = Array.from(
      column.querySelectorAll<HTMLElement>(selector),
      (el) => ({
        key: el.dataset.pieceKey ?? '',
        words: wordsIn(el).map((word) => word.textContent ?? ''),
      }),
    );
    placed = placeTosafotComment(key, comments, english.comments);
    english.placed.set(key, placed);
  }
  const words = wordsIn(piece);
  const phrase = phraseAtWord(placed.phrases, words.indexOf(tapped));
  if (!phrase) return;
  return {
    tapped,
    words: words.slice(phrase.start, phrase.end + 1),
    autoExpand: true,
    published: {
      text: phrase.en,
      url: tosafotSefariaUrl(english.tractate, english.page, placed.filedUnder),
    },
  };
}
