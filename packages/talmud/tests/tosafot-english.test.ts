import { describe, expect, it } from 'vitest';
import {
  phraseAtWord,
  placeTosafotComment,
  placeTosafotPhrases,
} from '../src/lib/tosafot-english/match';
import { parseTosafotPhrases } from '../src/lib/tosafot-english/parse';
import fixture from './fixtures/tosafot-english.json';

const wordsOf = (html: string) =>
  html
    .replace(/<[^>]*>/g, '')
    .split(/\s+/)
    .filter(Boolean);
const bavaBatra = fixture.comments['Bava Batra 21a:2:1'];
const gittin = fixture.comments['Gittin 36b:1:1'];

describe('parseTosafotPhrases', () => {
  it('reads the heading and each phrase, without the notes around them', () => {
    const phrases = parseTosafotPhrases(bavaBatra.en);
    expect(phrases).toHaveLength(4);
    // The heading is printed over two lines.
    expect(phrases[0]).toEqual({
      he: 'זכור אותו האיש לטוב ויהושע בן גמלא שמו',
      en: 'That man should be remembered for good; and his name is יהושע בן גמלא',
    });
    const english = phrases.map((phrase) => phrase.en).join('\n');
    expect(english).not.toMatch(/OVERVIEW|SUMMARY|THINKING IT OVER|<|&lrm;/);
    // Announces the next phrase, and is not part of this one.
    expect(english).not.toContain('תוספות responds');
  });

  it('finds the text when the ruled line under the overview is missing', () => {
    expect(gittin.en).not.toContain('-----');
    expect(parseTosafotPhrases(gittin.en).map((phrase) => phrase.he)[1]).toBe(
      'והא דלא תקון נמי יובל זכר ליובל',
    );
  });

  it('leaves out a heading whose words are out of order', () => {
    // As Sefaria has it for Ketubot 4b:9:1.
    const heading = 'עד שיסתם הגולל — is closed up גוללUntil the';
    expect(parseTosafotPhrases(`<b>${heading}</b>`)).toEqual([]);
  });

  it('returns nothing for text that is not laid out by phrase', () => {
    expect(parseTosafotPhrases('<b>And Boaz was a widower.</b> The Gemara proves it.')).toEqual([]);
    expect(parseTosafotPhrases('')).toEqual([]);
  });
});

describe('placeTosafotPhrases', () => {
  it('puts every phrase on its own printed words', () => {
    const words = wordsOf(bavaBatra.he);
    const placed = placeTosafotPhrases(words, parseTosafotPhrases(bavaBatra.en));
    expect(placed.map(({ start, end }) => [start, end])).toEqual([
      [0, 7],
      [8, 23],
      [24, 37],
      [38, words.length - 1],
    ]);
    expect(phraseAtWord(placed, words.indexOf('לינאי'))?.en).toMatch(/^To the king ינאי/);
  });

  it('matches short forms with the words written out', () => {
    const phrases = [
      { he: 'ואף על גב דאמר רבי יוחנן כולי', en: 'one' },
      { he: 'בבא קמא דף פא,א אפילו הכי', en: 'two' },
    ];
    const words = ['ואע"ג', 'דאמר', "ר'", 'יוחנן', "כו'", 'ב"ק', 'דף', 'פא.', "אפי'", 'הכי'];
    expect(placeTosafotPhrases(words, phrases).map(({ start, end }) => [start, end])).toEqual([
      [0, 4],
      [5, 9],
    ]);
  });

  it('drops a phrase whose words are not on the page', () => {
    const words = wordsOf(gittin.he);
    expect(placeTosafotPhrases(words, parseTosafotPhrases(bavaBatra.en))).toEqual([]);
  });

  it('leaves the printed dash between phrases without English', () => {
    const words = wordsOf(gittin.he);
    const placed = placeTosafotPhrases(words, parseTosafotPhrases(gittin.en));
    expect(phraseAtWord(placed, words.indexOf('-'))).toBeUndefined();
  });
});

describe('placeTosafotComment', () => {
  const comments = [
    { key: '1:1', words: wordsOf(bavaBatra.he) },
    { key: '2:1', words: wordsOf(gittin.he) },
  ];
  const forBavaBatra = parseTosafotPhrases(bavaBatra.en);
  const forGittin = parseTosafotPhrases(gittin.en);

  it('uses the English filed under the comment', () => {
    const english = { '1:1': forBavaBatra, '2:1': forGittin };
    const placed = placeTosafotComment('2:1', comments, english);
    expect(placed.phrases).toHaveLength(3);
    expect(placed.filedUnder).toBe('2:1');
  });

  it('finds English filed one comment off', () => {
    const placed = placeTosafotComment('2:1', comments, { '1:1': forGittin });
    expect(placed.phrases).toHaveLength(3);
    expect(placed.filedUnder).toBe('1:1');
    expect(placeTosafotComment('1:1', comments, { '1:1': forGittin }).phrases).toEqual([]);
  });
});
