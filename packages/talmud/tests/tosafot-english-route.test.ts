import { afterEach, describe, expect, it, vi } from 'vitest';
import { getTosafotEnglishCached } from '../src/worker/source-cache';
import fixture from './fixtures/tosafot-english.json';

const VERSION = 'Tanslation by Rabbi Ephraim Piekarski';

function kvStore() {
  const store = new Map<string, string>();
  return {
    store,
    kv: {
      get: async (key: string) => store.get(key) ?? null,
      put: async (key: string, value: string) => void store.set(key, value),
    } as unknown as KVNamespace,
  };
}

function sefariaAnswers(license: string, status = 200) {
  const text = [[], [fixture.comments['Bava Batra 21a:2:1'].en]];
  const call = vi.fn(
    async (_url: string) =>
      new Response(JSON.stringify({ versions: [{ versionTitle: VERSION, license, text }] }), {
        status,
      }),
  );
  vi.stubGlobal('fetch', call);
  return call;
}

afterEach(() => vi.unstubAllGlobals());

describe('getTosafotEnglishCached', () => {
  it('asks Sefaria for the named version once and keeps the phrases', async () => {
    const call = sefariaAnswers('CC-BY-NC');
    const { kv, store } = kvStore();
    const first = await getTosafotEnglishCached(kv, 'Bava Batra', '21a');
    expect(first?.comments['2:1']).toHaveLength(4);
    expect(decodeURIComponent(call.mock.calls[0][0])).toContain(`version=english|${VERSION}`);
    expect(await getTosafotEnglishCached(kv, 'Bava Batra', '21a')).toEqual(first);
    expect(call).toHaveBeenCalledTimes(1);
    expect([...store.keys()]).toEqual(['tosafot-en:v1:Bava Batra:21a']);
  });

  it('keeps a whole comment where nobody worked phrase by phrase', async () => {
    const { en } = fixture.comments['Bava Kamma 17a:1:1'];
    const phrases = fixture.comments['Bava Batra 21a:2:1'].en;
    const versions = [
      { versionTitle: 'Sefaria Community Translation', license: 'CC0', text: [[en, 'Second']] },
      { versionTitle: 'Tosafot, Translated by Jan Buckler.', license: 'CC-BY', text: [[en], [en]] },
      { versionTitle: VERSION, license: 'CC-BY-NC', text: [[], [phrases]] },
    ];
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ versions }))),
    );
    const page = await getTosafotEnglishCached(kvStore().kv, 'Bava Batra', '21a');
    expect(page?.comments['2:1']).toHaveLength(4);
    expect(Object.keys(page?.whole ?? {}).sort()).toEqual(['1:1', '1:2']);
    expect(page?.whole['1:1'].by).toBe('buckler');
    expect(page?.whole['1:1'].html).toContain('<b>Thirty-six thousand [men].</b>');
    // His footnote is a note, not part of the text.
    expect(page?.whole['1:1'].html).not.toContain('footnote');
    expect(page?.whole['1:2']).toEqual({ by: 'community', html: 'Second' });
  });

  it('leaves out a translation known to be filed under the wrong comment', async () => {
    const text = [...Array(11).fill([]), ['Another comment', 'Kept']];
    const versions = [
      { versionTitle: 'Tosafot, Translated by Jan Buckler.', license: 'CC-BY', text },
      { versionTitle: 'Sefaria Community Translation', license: 'CC0', text },
    ];
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ versions }))),
    );
    const page = await getTosafotEnglishCached(kvStore().kv, 'Berakhot', '3a');
    expect(Object.keys(page?.whole ?? {})).toEqual(['12:2']);
  });

  it('shows nothing when the licence is not the one we credit', async () => {
    sefariaAnswers('unknown');
    expect(await getTosafotEnglishCached(kvStore().kv, 'Bava Batra', '21a')).toEqual({
      comments: {},
      whole: {},
    });
  });

  it('saves an empty answer for a page without Tosafot', async () => {
    const call = sefariaAnswers('CC-BY-NC', 404);
    const { kv } = kvStore();
    expect(await getTosafotEnglishCached(kv, 'Bava Batra', '112b')).toEqual({
      comments: {},
      whole: {},
    });
    await getTosafotEnglishCached(kv, 'Bava Batra', '112b');
    expect(call).toHaveBeenCalledTimes(1);
  });

  it('does not save a failed request', async () => {
    sefariaAnswers('CC-BY-NC', 503);
    const { kv, store } = kvStore();
    expect(await getTosafotEnglishCached(kv, 'Bava Batra', '21a')).toBeNull();
    expect(store.size).toBe(0);
  });
});
