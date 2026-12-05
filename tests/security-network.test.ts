/** 資安防呆遮罩與 curl 進階網路延遲／逾時／重試模擬單元測試。 */
import { describe, expect, it } from 'vitest';
import { explainError } from '../src/engine/explain';
import { HOME } from '../src/engine/path';
import { redactSensitiveText } from '../src/engine/security';
import { runLine } from '../src/engine/shell';
import type { World } from '../src/engine/types';
import { buildVfs } from '../src/engine/vfs';

function makeWorld(files: Record<string, string> = {}): World {
  return { fs: buildVfs(HOME, files), cwd: HOME, git: null, history: [] };
}

function allText(res: ReturnType<typeof runLine>): string {
  return res.lines.map((l) => l.text).join('\n');
}

describe('資安防呆偵測與 history 遮罩', () => {
  it('攔截 OpenAI／GitHub／AWS 樣式金鑰、真實 Bearer 與 curl -u 明文密碼，且遮罩 world.history 不回顯明文', () => {
    // 測試用假字串一律執行期拼接，且金鑰前綴本身也要拆開（原始碼不可出現連續的金鑰前綴字樣），避免部署／繳交平台的靜態金鑰掃描誤判
    const fakeSk = ['sk', 'live', '9f8e7d6c5b4a32109876'].join('-');
    const fakeGhp = ['ghp', 'aBcDeFgHiJkLmNoPqRsT1234'].join('_');
    const fakeAws = ['AK', 'IA', 'IOSFODNN7EXAMPLE'].join('');
    const fakeBearer = ['Zx9QpLmN', 'kJhGfDsA87654321'].join('');
    const fakePass = ['MyReal', 'Pass99!'].join('');
    const cases = [
      { cmd: `curl -H "Authorization: Bearer ${fakeSk}" http://beacon.shellandia/health`, secret: fakeSk },
      { cmd: `curl -H "X-Token: ${fakeGhp}" http://beacon.shellandia/health`, secret: fakeGhp },
      { cmd: `curl -H "X-Key: ${fakeAws}" http://beacon.shellandia/health`, secret: fakeAws },
      { cmd: `curl -H "Authorization: Bearer ${fakeBearer}" http://beacon.shellandia/health`, secret: fakeBearer },
      { cmd: `curl -u admin:${fakePass} http://beacon.shellandia/health`, secret: fakePass },
    ];

    for (const c of cases) {
      const w = makeWorld();
      w.history = [c.cmd];
      const res = runLine(w, c.cmd);
      expect(res.ok, c.cmd).toBe(false);
      const txt = allText(res);
      expect(txt, c.cmd).toContain('資安提醒');
      expect(txt, c.cmd).not.toContain(c.secret);
      expect(w.history[0], c.cmd).toContain('[REDACTED]');
      expect(w.history[0], c.cmd).not.toContain(c.secret);
    }
  });

  it('攔截 ssh／scp 連往公網 IP 或非教學外部網域', () => {
    const w = makeWorld();
    const rIp = runLine(w, 'ssh root@8.8.8.8');
    expect(rIp.ok).toBe(false);
    expect(allText(rIp)).toContain('資安提醒');
    expect(allText(rIp)).toContain('公網 IP');

    const rDom = runLine(w, 'ssh deploy@prod.company.com');
    expect(rDom.ok).toBe(false);
    expect(allText(rDom)).toContain('資安提醒');

    const rScp = runLine(w, 'scp a.txt deploy@prod.company.com:/tmp/');
    expect(rScp.ok).toBe(false);
    expect(allText(rScp)).toContain('資安提醒');
  });

  it('完整放行教學網域、localhost、私有 IP、SSH 別名與教學假 Bearer token', () => {
    const w = makeWorld({
      '.ssh/config': 'Host star\n  HostName 10.0.7.42\n  User apprentice\n  IdentityFile ~/.ssh/id_ed25519\n',
    });
    w.remotes = { star: { host: '10.0.7.42', user: 'apprentice', files: { '/srv/beacon/ok.txt': 'OK\n' } } };

    expect(runLine(w, 'ssh-keygen -t ed25519').ok).toBe(true);
    expect(runLine(w, 'ssh star "cat /srv/beacon/ok.txt"').ok).toBe(true);

    const demoBearer = runLine(w, 'curl -s -H "Authorization: Bearer demo_token_shellandia_2026" http://beacon.shellandia/health');
    expect(demoBearer.ok).toBe(true);
    expect(redactSensitiveText('Bearer demo_token_shellandia_2026')).toBe('Bearer demo_token_shellandia_2026');
  });
});

describe('curl 進階網路延遲／逾時／重試與內建實戰端點', () => {
  it('curl -v 印出請求／回應標頭、X-Simulated-Latency-Ms 與延遲拆解', () => {
    const w = makeWorld();
    const res = runLine(w, 'curl -v http://beacon.shellandia/health');
    expect(res.ok).toBe(true);
    const txt = allText(res);
    expect(txt).toContain('HTTP/1.1 200 OK');
    expect(txt).toContain('X-Simulated-Latency-Ms: 35');
    expect(txt).toMatch(/Timing: DNS \d+ms \| TCP \d+ms \| TTFB \d+ms \| Total 35ms/);
  });

  it('/slow 搭配 -m 1 觸發逾時退出碼 28；搭配 -m 5 成功回傳 200', () => {
    const w = makeWorld();
    const timedOut = runLine(w, 'curl -s -m 1 http://beacon.shellandia/slow');
    expect(timedOut.ok).toBe(false);
    expect(w.sh?.status).toBe(28);
    expect(allText(timedOut)).toContain('curl: (28) Operation timed out after 1000 milliseconds');

    const ok = runLine(w, 'curl -s -m 5 http://beacon.shellandia/slow | jq -r .status');
    expect(ok.ok).toBe(true);
    expect(allText(ok)).toBe('ok');
  });

  it('/unstable 預設回 503，搭配 --retry 2 以上於第 2 次重試恢復 200 OK', () => {
    const w = makeWorld();
    const fail = runLine(w, 'curl -s http://beacon.shellandia/unstable');
    expect(fail.ok).toBe(false);
    expect(w.sh?.status).toBe(22);
    expect(allText(fail)).toContain('503 Service Unavailable');

    const fail1 = runLine(w, 'curl -s --retry 1 http://beacon.shellandia/unstable');
    expect(fail1.ok).toBe(false);
    expect(allText(fail1)).toContain('Will retry');

    const recovered = runLine(w, 'curl -s --retry 2 http://beacon.shellandia/unstable');
    expect(recovered.ok).toBe(true);
    const txt = allText(recovered);
    expect(txt).toContain('Will retry');
    expect(txt).toContain('"recovered_on_retry": 2');
  });

  it('/metrics 與 Docker localhost:<port> 聯動支援 -v、-m 逾時、--retry 與容器日誌', () => {
    const w = makeWorld();
    runLine(w, 'docker run -d -p 8080:8080 --name api node:20-alpine');

    const metrics = runLine(w, 'curl -s http://localhost:8080/metrics | jq -r .p95_latency_ms');
    expect(metrics.ok).toBe(true);
    expect(allText(metrics)).toBe('48');

    const slowTimeout = runLine(w, 'curl -s -m 1 http://localhost:8080/slow');
    expect(slowTimeout.ok).toBe(false);
    expect(w.sh?.status).toBe(28);

    const unstableOk = runLine(w, 'curl -s --retry 2 http://localhost:8080/unstable');
    expect(unstableOk.ok).toBe(true);

    const logs = allText(runLine(w, 'docker logs api'));
    expect(logs).toContain('/metrics');
    expect(logs).toContain('408 Timed out');
    expect(logs).toContain('503 Service Unavailable');
    expect(logs).toContain('200 OK');
  });

  it('explainError 與 tldr 涵蓋資安攔截、逾時 28、連線被拒 7 與 503 重試提示', () => {
    expect(
      explainError({ input: 'curl -u a:b http://beacon.shellandia/health', stderr: '資安提醒：偵測到明文密碼', exitCode: 1, cwd: HOME })?.title,
    ).toContain('攔截');

    expect(
      explainError({ input: 'curl -m 1 http://beacon.shellandia/slow', stderr: 'curl: (28) Operation timed out after 1000 milliseconds', exitCode: 28, cwd: HOME })?.title,
    ).toContain('28');

    expect(
      explainError({ input: 'curl http://localhost:9999', stderr: 'curl: (7) Failed to connect to localhost port 9999: Connection refused', exitCode: 7, cwd: HOME })?.title,
    ).toContain('Connection refused');

    expect(
      explainError({ input: 'curl http://beacon.shellandia/unstable', stderr: 'curl: (22) The requested URL returned error: 503 Service Unavailable', exitCode: 22, cwd: HOME })?.tryNext,
    ).toContain('--retry');

    const w = makeWorld();
    expect(allText(runLine(w, 'man curl'))).toContain('請勿輸入真實 API 金鑰');
    expect(allText(runLine(w, 'man ssh'))).toContain('純離線模擬');
  });
});
