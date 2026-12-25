// @vitest-environment jsdom

import { render } from '@solidjs/testing-library';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setLang } from '../../src/client/i18n';
import { prepareDafTexts } from '../../src/client/prepareDaf';
import { findPublishedPhrase, type PublishedTosafot } from '../../src/client/publishedTosafot';
import { TranslationPopup } from '../../src/client/TranslationPopup';
import { parseTosafotPhrases } from '../../src/lib/tosafot-english/parse';
import fixture from '../fixtures/tosafot-english.json';

const comment = fixture.comments['Bava Batra 21a:2:1'];

const bavaKamma = fixture.comments['Bava Kamma 17a:1:1'];

function tosafotColumn(hebrew = comment.he, key = '2:1') {
  const side = { hebrew, english: '', pieces: [hebrew], pieceKeys: [key] };
  const { outer } = prepareDafTexts(
    { mainText: { hebrew: '', english: '' }, tosafot: side } as Parameters<
      typeof prepareDafTexts
    >[0],
    false,
  );
  const column = document.createElement('div');
  column.className = 'daf-text';
  column.innerHTML = outer;
  return Array.from(column.querySelectorAll<HTMLElement>('.daf-word'));
}

const english = (): PublishedTosafot => ({
  tractate: 'Bava Batra',
  page: '21a',
  comments: { '2:1': parseTosafotPhrases(comment.en) },
  whole: {},
  placed: new Map(),
});

afterEach(() => {
  setLang('en');
  vi.unstubAllGlobals();
});

describe('a tapped Tosafot word', () => {
  it('opens the whole phrase the translator put it in', () => {
    const words = tosafotColumn();
    const tapped = words.find((word) => word.textContent === 'רברבי') as HTMLElement;
    const phrase = findPublishedPhrase(tapped, english());
    expect(phrase?.words[0].textContent).toBe('לינאי');
    expect(phrase?.words.at(-1)?.textContent).toBe('הכא');
    expect(phrase?.published?.text).toMatch(/^To the king ינאי until he appointed/);
    expect(phrase?.published?.url).toContain('Tosafot_on_Bava_Batra.21a.2.1');
  });

  it('opens the whole comment when its English is not divided by phrase', () => {
    const words = tosafotColumn(bavaKamma.he, '1:1');
    const phrase = findPublishedPhrase(words[4], {
      tractate: 'Bava Kamma',
      page: '17a',
      comments: {},
      // The second part has no Hebrew of its own on the page.
      whole: {
        '1:1': { by: 'buckler', html: bavaKamma.en },
        '1:2': { by: 'buckler', html: 'More.' },
      },
      placed: new Map(),
    });
    expect(phrase?.words).toHaveLength(words.length);
    expect(phrase?.published?.heading).toBe('שלשים וששה אלף');
    expect(phrase?.published?.text).toBe(`${bavaKamma.en}<br>More.`);
    expect(phrase?.published?.url).toContain('Tosafot_on_Bava_Kamma.17a.1.1');
  });

  it('is left to the ordinary translation when the page has no published English', () => {
    expect(findPublishedPhrase(tosafotColumn()[3], null)).toBeUndefined();
    expect(findPublishedPhrase(tosafotColumn()[3], { ...english(), comments: {} })).toBeUndefined();
  });

  it('shows the published words and their credit without asking for a translation', () => {
    const call = vi.fn();
    vi.stubGlobal('fetch', call);
    const { container } = render(() => (
      <TranslationPopup
        word="לינאי המלך"
        tractate="Bava Batra"
        page="21a"
        anchor={{ top: 200, left: 100, bottom: 220, right: 160 }}
        published={{ by: 'piekarski', text: 'To the king', url: 'https://www.sefaria.org/x' }}
        scope="phrase"
        hasPhrase
        onClose={() => {}}
      />
    ));
    expect(container.querySelector('.translation-published')?.textContent).toBe('To the king');
    expect(container.textContent).toContain('Rabbi Ephraim Piekarski');
    expect(container.querySelector('a')?.getAttribute('href')).toBe('https://www.sefaria.org/x');
    expect(container.textContent).not.toContain('Translating');
    expect(call).not.toHaveBeenCalled();
  });

  it('shows a whole comment under its opening words, with the formatting made safe', () => {
    const { container } = render(() => (
      <TranslationPopup
        word={bavaKamma.he}
        tractate="Bava Kamma"
        page="17a"
        anchor={{ top: 200, left: 100, bottom: 220, right: 160 }}
        published={{
          by: 'buckler',
          heading: 'שלשים וששה אלף',
          text: '<b>Thirty-six</b> men<script>x()</script>',
          url: 'https://www.sefaria.org/x',
        }}
        scope="phrase"
        hasPhrase
        wholeComment
        onClose={() => {}}
      />
    ));
    expect(container.querySelector('.translation-popup-word')?.textContent).toBe('שלשים וששה אלף');
    expect(container.querySelector('.translation-published')?.innerHTML).toBe(
      '<b>Thirty-six</b> men',
    );
    expect(container.textContent).toContain('Jan Buckler');
    expect(container.textContent).toContain('CC BY');
    expect(container.textContent).toContain('Whole Tosafot');
  });
});
