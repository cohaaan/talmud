/**
 * Puts a translator's Hebrew phrases onto the words printed on the page.
 *
 * The two are the same Tosafot, but not letter for letter. The page prints
 * אע"ג and כו'; the translator writes out אף על גב and כולי. So the two word
 * lists are lined up in order, letting one short form stand for several words,
 * and a phrase is kept only when most of it is really found together. A phrase
 * that is not found is dropped: no English is better than another phrase's.
 */

import type { TosafotPhrase } from './parse';

export interface PlacedPhrase extends TosafotPhrase {
  /** First and last printed word, counted from 0 inside the comment. */
  start: number;
  end: number;
}

interface Token {
  letters: string;
  /** Holds gershayim, as in אע"ג: the first letters of several words. */
  initials: boolean;
  /** Ends in a geresh, as in אפי': the start of one word. */
  cut: boolean;
  etc: boolean;
  /** One bit for each letter of the alphabet the word uses. */
  alphabet: number;
}

const ETC = /^ו?(כו|כולי|כולה|גו|גומר)$/;

const FINALS: Record<string, string> = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' };

function token(word: string): Token {
  const plain = word
    .replace(/[\u0591-\u05c7]/g, '')
    .replace(/[״“”„]|''|׳׳/g, '"')
    .replace(/[׳‘’`]/g, "'")
    // A page number: the translator's פא,א is the printed פא.
    .replace(/^([([]?[\u05d0-\u05ea]{1,3}),[אב](?=[)\].,:]*$)/, '$1');
  const letters = plain.replace(/[^\u05d0-\u05ea]/g, '').replace(/[ךםןףץ]/g, (c) => FINALS[c]);
  return {
    letters,
    initials: /[\u05d0-\u05ea]"[\u05d0-\u05ea]/.test(plain),
    cut: /[\u05d0-\u05ea]'(?![\u05d0-\u05ea])/.test(plain),
    etc: ETC.test(letters),
    alphabet: Array.from(letters).reduce((bits, c) => bits | (1 << (c.charCodeAt(0) - 0x5d0)), 0),
  };
}

function bitCount(bits: number): number {
  let count = 0;
  for (let rest = bits; rest; rest &= rest - 1) count++;
  return count;
}

function editDistance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++)
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

/** How well one word stands for one word, from 0 (not at all) to 1. */
function sameWord(a: Token, b: Token): number {
  if (a.letters === b.letters) return 1;
  if (a.etc && b.etc) return 1;
  if (a.cut && a.letters.length > 1 && b.letters.startsWith(a.letters)) return 0.9;
  if (b.cut && b.letters.length > 1 && a.letters.startsWith(b.letters)) return 0.9;
  const length = Math.max(a.letters.length, b.letters.length);
  // קטן/קטון, מיהו/מיהא: one letter in a word of four or more, two in eight.
  if (length >= 4 && Math.abs(a.letters.length - b.letters.length) <= 2) {
    const most = length >= 8 ? 2 : 1;
    // One changed letter alters at most two letters of the alphabet used. This
    // settles nearly every pair without comparing them letter by letter.
    if (bitCount(a.alphabet ^ b.alphabet) <= 2 * most && editDistance(a.letters, b.letters) <= most)
      return 0.7;
  }
  return 0;
}

/** Can `short` be the first letters of words[from .. from+count-1], in order? */
function standsFor(short: string, words: Token[], from: number, count: number): boolean {
  const fits = (letter: number, word: number): boolean => {
    if (word === count) return letter === short.length;
    const letters = words[from + word].letters;
    for (let take = 1; take <= 3 && letter + take <= short.length; take++) {
      if (letters.slice(0, take) !== short.slice(letter, letter + take)) break;
      if (fits(letter + take, word + 1)) return true;
    }
    return false;
  };
  return fits(0, 0);
}

const MOST_WORDS = 6;
const SKIP = -0.15;

export function placeTosafotPhrases(
  words: readonly string[],
  phrases: readonly TosafotPhrase[],
): PlacedPhrase[] {
  const page: Token[] = [];
  const pageIndex: number[] = [];
  words.forEach((word, i) => {
    const t = token(word);
    if (!t.letters) return;
    page.push(t);
    pageIndex.push(i);
  });
  const quoted: Token[] = [];
  const owner: number[] = [];
  phrases.forEach((phrase, i) => {
    for (const word of phrase.he.split(/[\s–—-]+/)) {
      const t = token(word);
      if (!t.letters) continue;
      quoted.push(t);
      owner.push(i);
    }
  });
  const n = page.length;
  const m = quoted.length;
  if (!n || !m) return [];

  // Best score for page[0..i) against quoted[0..j), with the step that reached it.
  const width = m + 1;
  const score = new Float32Array((n + 1) * width);
  const step = new Uint8Array((n + 1) * width); // page words taken * 8 + quoted words taken
  for (let i = 0; i <= n; i++) {
    for (let j = 0; j <= m; j++) {
      if (!i && !j) continue;
      const at = i * width + j;
      let best = -Infinity;
      let took = 0;
      if (i && j) {
        const a = page[i - 1];
        const b = quoted[j - 1];
        const same = sameWord(a, b);
        if (same) {
          best = score[at - width - 1] + same;
          took = 9;
        }
        if (a.initials)
          for (let k = 2; k <= MOST_WORDS && k <= j; k++) {
            const total = score[at - width - k] + 0.9 * k;
            if (
              total > best &&
              owner[j - k] === owner[j - 1] &&
              standsFor(a.letters, quoted, j - k, k)
            ) {
              best = total;
              took = 8 + k;
            }
          }
        if (b.initials)
          for (let k = 2; k <= MOST_WORDS && k <= i; k++) {
            const total = score[at - k * width - 1] + 0.9 * k;
            if (total > best && standsFor(b.letters, page, i - k, k)) {
              best = total;
              took = k * 8 + 1;
            }
          }
      }
      if (i && score[at - width] + SKIP > best) {
        best = score[at - width] + SKIP;
        took = 8;
      }
      if (j && score[at - 1] + SKIP > best) {
        best = score[at - 1] + SKIP;
        took = 1;
      }
      score[at] = best;
      step[at] = took;
    }
  }

  const pageOwner = new Int32Array(n).fill(-1);
  const found = new Uint8Array(m);
  for (let i = n, j = m; i || j; ) {
    const took = step[i * width + j];
    const di = took >> 3;
    const dj = took & 7;
    if (di && dj) {
      for (let k = 1; k <= di; k++) pageOwner[i - k] = owner[j - 1];
      for (let k = 1; k <= dj; k++) found[j - k] = 1;
    }
    i -= di;
    j -= dj;
  }

  const placed: PlacedPhrase[] = [];
  phrases.forEach((phrase, id) => {
    let total = 0;
    let hits = 0;
    for (let j = 0; j < m; j++)
      if (owner[j] === id) {
        total++;
        hits += found[j];
      }
    const first = pageOwner.indexOf(id);
    if (first < 0) return;
    const last = pageOwner.lastIndexOf(id);
    let covered = 0;
    for (let i = first; i <= last; i++) if (pageOwner[i] === id) covered++;
    if (hits / total < 0.7 || covered / (last - first + 1) < 0.7) return;
    placed.push({ ...phrase, start: pageIndex[first], end: pageIndex[last] });
  });
  return placed;
}

export interface PageComment {
  /** Sefaria's "S:P" place of the comment on the page. */
  key: string;
  words: readonly string[];
}

export interface PlacedComment {
  /** The comment Sefaria files the English under, nearly always the same one. */
  filedUnder: string;
  phrases: PlacedPhrase[];
}

const share = (placed: readonly PlacedPhrase[], words: readonly string[]) =>
  placed.reduce((sum, phrase) => sum + phrase.end - phrase.start + 1, 0) /
  Math.max(1, words.length);

/**
 * Places the English of one comment of a page. Sefaria has a few translations
 * filed one comment off. So when the English filed under this comment does not
 * cover at least half of it, the page's other translations are tried, leaving
 * out any that fit the comment they are filed under.
 */
export function placeTosafotComment(
  key: string,
  comments: readonly PageComment[],
  english: Readonly<Record<string, readonly TosafotPhrase[]>>,
): PlacedComment {
  const fitted = (words: readonly string[], phrases: readonly TosafotPhrase[] = []) => {
    const placed = placeTosafotPhrases(words, phrases);
    return share(placed, words) >= 0.5 ? placed : [];
  };
  const wordsOf = (at: string) => comments.find((comment) => comment.key === at)?.words ?? [];
  const words = wordsOf(key);
  const own = fitted(words, english[key]);
  let best: PlacedComment = { filedUnder: key, phrases: own };
  if (own.length) return best;
  for (const [other, phrases] of Object.entries(english)) {
    if (other === key) continue;
    const placed = fitted(words, phrases);
    if (
      share(placed, words) > share(best.phrases, words) &&
      !fitted(wordsOf(other), phrases).length
    )
      best = { filedUnder: other, phrases: placed };
  }
  return best;
}

export function phraseAtWord(placed: readonly PlacedPhrase[], word: number) {
  return placed.find((phrase) => phrase.start <= word && word <= phrase.end);
}
