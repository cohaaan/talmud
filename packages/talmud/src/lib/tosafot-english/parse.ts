/**
 * Reads a published English Tosafot on Sefaria as a list of phrases.
 *
 * Rabbi Ephraim Piekarski's translation is laid out phrase by phrase: a line of
 * the Hebrew, then its English, then the next line of Hebrew. Around that sit an
 * overview, footnotes, a summary and questions, which are his own notes and not
 * a translation of the words, so they are left out here.
 *
 * Nothing is written or reworded in this file. Every English word it returns is
 * the translator's.
 */

export interface TosafotPhrase {
  /** The Hebrew words the translator quotes above this piece of English. */
  he: string;
  /** His English for them. */
  en: string;
}

const HEBREW = /[\u05d0-\u05ea]/;
const LATIN = /[A-Za-z]/;

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  thinsp: ' ',
  lrm: '',
  rlm: '',
  ndash: '–',
  mdash: '—',
};

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name: string) => {
    if (name[0] === '#') {
      const code =
        name[1].toLowerCase() === 'x' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    }
    return ENTITIES[name.toLowerCase()] ?? whole;
  });
}

/** Footnotes can hold their own italics, so the closing tag is found by depth. */
export function withoutFootnotes(html: string): string {
  const open = /<i class="footnote">/g;
  let out = '';
  let from = 0;
  for (let hit = open.exec(html); hit; hit = open.exec(html)) {
    out += html.slice(from, hit.index);
    const tag = /<(\/?)i\b[^>]*>/g;
    tag.lastIndex = open.lastIndex;
    let depth = 1;
    let end = html.length;
    for (let t = tag.exec(html); t; t = tag.exec(html)) {
      depth += t[1] ? -1 : 1;
      if (depth === 0) {
        end = tag.lastIndex;
        break;
      }
    }
    from = end;
    open.lastIndex = end;
  }
  return (out + html.slice(from)).replace(/<sup\b[^>]*>.*?<\/sup>/gs, '');
}

function linesOf(html: string): string[] {
  const text = withoutFootnotes(html)
    .replace(/<br\s*\/?>|<\/p>|<\/div>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    // Footnote marks that lost their formatting.
    .replace(/-*\s*footnote\s*\d*\s*-*/g, '');
  return decodeEntities(text)
    .replace(/\b(OVERVIEW|SUMMARY|THINKING IT OVER)\b/g, '\n$1\n')
    .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim());
}

const RULE_LINE = /^[-–—_\s]{5,}$/;
const OVERVIEW = /^OVERVIEW\b/i;
const NOTES_START = /^(SUMMARY|THINKING IT OVER)\b/i;
/** "תוספות asks:" or "תוספות offers another answer." on its own line announces
 *  the next phrase. It does not translate this one. A line that ends in a dash,
 *  or says what Tosafot holds, belongs to the text. */
const LEAD_IN =
  /^\[?(?:(?:Now|So|Here|Therefore|Then)\s)?(?:תוספות|תוס['׳])\s(?!is\b|are\b|was\b|maintains\b|holds\b|explained\b|concluded\b|himself\b|question is\b|cited\b|supported\b|originally\b)[a-z][^\n]*[^–—-]$/;
/** "The גמרא continues:" */
const SHORT_LEAD_IN = /^(?:\S+\s+){0,13}\S+:$/;
/** The same, run on after the end of a sentence: "...; תוספות explains". */
const TAIL =
  /([.?!;)\]]|\s[–—-])\s*(?:(?:and|now|so)\s)?תוספות (?:(?:will|now|therefore)\s)*(?:asks?|answers?|explains?|responds?|replies|continues?|concludes?|comments?)\b[^.;?!]{0,60}[:.;]?$/i;

const isHebrewLine = (line: string) => HEBREW.test(line) && !LATIN.test(line);
const trimDashes = (line: string) => line.replace(/^[\s–—-]+|[\s–—-]+$/g, '');

/** A few headings lost their word order on Sefaria: "is closed up גוללUntil the".
 *  They start mid-sentence, or have a Hebrew word stuck to a capital. The right
 *  order would be a guess, so those headings are left out. */
const SCRAMBLED_HEADING = /^[a-z]|[\u05d0-\u05ea][A-Z]/;

/** "Hebrew – English" printed on one line. */
function splitHeading(line: string): [string, string] | undefined {
  const at = line.search(/[–—]|\s-\s|-(?=[A-Z])/);
  if (at < 0) return;
  const he = trimDashes(line.slice(0, at));
  const en = trimDashes(line.slice(at));
  return isHebrewLine(he) && LATIN.test(en) ? [he, en] : undefined;
}

/** A few lines hold the end of one phrase's English, a dash, and the Hebrew of
 *  the next. Five Hebrew words or more there are the next phrase. */
function splitTrailingHebrew(line: string): string[] {
  const at = line.search(/\s—\s[^A-Za-z]+$/);
  if (at < 0 || !LATIN.test(line.slice(0, at))) return [line];
  const he = trimDashes(line.slice(at));
  return he.split(' ').length >= 5 ? [line.slice(0, at), he] : [line];
}

export function parseTosafotPhrases(html: string): TosafotPhrase[] {
  const lines = linesOf(html);
  const phrases: TosafotPhrase[] = [];

  const first = lines.findIndex(Boolean);
  if (first < 0) return [];
  const overview = lines.findIndex((line) => OVERVIEW.test(line));
  const heading = splitHeading(lines[first]);
  let at = first;
  if (heading) {
    at++;
    // A long heading runs on until the blank line above the overview.
    const rest: string[] = [];
    if (overview > first) for (; at < overview && lines[at]; at++) rest.push(lines[at]);
    const en = [heading[1], ...rest].join(' ');
    if (!SCRAMBLED_HEADING.test(en)) phrases.push({ he: heading[0], en });
  }
  if (overview >= 0) {
    // The overview ends at a ruled line. A few comments lost theirs; in those
    // the text begins at the first line that is all Hebrew.
    const notes = lines.findIndex((line, i) => i > overview && NOTES_START.test(line));
    const rule = lines.findIndex(
      (line, i) => i > overview && (notes < 0 || i < notes) && RULE_LINE.test(line),
    );
    at = (rule < 0 ? overview : rule) + 1;
  }

  let he: string[] = [];
  let en: string[] = [];
  const close = (more: boolean) => {
    if (more) {
      const announces = (line: string) => LEAD_IN.test(line) || SHORT_LEAD_IN.test(line);
      while (en.length > 1 && announces(en[en.length - 1])) en.pop();
    }
    const joined = en.join(' ');
    const english = trimDashes(more ? joined.replace(TAIL, '$1') : joined);
    if (he.length && LATIN.test(english)) phrases.push({ he: he.join(' '), en: english });
    he = [];
    en = [];
  };
  const text = lines.slice(at).flatMap(splitTrailingHebrew);
  for (const line of text) {
    if (!line || RULE_LINE.test(line)) continue;
    if (NOTES_START.test(line)) break;
    const both = splitHeading(line);
    if (isHebrewLine(line)) {
      if (en.length) close(true);
      he.push(trimDashes(line));
    } else if (both && both[0].split(' ').length > 2) {
      if (en.length) close(true);
      he.push(both[0]);
      en.push(both[1]);
    } else if (he.length) {
      en.push(line);
    }
  }
  close(false);
  return phrases;
}
