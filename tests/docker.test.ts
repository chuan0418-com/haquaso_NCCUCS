/** 離線 Docker 與 Docker Compose 模擬引擎單元測試（含 curl localhost:<port> 聯動、tldr/man 與 Tab 補完）。 */
import { describe, expect, it } from 'vitest';
import { complete } from '../src/engine/complete';
import { HOME } from '../src/engine/path';
import { runLine } from '../src/engine/shell';
import type { World } from '../src/engine/types';
import { buildVfs } from '../src/engine/vfs';

function makeWorld(files: Record<string, string> = {}, cwd = HOME): World {
  return { fs: buildVfs(HOME, files), cwd, git: null };
}

function out(w: World, cmd: string): string {
  return runLine(w, cmd).lines.filter((l) => l.kind !== 'err').map((l) => l.text).join('\n');
}

function err(w: World, cmd: string): string {
  return runLine(w, cmd).lines.filter((l) => l.kind === 'err').map((l) => l.text).join('\n');
}

describe('離線 Docker 引擎：images / build / run / ps / logs / exec / stop / rm', () => {
  it('docker images 懶初始化並列出預設基礎映像檔', () => {
    const w = makeWorld();
    expect(w.docker).toBeUndefined();
    const res = runLine(w, 'docker images');
    expect(res.ok).toBe(true);
    const txt = res.lines.map((l) => l.text).join('\n');
    expect(txt).toContain('REPOSITORY');
    expect(txt).toContain('nginx');
    expect(txt).toContain('node');
    expect(txt).toContain('python');
    expect(txt).toContain('redis');
  });

  it('docker build 解析 Dockerfile 建置映像檔；缺少 Dockerfile 時回報錯誤', () => {
    const emptyW = makeWorld();
    const fail = runLine(emptyW, 'docker build -t demo:1.0 .');
    expect(fail.ok).toBe(false);
    expect(fail.lines.map((l) => l.text).join('\n')).toContain('Dockerfile');

    const w = makeWorld({
      'app/Dockerfile': [
        'FROM node:20-alpine',
        'WORKDIR /app',
        'ENV APP_ENV=staging',
        'EXPOSE 3000',
        'CMD ["node", "server.js"]',
      ].join('\n'),
      'app/server.js': 'console.log("hello");\n',
    });
    const ok = runLine(w, 'docker build -t myapp:1.0 app');
    expect(ok.ok).toBe(true);
    const txt = ok.lines.map((l) => l.text).join('\n');
    expect(txt).toContain('FROM node:20-alpine');
    expect(txt).toContain('myapp:1.0');
    expect(out(w, 'docker images')).toContain('myapp');
  });

  it('docker run 啟動容器、檢查映像不存在、名稱重複與 Port 衝突', () => {
    const w = makeWorld();

    const noImg = runLine(w, 'docker run -d nonexistent:9.9');
    expect(noImg.ok).toBe(false);
    expect(noImg.lines.map((l) => l.text).join('\n')).toContain('Unable to find image');

    const r1 = runLine(w, 'docker run -d -p 8080:80 --name web nginx:alpine');
    expect(r1.ok).toBe(true);
    expect(r1.lines[0].text).toMatch(/^[0-9a-f]{12}$/);

    const dupName = runLine(w, 'docker run -d -p 8081:80 --name web nginx:alpine');
    expect(dupName.ok).toBe(false);
    expect(dupName.lines.map((l) => l.text).join('\n')).toContain('already in use');

    const portConflict = runLine(w, 'docker run -d -p 8080:80 --name web2 nginx:alpine');
    expect(portConflict.ok).toBe(false);
    expect(portConflict.lines.map((l) => l.text).join('\n')).toContain('port is already allocated');

    const ps = out(w, 'docker ps');
    expect(ps).toContain('CONTAINER ID');
    expect(ps).toContain('nginx:alpine');
    expect(ps).toContain('0.0.0.0:8080->80/tcp');
    expect(ps).toContain('web');
  });

  it('docker exec 可於執行中容器查環境變數與讀取建置檔，停止後拒絕執行', () => {
    const w = makeWorld({
      'svc/Dockerfile': 'FROM python:3.12-slim\nENV MODE=magic\nEXPOSE 8000\nCMD python app.py\n',
      'svc/app.py': 'print("ok")\n',
    });
    expect(runLine(w, 'docker build -t api:1.0 svc').ok).toBe(true);
    expect(runLine(w, 'docker run -d -p 8000:8000 --name api -e PORT=8000 api:1.0').ok).toBe(true);

    expect(out(w, 'docker exec api env')).toContain('MODE=magic');
    expect(out(w, 'docker exec api env')).toContain('PORT=8000');
    expect(out(w, "docker exec api echo '$MODE'")).toBe('magic');
    expect(out(w, 'docker exec api ls')).toContain('app.py');
    expect(out(w, 'docker exec api cat app.py')).toContain('print("ok")');

    expect(runLine(w, 'docker stop api').ok).toBe(true);
    const execStopped = runLine(w, 'docker exec api env');
    expect(execStopped.ok).toBe(false);
    expect(execStopped.lines.map((l) => l.text).join('\n')).toContain('is not running');
  });

  it('docker stop、docker ps -a 與 docker rm（未停不可刪，加 -f 可強制刪）', () => {
    const w = makeWorld();
    runLine(w, 'docker run -d -p 8080:80 --name web nginx:alpine');

    const rmRunning = runLine(w, 'docker rm web');
    expect(rmRunning.ok).toBe(false);
    expect(rmRunning.lines.map((l) => l.text).join('\n')).toContain('cannot remove a running container');

    expect(runLine(w, 'docker stop web').ok).toBe(true);
    expect(out(w, 'docker ps')).not.toContain('web');
    expect(out(w, 'docker ps -a')).toContain('Exited (0)');

    expect(runLine(w, 'docker rm web').ok).toBe(true);
    expect(out(w, 'docker ps -a')).not.toContain('web');

    runLine(w, 'docker run -d --name tmp redis:7-alpine');
    expect(runLine(w, 'docker rm -f tmp').ok).toBe(true);
    expect(out(w, 'docker ps -a')).not.toContain('tmp');
  });
});

describe('離線 Docker Compose（docker compose 與 docker-compose 別名）', () => {
  it('解析 docker-compose.yml 啟動多服務、查看 ps/logs 並 down 關閉清除', () => {
    const w = makeWorld({
      'api/Dockerfile': 'FROM node:20-alpine\nEXPOSE 3000\nCMD node server.js\n',
      'docker-compose.yml': [
        'services:',
        '  web:',
        '    image: nginx:alpine',
        '    ports:',
        '      - "8080:80"',
        '  api:',
        '    build: ./api',
        '    ports:',
        '      - "3000:3000"',
        '    environment:',
        '      - NODE_ENV=production',
      ].join('\n'),
    });

    const upRes = runLine(w, 'docker compose up -d');
    expect(upRes.ok).toBe(true);
    const psTxt = out(w, 'docker compose ps');
    expect(psTxt).toContain('0.0.0.0:8080->80/tcp');
    expect(psTxt).toContain('0.0.0.0:3000->3000/tcp');

    const logsTxt = out(w, 'docker-compose logs api');
    expect(logsTxt).toContain('api');
    expect(logsTxt).toContain('Listening on port 3000');

    expect(runLine(w, 'docker-compose down').ok).toBe(true);
    expect(out(w, 'docker ps -a')).not.toContain('3000');
  });
});

describe('離線 curl localhost:<port> 與 Docker 容器聯動', () => {
  it('容器啟動後 curl localhost:<port> 回傳健康回應並寫入 docker logs；停止後回傳 Connection refused', () => {
    const w = makeWorld();

    const before = runLine(w, 'curl -s http://localhost:3000/health');
    expect(before.ok).toBe(false);
    expect(err(w, 'curl -s http://localhost:3000/health')).toContain('Connection refused');

    runLine(w, 'docker run -d -p 3000:3000 --name api node:20-alpine');
    const okRes = runLine(w, 'curl -s http://localhost:3000/health | jq -r .status');
    expect(okRes.ok).toBe(true);
    expect(okRes.lines.map((l) => l.text).join('\n')).toBe('ok');

    const okIp = runLine(w, 'curl -s http://127.0.0.1:3000/ping | jq -r .path');
    expect(okIp.ok).toBe(true);
    expect(okIp.lines.map((l) => l.text).join('\n')).toBe('/ping');

    const logs = out(w, 'docker logs api');
    expect(logs).toContain('[HTTP] GET /health 200 OK');
    expect(logs).toContain('[HTTP] GET /ping 200 OK');

    runLine(w, 'docker stop api');
    const after = runLine(w, 'curl -s http://localhost:3000/health');
    expect(after.ok).toBe(false);
    expect(after.lines.map((l) => l.text).join('\n')).toContain('Connection refused');
  });
});

describe('docker 文件（tldr / man）與 Tab 自動補完', () => {
  it('tldr docker、man docker 與 complete() 皆支援 docker 與子指令', () => {
    const w = makeWorld();
    expect(out(w, 'tldr docker')).toContain('docker build');
    expect(out(w, 'tldr docker')).toContain('容器方舟');
    expect(out(w, 'man docker')).toContain('純離線容器化模擬工具');

    expect(complete(w, 'dock').value).toBe('docker');
    expect(complete(w, 'docker im').value).toBe('docker images ');
    expect(complete(w, 'docker compose u').value).toBe('docker compose up ');

    runLine(w, 'docker run -d --name myweb nginx:alpine');
    expect(complete(w, 'docker logs myw').value).toBe('docker logs myweb ');
  });
});
