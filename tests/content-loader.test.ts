import { afterEach, describe, expect, it, vi } from 'vitest';
import extraScenariosPack from '../public/packs/extra-scenarios.json';
import { setLocale } from '../src/i18n/locale';
import {
  MAX_PACK_BYTES,
  MAX_PACK_FILES,
  clearDynamicPackCache,
  fetchDynamicPack,
  parseDynamicPack,
  type DynamicPackJSON,
} from '../src/game/content-loader';

function makeValidPack(overrides: Partial<DynamicPackJSON['scenarios'][0]> = {}): DynamicPackJSON {
  return {
    version: 1,
    packId: 'test-pack',
    scenarios: [
      {
        id: 'demo-scenario',
        title: '示範場景',
        titleEn: 'Demo Scenario',
        summary: '測試用摘要',
        summaryEn: 'Test summary',
        goals: ['目標一'],
        goalsEn: ['Goal 1'],
        startDir: '/home/apprentice/demo',
        files: {
          'home/apprentice/demo/README.txt': 'hello\n',
        },
        ...overrides,
      },
    ],
  };
}

afterEach(() => {
  clearDynamicPackCache();
  setLocale('zh-TW');
});

describe('parseDynamicPack：靜態 JSON 擴充包驗證與資安邊界', () => {
  it('成功解析 public/packs/extra-scenarios.json 示範擴充包', () => {
    const raw = JSON.stringify(extraScenariosPack);
    const res = parseDynamicPack(raw);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.pack.scenarios.length).toBeGreaterThanOrEqual(1);
    const sc = res.pack.scenarios[0];
    expect(sc.id).toBe('ci-build-failure');
    expect(sc.title).toContain('CI');
    expect(sc.titleEn).toContain('CI');
    expect(sc.startDir).toBe('/home/apprentice/ci-lab');
    expect(Object.keys(sc.files)).toContain('home/apprentice/ci-lab/.github/workflows/ci.yml');
  });

  it('防原型污染：阻擋 __proto__、constructor 與 prototype 鍵名（字串與物件輸入）', () => {
    const protoJson = '{"scenarios":[{"id":"x","title":"a","titleEn":"a","summary":"s","summaryEn":"s","goals":[],"goalsEn":[],"startDir":"/home/apprentice","files":{"__proto__":"evil"}}]}';
    const r1 = parseDynamicPack(protoJson);
    expect(r1.ok).toBe(false);
    if (!r1.ok) {
      expect(r1.errorZh).toContain('__proto__');
      expect(r1.errorEn).toContain('__proto__');
    }

    const ctorJson = '{"constructor":{"polluted":true},"scenarios":[]}';
    const r2 = parseDynamicPack(ctorJson);
    expect(r2.ok).toBe(false);
    if (!r2.ok) {
      expect(r2.errorEn).toContain('constructor');
    }

    const protoObj = makeValidPack();
    (protoObj as unknown as Record<string, unknown>)['prototype'] = { polluted: true };
    const r3 = parseDynamicPack(protoObj);
    expect(r3.ok).toBe(false);
    if (!r3.ok) {
      expect(r3.errorEn).toContain('prototype');
    }
  });

  it('檔案數量限制：64 個檔案通過、65 個檔案拒絕', () => {
    const okFiles: Record<string, string> = {};
    for (let i = 0; i < MAX_PACK_FILES; i++) okFiles[`home/apprentice/f${i}.txt`] = 'ok';
    expect(parseDynamicPack(makeValidPack({ files: okFiles })).ok).toBe(true);

    const tooManyFiles: Record<string, string> = { ...okFiles, 'home/apprentice/overflow.txt': 'x' };
    const res = parseDynamicPack(makeValidPack({ files: tooManyFiles }));
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errorZh).toContain(String(MAX_PACK_FILES));
      expect(res.errorEn).toContain(String(MAX_PACK_FILES));
    }
  });

  it('總大小限制：超過 256 KB 拒絕載入（字串與物件輸入）', () => {
    const bigContent = 'A'.repeat(MAX_PACK_BYTES + 1024);
    const bigPack = makeValidPack({ files: { 'home/apprentice/big.txt': bigContent } });

    const rObj = parseDynamicPack(bigPack);
    expect(rObj.ok).toBe(false);
    if (!rObj.ok) {
      expect(rObj.errorZh).toContain('256 KB');
      expect(rObj.errorEn).toContain('256 KB');
    }

    const rStr = parseDynamicPack(JSON.stringify(bigPack));
    expect(rStr.ok).toBe(false);
  });

  it('阻擋路徑穿越（..、反斜線、leading /）與不安全 startDir', () => {
    const r1 = parseDynamicPack(makeValidPack({ files: { '../etc/passwd': 'root:x' } }));
    expect(r1.ok).toBe(false);
    if (!r1.ok) {
      expect(r1.errorZh).toContain('..');
      expect(r1.errorEn).toContain('..');
    }

    const r2 = parseDynamicPack(makeValidPack({ files: { 'home/apprentice/../../secret': 'nope' } }));
    expect(r2.ok).toBe(false);

    const r3 = parseDynamicPack(makeValidPack({ files: { '/etc/hosts': '127.0.0.1' } }));
    expect(r3.ok).toBe(false);

    const r4 = parseDynamicPack(makeValidPack({ startDir: '/home/apprentice/../../root' }));
    expect(r4.ok).toBe(false);
  });

  it('錯誤訊息依語系切換繁中與英文', () => {
    setLocale('zh-TW');
    const zh = parseDynamicPack('{bad json');
    expect(zh.ok).toBe(false);
    if (!zh.ok) expect(zh.error).toBe(zh.errorZh);

    setLocale('en');
    const en = parseDynamicPack('{bad json');
    expect(en.ok).toBe(false);
    if (!en.ok) expect(en.error).toBe(en.errorEn);
  });
});

describe('fetchDynamicPack：HTTP 按需載入、快取與離線安全降級', () => {
  it('在 http:/https: 環境下可動態載入並使用記憶體快取', async () => {
    const payload = JSON.stringify(makeValidPack());
    const mockFetch = vi.fn(async () => new Response(payload, { status: 200 }));

    const r1 = await fetchDynamicPack('./packs/extra-scenarios.json', {
      protocol: 'https:',
      fetchImpl: mockFetch as unknown as typeof fetch,
    });
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;
    expect(r1.status).toBe('loaded');
    expect(mockFetch).toHaveBeenCalledTimes(1);

    const r2 = await fetchDynamicPack('./packs/extra-scenarios.json', {
      protocol: 'https:',
      fetchImpl: mockFetch as unknown as typeof fetch,
    });
    expect(r2.ok).toBe(true);
    if (!r2.ok) return;
    expect(r2.status).toBe('cached');
    expect(mockFetch).toHaveBeenCalledTimes(1);

    const r3 = await fetchDynamicPack('./packs/extra-scenarios.json', {
      protocol: 'https:',
      forceRefresh: true,
      fetchImpl: mockFetch as unknown as typeof fetch,
    });
    expect(r3.ok).toBe(true);
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it('在 file:// 離線環境下安全降級，不呼叫 fetch 也不拋例外', async () => {
    const mockFetch = vi.fn();
    const res = await fetchDynamicPack('./packs/extra-scenarios.json', {
      protocol: 'file:',
      fetchImpl: mockFetch as unknown as typeof fetch,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.status).toBe('offline-unsupported');
      expect(res.errorZh).toContain('file://');
      expect(res.errorEn).toContain('file://');
    }
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('網路失敗或 HTTP 錯誤時安全降級回傳 network-error，不拋未處理例外', async () => {
    const failFetch = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    });
    const r1 = await fetchDynamicPack('./packs/extra-scenarios.json', {
      protocol: 'https:',
      fetchImpl: failFetch as unknown as typeof fetch,
    });
    expect(r1.ok).toBe(false);
    if (!r1.ok) expect(r1.status).toBe('network-error');

    const notFoundFetch = vi.fn(async () => new Response('Not Found', { status: 404 }));
    const r2 = await fetchDynamicPack('./packs/missing.json', {
      protocol: 'http:',
      fetchImpl: notFoundFetch as unknown as typeof fetch,
    });
    expect(r2.ok).toBe(false);
    if (!r2.ok) {
      expect(r2.status).toBe('network-error');
      expect(r2.errorEn).toContain('404');
    }
  });
});
