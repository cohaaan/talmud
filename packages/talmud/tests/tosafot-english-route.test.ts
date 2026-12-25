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

  it('shows nothing when the licence is not the one we credit', async () => {
    sefariaAnswers('unknown');
    expect(await getTosafotEnglishCached(kvStore().kv, 'Bava Batra', '21a')).toEqual({
      comments: {},
    });
  });

  it('saves an empty answer for a page without Tosafot', async () => {
    const call = sefariaAnswers('CC-BY-NC', 404);
    const { kv } = kvStore();
    expect(await getTosafotEnglishCached(kv, 'Bava Batra', '112b')).toEqual({ comments: {} });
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
