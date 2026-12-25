// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  blockWords,
  COLUMNS,
  type Column,
  type PrintedPage,
} from '../src/lib/daf-render/core/printed';
import { columnsCollide, fitPrinted, type LineBox } from '../src/lib/daf-render/core/printed-fit';
import measured from './fixtures/daf-line-boxes.json';
import berakhot2a from './fixtures/torahlm-berakhot-2a.json';

/** A page's line boxes as captured: one box per line (the fit reads one per run of text). */
function linesOf(page: 'Berakhot 5b' | 'Chagigah 2b'): Record<Column, LineBox[]> {
  const boxes = (rows: number[][]) =>
    rows.map(([left, right, top, bottom]) => ({ left, right, top, bottom }));
  const { main, inner, outer } = measured[page];
  return { main: boxes(main), inner: boxes(inner), outer: boxes(outer) };
}

describe('columnsCollide', () => {
  it('finds a commentary that runs across the other columns', () => {
    expect(columnsCollide(linesOf('Berakhot 5b'))).toBe(true);
  });

  it('finds a collision between the two commentaries alone', () => {
    expect(columnsCollide({ ...linesOf('Berakhot 5b'), main: [] })).toBe(true);
  });

  it('accepts a page whose columns only sit close, as a catchword does in print', () => {
    expect(columnsCollide(linesOf('Chagigah 2b'))).toBe(false);
  });

  it('allows boxes to share up to a third of a line, and side by side any amount', () => {
    const box = (left: number, top: number) => ({ left, right: left + 100, top, bottom: top + 10 });
    const pair = (b: LineBox) => ({ main: [box(0, 0)], inner: [b], outer: [] });
    expect(columnsCollide(pair(box(0, 7)))).toBe(false);
    expect(columnsCollide(pair(box(0, 6)))).toBe(true);
    expect(columnsCollide(pair(box(100, 0)))).toBe(false);
  });
});

/**
 * fitPrinted with the browser's measuring stood in for, since jsdom has no
 * layout: each word sits on its printed line, 10px apart, in its own column.
 * A test moves words from there.
 */
describe('fitPrinted', () => {
  // The fixture leaves out the Gemara's words; these are its first lines, from
  // the text talmud.dev serves for Berakhot 2a (/api/daf, 2026-12-24).
  const GEMARA = [
    'מאימתי',
    'קורין את שמע בערבין. משעה שהכהנים',
    'נכנסים לאכול בתרומתן עד סוף האשמורה',
    "הראשונה דברי ר' אליעזר. וחכמים אומרים",
    'עד חצות. רבן גמליאל אומר עד שיעלה',
    'עמוד השחר. מעשה ובאו בניו מבית',
  ];
  const page = structuredClone(berakhot2a) as unknown as PrintedPage;
  const [opening, body] = page.blocks[0].sections;
  opening.lines = [{ text: GEMARA[0] }];
  body.lines = GEMARA.slice(1).map((line) => ({ text: line }));
  page.blocks[0].sections = [opening, body];
  const text = (block: number) =>
    blockWords(page.blocks[block])
      .words.map((w) => `<span class="daf-word">${w}</span>`)
      .join(' ');
  const texts = { main: text(0), inner: text(1), outer: text(2) };
  const LEFT: Record<Column, number> = { main: 160, inner: 370, outer: 10 };

  let move: (box: LineBox, col: Column, word: HTMLElement, sideSize: number) => LineBox;
  /** Where the Gemara's text ends, in px from the page's top. */
  let gemaraEnd: number;
  const realBox = Element.prototype.getBoundingClientRect;
  const realRects = Range.prototype.getClientRects;

  const boxOf = (word: HTMLElement): DOMRect => {
    const col = COLUMNS.find((c) => word.closest(`.daf-${c}`)) as Column;
    const root = word.closest<HTMLElement>('.daf-root');
    const size = Number.parseFloat(root?.style.getPropertyValue('--daf-font-size-side') ?? '');
    const top = Number(word.dataset.line) * 10;
    const box = { left: LEFT[col], right: LEFT[col] + 120, top, bottom: top + 7 };
    const b = move(box, col, word, size);
    return new DOMRect(b.left, b.top, b.right - b.left, b.bottom - b.top);
  };

  beforeEach(() => {
    move = (box) => box;
    gemaraEnd = 0;
    globalThis.DOMRect ??= class {
      constructor(
        public x: number,
        public y: number,
        public width: number,
        public height: number,
      ) {}
      get left() {
        return this.x;
      }
      get right() {
        return this.x + this.width;
      }
      get top() {
        return this.y;
      }
      get bottom() {
        return this.y + this.height;
      }
    } as unknown as typeof DOMRect;
    Element.prototype.getBoundingClientRect = function () {
      if (this.matches('.daf-word')) return boxOf(this as HTMLElement);
      return new DOMRect(0, 0, 0, this.matches('.daf-main .daf-text') ? gemaraEnd : 0);
    };
    Range.prototype.getClientRects = function () {
      const word = this.startContainer.parentElement?.closest<HTMLElement>('.daf-word');
      return (word ? [boxOf(word)] : []) as unknown as DOMRectList;
    };
  });
  afterEach(() => {
    Element.prototype.getBoundingClientRect = realBox;
    Range.prototype.getClientRects = realRects;
  });

  const fitPage = () =>
    fitPrinted(document.createElement('div'), page, texts, 'a', {
      width: 520,
      fontSize: { main: 14, side: 9.267 },
      credit: { name: 'TorahApp', link: 'https://torahlm.org' },
    });
  // 4 lines above the Gemara and 49 beside it, at the print's commentary spacing.
  const tosafotNarrowEnd = 53 * 0.0242 * 520;
  const lastTosafotLine = String(Math.max(...blockWords(page.blocks[2]).lineOf));

  it('keeps the print plan of a page that fits, at the usual rounding and height', () => {
    const plan = fitPage()?.plan;
    expect(plan?.options.fontSize).toEqual({ main: 14, side: 9.27 });
    expect(plan?.totalHeight).toBeCloseTo(page.heightOfWidth * 520, 5);
  });

  it('gives up the plan when a commentary runs over the Gemara', () => {
    move = (box, col) => (col === 'outer' ? { ...box, right: LEFT.main + 50 } : box);
    expect(fitPage()).toBeNull();
  });

  it("holds a commentary narrow until the Gemara's last line has ended", () => {
    // Tosafot's narrow stretch ends 10px above the Gemara's end, and its next
    // line runs under the Gemara unless a pause holds it back.
    gemaraEnd = tosafotNarrowEnd + 10;
    move = (box, col, word) =>
      col === 'outer' &&
      !word.closest('.daf-root')?.querySelector('.daf-outer .daf-gap:not(.daf-empty)')
        ? { ...box, right: LEFT.main + 50 }
        : box;
    const spacers = fitPage()?.plan.spacers;
    expect(spacers?.outerGap).toBeGreaterThan(9.5);
    expect(spacers?.outerGap).toBeLessThan(10.5);
  });

  it('adds no pause to a page that fits without one', () => {
    gemaraEnd = tosafotNarrowEnd + 10;
    expect(fitPage()?.plan.spacers.outerGap).toBeUndefined();
  });

  it('rounds the type size down when rounding up makes the columns collide', () => {
    move = (box, col, _word, size) =>
      col === 'outer' && size > 9.267 ? { ...box, right: LEFT.main + 50 } : box;
    expect(fitPage()?.plan.options.fontSize.side).toBe(9.26);
  });

  it('rounds the type size down when rounding up makes a line wrap', () => {
    // The last word of Rashi's first line drops to a row of its own.
    move = (box, col, word, size) => {
      const wraps =
        col === 'inner' &&
        size > 9.267 &&
        word.dataset.line === '0' &&
        (word.nextElementSibling as HTMLElement | null)?.className === 'daf-pl';
      return wraps ? { ...box, top: box.top + 5, bottom: box.bottom + 5 } : box;
    };
    const report = fitPage();
    expect(report?.plan.options.fontSize.side).toBe(9.26);
    expect(report?.wraps.inner).toBe(0);
  });

  it('makes the page tall enough for a line that falls below the print', () => {
    move = (box, col, word) =>
      col === 'outer' && word.dataset.line === lastTosafotLine
        ? { ...box, top: 900, bottom: 907 }
        : box;
    expect(fitPage()?.plan.totalHeight).toBe(907);
  });
});
