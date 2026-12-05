/** 離線教學資安防呆與敏感憑證遮罩模組：偵測疑似真實金鑰／密碼／公網 SSH 連線，並將 history 敏感片段遮罩為 [REDACTED]。 */
import { engineText, isEngineEnglish } from './language';
import { HOME, join } from './path';
import type { World } from './types';

export interface SecurityCheckResult {
  blocked: boolean;
  reason?: string;
  kind?: 'api_key' | 'bearer' | 'basic_auth' | 'external_ssh';
}

const DEMO_TOKEN_HINTS = /(demo|example|fake|test|sample|dummy|placeholder|your[_-]|shellandia|xxxx)/i;

// 前綴故意寫成字元類別（s[k]-、A[K]IA）、標籤不寫前綴，讓 src 與 dist 都不含金鑰前綴字樣，避免部署／打包的靜態金鑰掃描誤判。
const SECRET_PATTERNS: Array<{ kind: 'api_key'; label: () => string; re: RegExp }> = [
  { kind: 'api_key', label: () => engineText('疑似真實 API 金鑰', "Possible real API key"), re: /\bs[k]-(?:proj-|ant-|live-|test-)?[A-Za-z0-9_-]{16,}\b/g },
  { kind: 'api_key', label: () => engineText('疑似真實 GitHub 存取權杖', "Possible real GitHub access token"), re: /\b(?:gh[pousr]_[A-Za-z0-9]{16,}|github[_]pat_[A-Za-z0-9_]{16,})\b/g },
  { kind: 'api_key', label: () => engineText('疑似真實 AWS 存取金鑰', "Possible real AWS access key"), re: /\bA[K]IA[0-9A-Z]{16}\b/g },
];

const BEARER_RE = /\b(Bearer\s+)([A-Za-z0-9._~+/=-]{16,})/gi;
const CURL_USER_PASS_RE = /((?:-u|--user)(?:\s+|=)['"]?[^\s:'"]+:)(?!\s)([^\s'"]+)/g;

/** 將字串中的疑似真實憑證片段遮罩為 [REDACTED]。 */
export function redactSensitiveText(text: string): string {
  let out = text;
  for (const p of SECRET_PATTERNS) {
    out = out.replace(p.re, '[REDACTED]');
  }
  out = out.replace(BEARER_RE, (full, prefix: string, tok: string) =>
    DEMO_TOKEN_HINTS.test(tok) ? full : `${prefix}[REDACTED]`,
  );
  out = out.replace(CURL_USER_PASS_RE, (_full, prefix: string) => `${prefix}[REDACTED]`);
  return out;
}

/** 遮罩 world.history 中所有含敏感憑證的指令紀錄。 */
export function redactWorldHistory(world: World): boolean {
  if (!world.history?.length) return false;
  let changed = false;
  for (let i = 0; i < world.history.length; i++) {
    const masked = redactSensitiveText(world.history[i]);
    if (masked !== world.history[i]) {
      world.history[i] = masked;
      changed = true;
    }
  }
  return changed;
}

function isPrivateOrLocalIp(host: string): boolean {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!m) return false;
  const [a, b] = [Number(m[1]), Number(m[2])];
  if (a === 127 || a === 10 || a === 0) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  return false;
}

function isIpv4(host: string): boolean {
  return /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host);
}

function isAllowedTeachingHost(host: string, world: World): boolean {
  const h = host.trim().toLowerCase();
  if (!h) return true;
  if (
    h === 'localhost' ||
    h === '::1' ||
    h === 'shellandia' ||
    h.endsWith('.shellandia') ||
    h.endsWith('.local') ||
    h.endsWith('.internal') ||
    h.endsWith('.test') ||
    h.endsWith('.example') ||
    h === 'example.com' ||
    h === 'example.org'
  ) {
    return true;
  }
  if (isPrivateOrLocalIp(h)) return true;
  // 單字別名（無小數點，例如 star、watchtower、guard、apprentice、demo）屬於教學 SSH config 別名
  if (!h.includes('.')) return true;
  // 檢查 world.remotes 與 ~/.ssh/config 內已登記的教學主機
  if (world.remotes) {
    for (const [k, r] of Object.entries(world.remotes)) {
      if (k.toLowerCase() === h || r.host.toLowerCase() === h) return true;
    }
  }
  const sshCfg = world.fs.read(join(HOME, '.ssh/config')) ?? '';
  for (const rawLine of sshCfg.split('\n')) {
    const m = /^\s*(?:Host|HostName)\s+(\S+)/i.exec(rawLine);
    if (m && m[1].toLowerCase() === h) return true;
  }
  return false;
}

function extractSshHost(cmd: 'ssh' | 'scp' | 'rsync', args: string[]): string | null {
  const rest = args.filter((a) => !a.startsWith('-'));
  if (cmd === 'ssh') {
    const target = rest[0];
    if (!target) return null;
    const at = target.lastIndexOf('@');
    return at >= 0 ? target.slice(at + 1) : target;
  }
  // scp / rsync：找含冒號的遠端參數（user@host:/path 或 host:/path）
  for (const token of rest) {
    const colon = token.indexOf(':');
    if (colon > 0) {
      const hostPart = token.slice(0, colon);
      const at = hostPart.lastIndexOf('@');
      return at >= 0 ? hostPart.slice(at + 1) : hostPart;
    }
  }
  return null;
}

/** 偵測 ssh / scp / rsync / ssh-keygen / curl 參數是否夾帶疑似真實敏感憑證或外部真實連線。 */
export function detectSensitiveCommand(
  cmd: 'curl' | 'ssh' | 'scp' | 'rsync' | 'ssh-keygen',
  args: string[],
  world: World,
): SecurityCheckResult {
  const joined = args.join(' ');

  for (const p of SECRET_PATTERNS) {
    p.re.lastIndex = 0;
    if (p.re.test(joined)) {
      return { blocked: true, kind: 'api_key', reason: p.label() };
    }
  }

  BEARER_RE.lastIndex = 0;
  let bm: RegExpExecArray | null;
  while ((bm = BEARER_RE.exec(joined)) !== null) {
    if (!DEMO_TOKEN_HINTS.test(bm[2])) {
      return { blocked: true, kind: 'bearer', reason: engineText('疑似真實 Bearer 存取權杖', "Possible real Bearer access token") };
    }
  }

  if (cmd === 'curl') {
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      let cred: string | null = null;
      if ((a === '-u' || a === '--user') && i + 1 < args.length) {
        cred = args[i + 1];
      } else if (a.startsWith('--user=')) {
        cred = a.slice('--user='.length);
      } else if (a.startsWith('-u') && a.length > 2) {
        cred = a.slice(2);
      }
      if (cred && cred.includes(':')) {
        const pass = cred.slice(cred.indexOf(':') + 1);
        if (pass.length > 0 && !DEMO_TOKEN_HINTS.test(pass)) {
          return { blocked: true, kind: 'basic_auth', reason: engineText('指令列明文帳號密碼（curl -u）', "Plaintext username and password on the command line (curl -u)") };
        }
      }
    }
  }

  if (cmd === 'ssh' || cmd === 'scp' || cmd === 'rsync') {
    const host = extractSshHost(cmd, args);
    if (host && !isAllowedTeachingHost(host, world)) {
      const label = isIpv4(host) ? engineText('公網 IP 位址連線', 'a public IP address') : engineText('非教學用外部網域連線', 'an external host outside the tutorial');
      return { blocked: true, kind: 'external_ssh', reason: (isEngineEnglish() ? `${cmd} connection to ${label}` : `${cmd} 連往${label}`) };
    }
  }

  return { blocked: false };
}

export function formatSecurityWarning(reason: string): string {
  return (isEngineEnglish() ? `Security warning: ${reason}. The command was blocked and its history entry redacted. This tutorial runs offline. Use mock credentials here and keep real credentials in environment variables, a local .env file, or a secrets manager.` : `資安提醒：偵測到${reason}，已自動攔截並遮罩紀錄。這是純離線教學環境，請勿輸入真實 API 金鑰、密碼或私鑰；實務上請改用環境變數、.env 或金鑰管理工具。`);
}
