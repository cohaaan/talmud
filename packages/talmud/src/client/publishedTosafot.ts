/**
 * The published English of the Tosafot a reader tapped: the phrase when the
 * translator worked phrase by phrase, and otherwise the whole comment.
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
    const { comments, whole } = (await res.json()) as TosafotEnglishPage;
    return { ...ref, comments, whole, placed: new Map() };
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

/** The opening words, up to the printed dash or full stop. */
function headingOf(words: string[]): string {
  const end = words.slice(0, 13).findIndex((word) => /^[-–—]$|[.:]$/.test(word));
  if (end < 0) return `${words.slice(0, 8).join(' ')}${words.length > 8 ? '…' : ''}`;
  return words
    .slice(0, end + 1)
    .join(' ')
    .replace(/[\s.:–—-]+$/, '');
}

function wholeComment(
  tapped: HTMLElement,
  words: HTMLElement[],
  key: string,
  onPage: ReadonlySet<string>,
  english: PublishedTosafot,
): TappedPhrase | undefined {
  const own = english.whole[key];
  if (!own) return;
  // Some are filed in more parts than the Hebrew has. A part with no Hebrew of
  // its own carries on from the one before.
  const parts = [own.html];
  const [section, place] = key.split(':');
  for (let next = Number(place) + 1; ; next++) {
    const more = english.whole[`${section}:${next}`];
    if (onPage.has(`${section}:${next}`) || more?.by !== own.by) break;
    parts.push(more.html);
  }
  return {
    tapped,
    words,
    autoExpand: true,
    published: {
      by: own.by,
      text: parts.join('<br>'),
      heading: headingOf(words.map((word) => word.textContent ?? '')),
      url: tosafotSefariaUrl(english.tractate, english.page, key, own.by),
    },
  };
}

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
  const pieces = Array.from(column.querySelectorAll<HTMLElement>(selector));
  let placed = english.placed.get(key);
  if (!placed) {
    const comments: PageComment[] = pieces.map((el) => ({
      key: el.dataset.pieceKey ?? '',
      words: wordsIn(el).map((word) => word.textContent ?? ''),
    }));
    placed = placeTosafotComment(key, comments, english.comments);
    english.placed.set(key, placed);
  }
  const words = wordsIn(piece);
  if (!placed.phrases.length)
    return wholeComment(
      tapped,
      words,
      key,
      new Set(pieces.map((el) => el.dataset.pieceKey ?? '')),
      english,
    );
  const phrase = phraseAtWord(placed.phrases, words.indexOf(tapped));
  if (!phrase) return;
  return {
    tapped,
    words: words.slice(phrase.start, phrase.end + 1),
    autoExpand: true,
    published: {
      by: 'piekarski',
      text: phrase.en,
      url: tosafotSefariaUrl(english.tractate, english.page, placed.filedUnder, 'piekarski'),
    },
  };
}
