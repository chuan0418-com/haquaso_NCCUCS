/** 中後段與專家指令引擎單元測試：Linux 系統、文字四神器、YAML 校驗、SSH 遠端與 Git 擴充。 */
import { describe, expect, it } from 'vitest';
import { validateYaml } from '../src/engine/extra-commands';
import { HOME } from '../src/engine/path';
import { runLine } from '../src/engine/shell';
import type { World } from '../src/engine/types';
import { buildVfs } from '../src/engine/vfs';

function makeWorld(extra: Record<string, string | null> = {}, cwd = HOME): World {
  return {
    fs: buildVfs(HOME, {
      'a.txt': 'hello world\n',
      ...extra,
    }),
    cwd,
    git: null,
  };
}

function out(w: World, cmd: string): string {
  return runLine(w, cmd)
    .lines.map((l) => l.text)
    .join('\n');
}

describe('權限、身分與環境（sudo / su / id / chown / alias / PATH）', () => {
  it('sudo 可讀取 /root 機密檔，普通身分會被 Permission denied', () => {
    const w = makeWorld();
    w.fs.write('/root/secret.txt', 'TOP_SECRET\n');
    w.fs.setMode('/root', 0o700);
    w.fs.setOwner('/root', 'root');
    w.fs.setMode('/root/secret.txt', 0o600);
    w.fs.setOwner('/root/secret.txt', 'root');

    const denied = runLine(w, 'cat /root/secret.txt');
    expect(denied.ok).toBe(false);
    expect(denied.lines.map((l) => l.text).join('\n')).toContain('Permission denied');

    const ok = runLine(w, 'sudo cat /root/secret.txt');
    expect(ok.ok).toBe(true);
    expect(ok.lines.map((l) => l.text).join('\n')).toBe('TOP_SECRET');
    expect(w.user).not.toBe('root');
  });

  it('id、su 與 exit 切換身分並還原；sudo chown 變更擁有者', () => {
    const w = makeWorld({ 'key.txt': 'k\n' });
    w.fs.setOwner(HOME + '/key.txt', 'root');
    expect(out(w, 'id')).toContain('uid=1000(apprentice)');
    expect(runLine(w, 'chown apprentice key.txt').ok).toBe(false);
    expect(runLine(w, 'sudo chown apprentice key.txt').ok).toBe(true);
    expect(w.fs.owner(HOME + '/key.txt')).toBe('apprentice');

    runLine(w, 'su guard');
    expect(out(w, 'whoami')).toContain('guard');
    runLine(w, 'exit');
    expect(out(w, 'whoami')).toContain('apprentice');
  });

  it('alias、source ~/.bashrc 與 PATH 自訂可執行檔運作正常', () => {
    const w = makeWorld({
      '.bashrc': 'export PATH="$HOME/my_tools:$PATH"\nalias ll=\'ls -la\'\n',
      'my_tools/greet': '#!/bin/bash\necho "HELLO_TOOL"\n',
    });
    w.fs.setMode(HOME + '/my_tools/greet', 0o755);
    runLine(w, 'source ~/.bashrc');
    expect(out(w, 'greet')).toBe('HELLO_TOOL');
    expect(out(w, 'll')).toContain('.bashrc');
  });
});

describe('程序管理（ps / top / kill / & / jobs）', () => {
  it('ps aux、top、kill 溫和停機與 kill -9 強制封印頑固程序', () => {
    const w = makeWorld();
    w.procs = [
      { pid: 418, user: 'apprentice', cpu: 90, mem: 20, cmd: 'runaway_golem', state: 'running' },
      { pid: 666, user: 'apprentice', cpu: 99, mem: 40, cmd: 'stubborn_golem', state: 'stubborn' },
    ];
    expect(out(w, 'ps aux')).toContain('runaway_golem');
    expect(out(w, 'top')).toContain('stubborn_golem');

    runLine(w, 'kill 418');
    expect(w.procs.find((p) => p.pid === 418)?.state).toBe('stopped');

    runLine(w, 'kill 666');
    expect(w.procs.find((p) => p.pid === 666)?.state).toBe('stubborn');

    runLine(w, 'kill -9 666');
    expect(w.procs.find((p) => p.pid === 666)?.state).toBe('stopped');
  });

  it('背景執行 & 與 jobs 正常運作', () => {
    const w = makeWorld();
    expect(out(w, 'mist_scan &')).toMatch(/\[1\] \d+/);
    expect(out(w, 'jobs')).toContain('mist_scan');
  });
});

describe('工匠工具箱（apt / tar / ln -s / df / du / uname / history）', () => {
  it('sudo apt update && sudo apt install rune-radar 解鎖工具', () => {
    const w = makeWorld();
    expect(runLine(w, 'rune-radar').ok).toBe(false);
    expect(runLine(w, 'sudo apt update').ok).toBe(true);
    expect(runLine(w, 'sudo apt install rune-radar').ok).toBe(true);
    expect(out(w, 'rune-radar')).toContain('古老晶石');
  });

  it('tar -czf 打包與 tar -xzf 解包保留檔案內容', () => {
    const w = makeWorld({
      'pack/a.txt': 'alpha\n',
      'pack/b.txt': 'beta\n',
      'dest/': null,
    });
    expect(runLine(w, 'tar -czf pack.tar.gz pack').ok).toBe(true);
    runLine(w, 'mv pack.tar.gz dest/ && cd dest && tar -xzf pack.tar.gz');
    expect(w.fs.read(HOME + '/dest/pack/a.txt')).toBe('alpha\n');
    expect(w.fs.read(HOME + '/dest/pack/b.txt')).toBe('beta\n');
  });

  it('ln -s 與 ln -sf 建立符號連結並穿透讀取內容', () => {
    const w = makeWorld({ 'deep/config.txt': 'DEPTH=300m\n' });
    expect(runLine(w, 'ln -s /home/apprentice/deep/config.txt quick.txt').ok).toBe(true);
    expect(out(w, 'ls -l quick.txt')).toContain('lrwxrwxrwx');
    expect(out(w, 'ls -l quick.txt')).toContain('-> /home/apprentice/deep/config.txt');
    expect(out(w, 'cat quick.txt')).toBe('DEPTH=300m');
    expect(runLine(w, 'ln -sf /home/apprentice/deep/config.txt quick.txt').ok).toBe(true);
  });

  it('df -h、du -sh、uname -a 與 history 正常回傳', () => {
    const w = makeWorld({ 'logs_archive/a.log': 'x\n' });
    w.history = ['pwd', 'ls'];
    expect(out(w, 'df -h')).toContain('/home');
    expect(out(w, 'du -sh logs_archive')).toContain('420M');
    expect(out(w, 'uname -a')).toContain('ShellandiaLinux');
    expect(out(w, 'history')).toContain('pwd');
  });
});

describe('專家文本四神器與遠端（find / xargs / grep -E / sed / awk / curl | jq / check_yaml / ssh）', () => {
  it('find -name 搭配 xargs 與 -exec 批次讀取', () => {
    const w = makeWorld({
      'd1/p1.rune': 'STAR\n',
      'd2/p2.rune': 'FORGE\n',
      'd2/ignore.txt': 'NO\n',
    });
    expect(out(w, 'find . -name "*.rune" | xargs cat')).toBe('STAR\nFORGE');
    expect(out(w, 'find . -name "*.rune" -exec cat {} +')).toBe('STAR\nFORGE');
  });

  it('grep -E 與 sed 管線過濾取代', () => {
    const w = makeWorld({
      'spells.txt': 'SPELL-104 shade\nNOTE: x\nSPELL-208 shade\n',
    });
    const res = out(w, "grep -E '^SPELL-[0-9]{3}' spells.txt | sed 's/shade/shadow/g'");
    expect(res).toBe('SPELL-104 shadow\nSPELL-208 shadow');
  });

  it('awk 分欄、條件過濾與 END 加總', () => {
    const w = makeWorld({
      'ore.txt': 'copper a 120\nsilver b 85\nquartz a 195\n',
    });
    expect(out(w, "awk '{print $1, $3}' ore.txt")).toBe('copper 120\nsilver 85\nquartz 195');
    expect(out(w, "awk '$3 >= 100 {print $1}' ore.txt")).toBe('copper\nquartz');
    expect(out(w, "awk '{sum += $3} END {print sum}' ore.txt")).toBe('400');
  });

  it('離線 curl 串接 jq 解析並篩選 JSON', () => {
    const w = makeWorld();
    const res = out(w, "curl -s http://beacon.shellandia/api/status | jq -r '.beacons[] | select(.status == \"warning\") | .name'");
    expect(res).toBe('mist_beacon\necho_tower');
  });

  it('check_yaml 抓出 Tab、漏空白與縮排錯誤，並驗證合法 YAML', () => {
    const broken = 'name: dawn_patrol\nschedule:\n  cron: "0 6 * * *"\n    enabled:true\nsteps:\n- name: a\n  run: ./a.sh\n - name: b\n    run: echo ok\n';
    expect(validateYaml(broken).ok).toBe(false);
    expect(validateYaml('name:\tdawn\n').ok).toBe(false);

    const fixed = 'name: dawn_patrol\nschedule:\n  cron: "0 6 * * *"\n  enabled: true\nsteps:\n  - name: a\n    run: ./a.sh\n  - name: b\n    run: echo ok\n';
    expect(validateYaml(fixed).ok).toBe(true);

    const w = makeWorld({ 'ritual.yml': fixed });
    expect(runLine(w, 'check_yaml ritual.yml').ok).toBe(true);
  });

  it('ssh-keygen、~/.ssh/config、scp、rsync 與 ssh 遠端連線完整運作', () => {
    const w = makeWorld({ 'patch.txt': 'BOOST=+50\n' });
    w.remotes = { star: { host: '10.0.7.42', user: 'apprentice', files: {} } };
    expect(runLine(w, 'ssh-keygen -t ed25519').ok).toBe(true);
    expect(w.fs.isFile(HOME + '/.ssh/id_ed25519.pub')).toBe(true);
    w.fs.write(HOME + '/.ssh/config', 'Host star\n  HostName 10.0.7.42\n  User apprentice\n  IdentityFile ~/.ssh/id_ed25519\n');
    expect(runLine(w, 'scp patch.txt star:/srv/beacon/').ok).toBe(true);
    expect(out(w, 'ssh star "cat /srv/beacon/patch.txt"')).toBe('BOOST=+50');

    // 互動式 ssh 進入與 exit 離開
    expect(runLine(w, 'ssh star').ok).toBe(true);
    expect(w.sshHost).toBe('star');
    expect(out(w, 'cat /srv/beacon/patch.txt')).toBe('BOOST=+50');
    expect(runLine(w, 'exit').ok).toBe(true);
    expect(w.sshHost).toBeNull();
  });

  it('git show --stat 與 HEAD@{1} reflog 解析正常運作', () => {
    const w = makeWorld({ 'a.txt': 'v1\n' });
    runLine(w, 'git init && git add a.txt && git commit -m "c1"');
    runLine(w, 'echo v2 > a.txt && git add a.txt && git commit -m "c2"');
    expect(out(w, 'git show --stat HEAD')).toContain('a.txt');
    runLine(w, 'git reset --hard HEAD~1');
    expect(w.fs.read(HOME + '/a.txt')).toBe('v1\n');
    expect(runLine(w, 'git reset --hard HEAD@{1}').ok).toBe(true);
    expect(w.fs.read(HOME + '/a.txt')).toBe('v2\n');
  });
});
