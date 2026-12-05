/** 純離線 Docker 與 Docker Compose 模擬引擎：支援 images/build/run/ps/logs/exec/stop/rm/compose 與 curl localhost:<port> 聯動。 */
import { engineText, isEngineEnglish } from './language';
import { basename, join, resolvePath } from './path';
import { line, type Ctx, type DockerContainer, type DockerImage, type DockerState, type World } from './types';

export const DOCKER_SUBCOMMANDS = [
  'images', 'build', 'run', 'ps', 'logs', 'exec', 'stop', 'rm', 'compose', 'help',
];

export const DOCKER_COMPOSE_SUBCOMMANDS = ['up', 'ps', 'logs', 'down'];

/** 懶初始化離線 Docker 狀態，預載 4 個常見基礎映像檔。 */
export function ensureDocker(world: World): DockerState {
  if (!world.docker) {
    world.docker = {
      images: [
        {
          id: 'a1b2c3d4e5f6',
          repo: 'nginx',
          tag: 'alpine',
          base: 'alpine:3.19',
          size: '42.6MB',
          created: '2 days ago',
          expose: 80,
          cmd: "nginx -g 'daemon off;'",
          workdir: '/usr/share/nginx/html',
        },
        {
          id: 'b2c3d4e5f6a7',
          repo: 'node',
          tag: '20-alpine',
          base: 'alpine:3.19',
          size: '126MB',
          created: '5 days ago',
          expose: 3000,
          cmd: 'node server.js',
          workdir: '/app',
        },
        {
          id: 'c3d4e5f6a7b8',
          repo: 'python',
          tag: '3.12-slim',
          base: 'debian:bookworm',
          size: '130MB',
          created: '1 week ago',
          expose: 8000,
          cmd: 'python app.py',
          workdir: '/app',
        },
        {
          id: 'd4e5f6a7b8c9',
          repo: 'redis',
          tag: '7-alpine',
          base: 'alpine:3.19',
          size: '38.2MB',
          created: '2 weeks ago',
          expose: 6379,
          cmd: 'redis-server',
          workdir: '/data',
        },
      ],
      containers: [],
      nextSeq: 1,
    };
  }
  return world.docker;
}

function makeShortId(state: DockerState, salt: string): string {
  const seq = state.nextSeq++;
  let hash = (seq * 2654435761) >>> 0;
  for (let i = 0; i < salt.length; i++) {
    hash = ((hash << 5) - hash + salt.charCodeAt(i)) >>> 0;
  }
  const hexA = hash.toString(16).padStart(8, '0');
  const hexB = ((seq * 40503) & 0xffff).toString(16).padStart(4, '0');
  return (hexA + hexB).slice(0, 12);
}

function splitImageTag(raw: string): { repo: string; tag: string; explicitTag: boolean } {
  const idx = raw.lastIndexOf(':');
  if (idx > 0 && !raw.slice(idx + 1).includes('/')) {
    return { repo: raw.slice(0, idx), tag: raw.slice(idx + 1), explicitTag: true };
  }
  return { repo: raw, tag: 'latest', explicitTag: false };
}

function findImage(state: DockerState, raw: string): DockerImage | undefined {
  const { repo, tag, explicitTag } = splitImageTag(raw);
  const exact = state.images.find((im) => im.repo === repo && im.tag === tag);
  if (exact) return exact;
  if (!explicitTag) {
    const byRepo = state.images.filter((im) => im.repo === repo);
    if (byRepo.length === 1) return byRepo[0];
  }
  return state.images.find((im) => im.id.startsWith(raw));
}

function findContainer(state: DockerState, ref: string): DockerContainer | undefined {
  return (
    state.containers.find((c) => c.name === ref || c.id === ref) ??
    state.containers.find((c) => c.id.startsWith(ref))
  );
}

function formatPorts(c: DockerContainer): string {
  if (c.hostPort && c.containerPort) {
    return `0.0.0.0:${c.hostPort}->${c.containerPort}/tcp`;
  }
  if (c.containerPort) {
    return `${c.containerPort}/tcp`;
  }
  return '';
}

interface ParsedDockerfile {
  base: string;
  expose?: number;
  cmd: string;
  workdir: string;
  env: Record<string, string>;
  steps: string[];
}

function parseDockerfile(text: string): ParsedDockerfile {
  let base = 'scratch';
  let expose: number | undefined;
  let cmd = 'sh';
  let workdir = '/app';
  const env: Record<string, string> = {};
  const steps: string[] = [];

  for (const rawLine of text.replace(/\r\n/g, '\n').split('\n')) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const m = /^([A-Za-z]+)\s+(.+)$/.exec(trimmed);
    if (!m) continue;
    const instr = m[1].toUpperCase();
    const rest = m[2].trim();
    steps.push(`${instr} ${rest}`);
    if (instr === 'FROM') {
      base = rest.split(/\s+/)[0];
    } else if (instr === 'WORKDIR') {
      workdir = rest;
    } else if (instr === 'EXPOSE') {
      const p = Number(rest.split(/[\/\s]/)[0]);
      if (Number.isInteger(p) && p > 0) expose = p;
    } else if (instr === 'ENV') {
      const eq = rest.indexOf('=');
      if (eq > 0) {
        const k = rest.slice(0, eq).trim();
        const v = rest.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
        env[k] = v;
      } else {
        const sp = rest.split(/\s+/);
        if (sp.length >= 2) env[sp[0]] = sp.slice(1).join(' ').replace(/^['"]|['"]$/g, '');
      }
    } else if (instr === 'CMD') {
      if (rest.startsWith('[')) {
        try {
          const arr = JSON.parse(rest) as unknown;
          if (Array.isArray(arr)) cmd = arr.map(String).join(' ');
          else cmd = rest;
        } catch {
          cmd = rest;
        }
      } else {
        cmd = rest;
      }
    }
  }
  return { base, expose, cmd, workdir, env, steps };
}

function printContainersTable(ctx: Ctx, list: DockerContainer[]): void {
  const header =
    'CONTAINER ID'.padEnd(15) +
    'IMAGE'.padEnd(20) +
    'STATUS'.padEnd(14) +
    'PORTS'.padEnd(24) +
    'NAMES';
  ctx.out.push(line(header, 'dim'));
  for (const c of list) {
    const status = c.status === 'running' ? 'Up' : 'Exited (0)';
    const ports = formatPorts(c);
    const row =
      c.id.padEnd(15) +
      c.image.padEnd(20) +
      status.padEnd(14) +
      ports.padEnd(24) +
      c.name;
    ctx.out.push(line(row));
  }
}

function buildFromContext(
  ctx: Ctx,
  state: DockerState,
  contextDir: string,
  tagArg: string,
  dockerfileName = 'Dockerfile',
): DockerImage | null {
  const { fs, cwd } = ctx.world;
  const ctxPath = resolvePath(cwd, contextDir);
  if (!fs.isDir(ctxPath)) {
    ctx.err.push(line((isEngineEnglish() ? `ERROR: Build directory '${contextDir}' does not exist` : `ERROR: 找不到建置目錄 '${contextDir}'（請確認資料夾是否存在）`), 'err'));
    return null;
  }
  const dfPath = resolvePath(ctxPath, dockerfileName);
  if (!fs.isFile(dfPath)) {
    ctx.err.push(line(`ERROR: failed to read dockerfile: open ${join(ctxPath, dockerfileName)}: no such file or directory`, 'err'));
    return null;
  }
  const dfText = fs.read(dfPath) ?? '';
  const parsed = parseDockerfile(dfText);
  const { repo, tag } = splitImageTag(tagArg || `${basename(ctxPath) || 'app'}:latest`);
  const id = makeShortId(state, `${repo}:${tag}`);

  ctx.out.push(line(`[+] Building 0.4s (${parsed.steps.length + 1}/${parsed.steps.length + 1}) FINISHED`, 'dim'));
  parsed.steps.forEach((step, idx) => {
    ctx.out.push(line(` => [${idx + 1}/${parsed.steps.length}] ${step}`));
  });
  ctx.out.push(line(` => naming to docker.io/library/${repo}:${tag}`, 'ok'));

  const img: DockerImage = {
    id,
    repo,
    tag,
    base: parsed.base,
    size: '64.2MB',
    created: 'Just now',
    expose: parsed.expose,
    cmd: parsed.cmd,
    workdir: parsed.workdir,
    env: parsed.env,
    contextDir: ctxPath,
  };
  const existingIdx = state.images.findIndex((x) => x.repo === repo && x.tag === tag);
  if (existingIdx >= 0) state.images[existingIdx] = img;
  else state.images.unshift(img);
  return img;
}

function startContainer(
  ctx: Ctx,
  state: DockerState,
  opts: {
    imageRef: string;
    name?: string;
    hostPort?: number;
    containerPort?: number;
    extraEnv?: Record<string, string>;
    cmdOverride?: string;
    composeProject?: string;
    composeService?: string;
  },
): DockerContainer | null {
  const img = findImage(state, opts.imageRef);
  if (!img) {
    ctx.err.push(line((isEngineEnglish() ? `docker: Unable to find image '${opts.imageRef}' locally (use docker images to list images or docker build to create one)` : `docker: Unable to find image '${opts.imageRef}' locally（請先用 docker images 查看或 docker build 建置映像檔）`), 'err'));
    return null;
  }
  const name = opts.name || `${img.repo.replace(/[^a-zA-Z0-9_-]/g, '_')}_${state.nextSeq}`;
  if (state.containers.some((c) => c.name === name)) {
    ctx.err.push(line(`docker: Error response from daemon: Conflict. The container name "/${name}" is already in use.`, 'err'));
    return null;
  }
  if (opts.hostPort !== undefined) {
    const busy = state.containers.find((c) => c.status === 'running' && c.hostPort === opts.hostPort);
    if (busy) {
      ctx.err.push(line(`docker: Error response from daemon: Bind for 0.0.0.0:${opts.hostPort} failed: port is already allocated (container: ${busy.name})`, 'err'));
      return null;
    }
  }
  const id = makeShortId(state, `${name}:${img.id}`);
  const cPort = opts.containerPort ?? img.expose;
  const env: Record<string, string> = {
    HOSTNAME: id,
    PATH: '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin',
    ...(img.env ?? {}),
    ...(opts.extraEnv ?? {}),
  };
  const cmd = opts.cmdOverride || img.cmd || 'sh';
  const startupLogs = [
    `[${name}] Starting container ${id} from ${img.repo}:${img.tag}`,
    `[${name}] Executing: ${cmd}`,
    ...(cPort ? [`[${name}] Listening on port ${cPort}${opts.hostPort ? ` (mapped to host :${opts.hostPort})` : ''}`] : []),
  ];
  const container: DockerContainer = {
    id,
    name,
    image: `${img.repo}:${img.tag}`,
    status: 'running',
    hostPort: opts.hostPort,
    containerPort: cPort,
    cmd,
    logs: startupLogs,
    env,
    composeProject: opts.composeProject,
    composeService: opts.composeService,
    contextDir: img.contextDir,
  };
  state.containers.unshift(container);
  return container;
}

interface ComposeServiceDef {
  name: string;
  image?: string;
  build?: string;
  containerName?: string;
  ports: Array<{ host: number; container: number }>;
  env: Record<string, string>;
}

function parseComposeYaml(text: string): ComposeServiceDef[] {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const services: ComposeServiceDef[] = [];
  let inServices = false;
  let servicesIndent = -1;
  let cur: ComposeServiceDef | null = null;
  let curIndent = -1;
  let section: 'ports' | 'environment' | null = null;

  for (const raw of lines) {
    const clean = raw.replace(/\s+#.*$/, '');
    if (!clean.trim()) continue;
    const indent = clean.length - clean.trimStart().length;
    const trimmed = clean.trim();

    if (!inServices) {
      if (trimmed === 'services:') {
        inServices = true;
        servicesIndent = indent;
      }
      continue;
    }

    if (indent <= servicesIndent && !trimmed.startsWith('-')) {
      inServices = false;
      cur = null;
      section = null;
      continue;
    }

    if (cur === null || (indent <= curIndent && !trimmed.startsWith('-'))) {
      const m = /^([A-Za-z0-9_-]+):\s*$/.exec(trimmed);
      if (m) {
        cur = { name: m[1], ports: [], env: {} };
        curIndent = indent;
        section = null;
        services.push(cur);
        continue;
      }
    }

    if (!cur) continue;

    if (trimmed === 'ports:') {
      section = 'ports';
      continue;
    }
    if (trimmed === 'environment:') {
      section = 'environment';
      continue;
    }

    if (trimmed.startsWith('- ')) {
      const val = trimmed.slice(2).trim().replace(/^['"]|['"]$/g, '');
      if (section === 'ports') {
        const pm = /^(\d+):(\d+)$/.exec(val);
        if (pm) cur.ports.push({ host: Number(pm[1]), container: Number(pm[2]) });
      } else if (section === 'environment') {
        const eq = val.indexOf('=');
        if (eq > 0) cur.env[val.slice(0, eq).trim()] = val.slice(eq + 1).trim();
      }
      continue;
    }

    const kv = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(trimmed);
    if (kv) {
      const k = kv[1];
      const v = kv[2].trim().replace(/^['"]|['"]$/g, '');
      if (section === 'environment' && indent > curIndent + 2) {
        cur.env[k] = v;
        continue;
      }
      section = null;
      if (k === 'image' && v) cur.image = v;
      else if (k === 'build' && v) cur.build = v;
      else if (k === 'container_name' && v) cur.containerName = v;
    }
  }
  return services;
}

export function runDockerCompose(ctx: Ctx, args: string[]): number {
  const sub = args[0];
  if (!sub || sub === 'help' || sub === '--help' || sub === '-h') {
    ctx.out.push(line(engineText('docker compose 用法：docker compose [up -d | ps | logs [服務名] | down]', "Usage: docker compose [up -d | ps | logs [service] | down]"), 'info'));
    return 0;
  }

  const state = ensureDocker(ctx.world);
  const { fs, cwd } = ctx.world;
  const project = basename(cwd) || 'app';
  const composeFile = fs.isFile(resolvePath(cwd, 'docker-compose.yml'))
    ? resolvePath(cwd, 'docker-compose.yml')
    : fs.isFile(resolvePath(cwd, 'compose.yml'))
      ? resolvePath(cwd, 'compose.yml')
      : null;

  if (sub === 'up') {
    if (!composeFile) {
      ctx.err.push(line((isEngineEnglish() ? `docker compose: No docker-compose.yml or compose.yml in ${cwd}` : `docker compose: 在 ${cwd} 找不到 docker-compose.yml 或 compose.yml`), 'err'));
      return 1;
    }
    const defs = parseComposeYaml(fs.read(composeFile) ?? '');
    if (!defs.length) {
      ctx.err.push(line(engineText('docker compose: docker-compose.yml 裡沒有定義任何 services', "docker compose: No services defined in docker-compose.yml"), 'err'));
      return 1;
    }
    for (const def of defs) {
      let imgRef = def.image;
      if (def.build) {
        const tag = `${project}-${def.name}:latest`;
        const built = buildFromContext(ctx, state, def.build, tag);
        if (!built) return 1;
        imgRef = `${built.repo}:${built.tag}`;
      }
      if (!imgRef) {
        ctx.err.push(line((isEngineEnglish() ? `docker compose: Service '${def.name}' must specify image or build` : `docker compose: 服務 '${def.name}' 必須指定 image 或 build`), 'err'));
        return 1;
      }
      const cname = def.containerName ?? `${project}-${def.name}-1`;
      // 若已有同名已停止的 compose 容器，先移除再重建
      const oldIdx = state.containers.findIndex((c) => c.name === cname && c.status === 'exited');
      if (oldIdx >= 0) state.containers.splice(oldIdx, 1);

      const port = def.ports[0];
      const created = startContainer(ctx, state, {
        imageRef: imgRef,
        name: cname,
        hostPort: port?.host,
        containerPort: port?.container,
        extraEnv: def.env,
        composeProject: project,
        composeService: def.name,
      });
      if (!created) return 1;
      ctx.out.push(line(` ✔ Container ${created.name}  Started`, 'ok'));
    }
    ctx.events.push({ type: 'extra', name: 'docker-compose', args, ok: true });
    return 0;
  }

  if (sub === 'ps') {
    const list = state.containers.filter((c) => c.composeProject === project);
    printContainersTable(ctx, list);
    ctx.events.push({ type: 'extra', name: 'docker-compose', args, ok: true });
    return 0;
  }

  if (sub === 'logs') {
    const targetService = args.slice(1).find((a) => !a.startsWith('-'));
    const list = state.containers.filter(
      (c) => c.composeProject === project && (!targetService || c.composeService === targetService || c.name === targetService),
    );
    if (!list.length) {
      ctx.err.push(line(targetService ? (isEngineEnglish() ? `docker compose: Service '${targetService}' not found` : `docker compose: 找不到服務 '${targetService}'`) : engineText('docker compose: 目前目錄沒有運作中的 compose 服務', "docker compose: No running Compose services in this directory"), 'err'));
      return 1;
    }
    for (const c of list) {
      const label = c.composeService ?? c.name;
      for (const l of c.logs) ctx.out.push(line(`${label}  | ${l}`));
    }
    ctx.events.push({ type: 'extra', name: 'docker-compose', args, ok: true });
    return 0;
  }

  if (sub === 'down') {
    const matching = state.containers.filter((c) => c.composeProject === project);
    if (!matching.length) {
      ctx.out.push(line(engineText('沒有需要關閉的 compose 容器。', "No Compose containers to stop."), 'dim'));
    } else {
      for (const c of matching) {
        ctx.out.push(line(` ✔ Container ${c.name}  Removed`, 'ok'));
      }
      state.containers = state.containers.filter((c) => c.composeProject !== project);
    }
    ctx.events.push({ type: 'extra', name: 'docker-compose', args, ok: true });
    return 0;
  }

  ctx.err.push(line((isEngineEnglish() ? `docker compose: Unsupported subcommand '${sub}' (supported: up, ps, logs, down)` : `docker compose: 不支援的子指令 '${sub}'（支援：up、ps、logs、down）`), 'err'));
  return 1;
}

export function runDocker(ctx: Ctx, args: string[]): number {
  const sub = args[0];
  if (!sub || sub === 'help' || sub === '--help' || sub === '-h') {
    ctx.out.push(line(engineText('docker 用法：docker <images | build | run | ps | logs | exec | stop | rm | compose> …（輸入 tldr docker 看範例）', "Usage: docker <images | build | run | ps | logs | exec | stop | rm | compose> ... (see tldr docker for examples)"), 'info'));
    return 0;
  }

  const state = ensureDocker(ctx.world);
  const rest = args.slice(1);

  if (sub === 'compose') {
    return runDockerCompose(ctx, rest);
  }

  if (sub === 'images') {
    ctx.out.push(
      line(
        'REPOSITORY'.padEnd(20) +
          'TAG'.padEnd(14) +
          'IMAGE ID'.padEnd(16) +
          'CREATED'.padEnd(14) +
          'SIZE',
        'dim',
      ),
    );
    for (const im of state.images) {
      ctx.out.push(
        line(
          im.repo.padEnd(20) +
            im.tag.padEnd(14) +
            im.id.padEnd(16) +
            im.created.padEnd(14) +
            im.size,
        ),
      );
    }
    ctx.events.push({ type: 'extra', name: 'docker', args, ok: true });
    return 0;
  }

  if (sub === 'build') {
    let tagArg = '';
    let dockerfile = 'Dockerfile';
    let contextDir = '';
    for (let i = 0; i < rest.length; i++) {
      const a = rest[i];
      if ((a === '-t' || a === '--tag') && i + 1 < rest.length) tagArg = rest[++i];
      else if ((a === '-f' || a === '--file') && i + 1 < rest.length) dockerfile = rest[++i];
      else if (!a.startsWith('-')) contextDir = a;
    }
    if (!contextDir) {
      ctx.err.push(line(engineText('docker build: 請指定建置目錄，例如：docker build -t myapp:1.0 .', "docker build: Specify a build directory, for example: docker build -t myapp:1.0 ."), 'err'));
      return 1;
    }
    const built = buildFromContext(ctx, state, contextDir, tagArg, dockerfile);
    if (!built) return 1;
    ctx.events.push({ type: 'extra', name: 'docker', args, ok: true });
    return 0;
  }

  if (sub === 'run') {
    let detached = false;
    let hostPort: number | undefined;
    let containerPort: number | undefined;
    let name: string | undefined;
    const extraEnv: Record<string, string> = {};
    let imageRef = '';
    const cmdArgs: string[] = [];

    for (let i = 0; i < rest.length; i++) {
      const a = rest[i];
      if (!imageRef) {
        if (a === '-d' || a === '--detach') {
          detached = true;
        } else if ((a === '-p' || a === '--publish') && i + 1 < rest.length) {
          const spec = rest[++i];
          const pm = /^(\d+):(\d+)$/.exec(spec);
          if (!pm) {
            ctx.err.push(line((isEngineEnglish() ? `docker run: Invalid port mapping '${spec}' (expected host-port:container-port, for example -p 8080:80)` : `docker run: 無效的埠號映射 '${spec}'（格式應為 主機埠:容器埠，例如 -p 8080:80）`), 'err'));
            return 125;
          }
          hostPort = Number(pm[1]);
          containerPort = Number(pm[2]);
        } else if (a === '--name' && i + 1 < rest.length) {
          name = rest[++i];
        } else if (a.startsWith('--name=')) {
          name = a.slice('--name='.length);
        } else if ((a === '-e' || a === '--env') && i + 1 < rest.length) {
          const pair = rest[++i];
          const eq = pair.indexOf('=');
          if (eq > 0) extraEnv[pair.slice(0, eq)] = pair.slice(eq + 1);
        } else if (a === '-it' || a === '-i' || a === '-t' || a === '--rm') {
          // 模擬環境接受常見互動選項
        } else if (a.startsWith('-')) {
          ctx.err.push(line((isEngineEnglish() ? `docker run: Unsupported option '${a}'` : `docker run: 不支援的選項 '${a}'`), 'err'));
          return 125;
        } else {
          imageRef = a;
        }
      } else {
        cmdArgs.push(a);
      }
    }

    if (!imageRef) {
      ctx.err.push(line(engineText('docker run: 請指定映像檔名稱，例如：docker run -d -p 8080:80 --name web nginx:alpine', "docker run: Specify an image, for example: docker run -d -p 8080:80 --name web nginx:alpine"), 'err'));
      return 125;
    }

    const c = startContainer(ctx, state, {
      imageRef,
      name,
      hostPort,
      containerPort,
      extraEnv,
      cmdOverride: cmdArgs.length ? cmdArgs.join(' ') : undefined,
    });
    if (!c) return 125;

    if (detached) {
      ctx.out.push(line(c.id));
    } else {
      for (const l of c.logs) ctx.out.push(line(l));
      ctx.out.push(line((isEngineEnglish() ? `(Simulated container ${c.name} is still running in the background. Check with docker ps or docker logs ${c.name}.)` : `（模擬環境已於背景維持容器 ${c.name} 運作；可用 docker ps／docker logs ${c.name} 查看）`), 'dim'));
    }
    ctx.events.push({ type: 'extra', name: 'docker', args, ok: true });
    return 0;
  }

  if (sub === 'ps') {
    const showAll = rest.includes('-a') || rest.includes('--all');
    const list = showAll ? state.containers : state.containers.filter((c) => c.status === 'running');
    printContainersTable(ctx, list);
    ctx.events.push({ type: 'extra', name: 'docker', args, ok: true });
    return 0;
  }

  if (sub === 'logs') {
    const target = rest.find((a) => !a.startsWith('-'));
    if (!target) {
      ctx.err.push(line(engineText('docker logs: 請指定容器名稱或 ID，例如：docker logs web', "docker logs: Specify a container name or ID, for example: docker logs web"), 'err'));
      return 1;
    }
    const c = findContainer(state, target);
    if (!c) {
      ctx.err.push(line(`Error response from daemon: No such container: ${target}`, 'err'));
      return 1;
    }
    for (const l of c.logs) ctx.out.push(line(l));
    ctx.events.push({ type: 'extra', name: 'docker', args, ok: true });
    return 0;
  }

  if (sub === 'exec') {
    const clean: string[] = [];
    for (let i = 0; i < rest.length; i++) {
      const a = rest[i];
      if (!clean.length && (a === '-i' || a === '-t' || a === '-it' || a === '-ti')) continue;
      clean.push(a);
    }
    const target = clean[0];
    const execCmd = clean.slice(1);
    if (!target || !execCmd.length) {
      ctx.err.push(line(engineText('docker exec: 用法：docker exec <容器名或ID> <指令…>，例如：docker exec web env', "Usage: docker exec <container name or ID> <command...>, for example: docker exec web env"), 'err'));
      return 1;
    }
    const c = findContainer(state, target);
    if (!c) {
      ctx.err.push(line(`Error response from daemon: No such container: ${target}`, 'err'));
      return 1;
    }
    if (c.status !== 'running') {
      ctx.err.push(line(`Error response from daemon: Container ${c.id} (${c.name}) is not running`, 'err'));
      return 1;
    }
    const op = execCmd[0];
    const opArgs = execCmd.slice(1);
    if (op === 'env') {
      for (const [k, v] of Object.entries(c.env)) ctx.out.push(line(`${k}=${v}`));
    } else if (op === 'echo') {
      const text = opArgs
        .join(' ')
        .replace(/\$([A-Za-z_][A-Za-z0-9_]*)/g, (_m, k: string) => c.env[k] ?? '');
      ctx.out.push(line(text));
    } else if (op === 'pwd') {
      ctx.out.push(line('/app'));
    } else if (op === 'whoami') {
      ctx.out.push(line('root'));
    } else if (op === 'ls') {
      if (c.contextDir && ctx.world.fs.isDir(c.contextDir)) {
        const names = ctx.world.fs.children(c.contextDir).map((e) => (e.dir ? `${e.name}/` : e.name));
        ctx.out.push(line(names.join('  ') || engineText('（空目錄）', "(empty directory)")));
      } else {
        ctx.out.push(line('Dockerfile  app.conf  index.html'));
      }
    } else if (op === 'cat') {
      const f = opArgs[0];
      if (!f) {
        ctx.err.push(line(engineText('cat: 請指定檔名', "cat: Specify a file name"), 'err'));
        return 1;
      }
      if (c.contextDir && ctx.world.fs.isFile(resolvePath(c.contextDir, f))) {
        const content = ctx.world.fs.read(resolvePath(c.contextDir, f)) ?? '';
        for (const l of content.replace(/\n$/, '').split('\n')) ctx.out.push(line(l));
      } else {
        ctx.err.push(line(`cat: ${f}: No such file or directory`, 'err'));
        return 1;
      }
    } else if (op === 'health' || op === 'curl' || op === 'wget') {
      ctx.out.push(line(`OK (${c.name} healthy on port ${c.containerPort ?? 80})`, 'ok'));
    } else {
      ctx.out.push(line(`[exec:${c.name}] ${execCmd.join(' ')}`));
    }
    ctx.events.push({ type: 'extra', name: 'docker', args, ok: true });
    return 0;
  }

  if (sub === 'stop') {
    const targets = rest.filter((a) => !a.startsWith('-'));
    if (!targets.length) {
      ctx.err.push(line(engineText('docker stop: 請指定容器名稱或 ID，例如：docker stop web', "docker stop: Specify a container name or ID, for example: docker stop web"), 'err'));
      return 1;
    }
    let code = 0;
    for (const t of targets) {
      const c = findContainer(state, t);
      if (!c) {
        ctx.err.push(line(`Error response from daemon: No such container: ${t}`, 'err'));
        code = 1;
        continue;
      }
      c.status = 'exited';
      c.logs.push(`[${c.name}] Received SIGTERM, container stopped.`);
      ctx.out.push(line(t));
    }
    ctx.events.push({ type: 'extra', name: 'docker', args, ok: code === 0 });
    return code;
  }

  if (sub === 'rm') {
    const force = rest.includes('-f') || rest.includes('--force');
    const targets = rest.filter((a) => !a.startsWith('-'));
    if (!targets.length) {
      ctx.err.push(line(engineText('docker rm: 請指定容器名稱或 ID，例如：docker rm web', "docker rm: Specify a container name or ID, for example: docker rm web"), 'err'));
      return 1;
    }
    let code = 0;
    for (const t of targets) {
      const idx = state.containers.findIndex((c) => c.name === t || c.id === t || c.id.startsWith(t));
      if (idx < 0) {
        ctx.err.push(line(`Error response from daemon: No such container: ${t}`, 'err'));
        code = 1;
        continue;
      }
      const c = state.containers[idx];
      if (c.status === 'running' && !force) {
        ctx.err.push(
          line(
            `Error response from daemon: cannot remove a running container ${c.id} (${c.name}). Stop the container before attempting removal or force remove (-f)`,
            'err',
          ),
        );
        code = 1;
        continue;
      }
      state.containers.splice(idx, 1);
      ctx.out.push(line(t));
    }
    ctx.events.push({ type: 'extra', name: 'docker', args, ok: code === 0 });
    return code;
  }

  ctx.err.push(line((isEngineEnglish() ? `docker: '${sub}' is not a valid docker subcommand (supported: images, build, run, ps, logs, exec, stop, rm, compose)` : `docker: '${sub}' 不是有效的 docker 子指令（支援：images、build、run、ps、logs、exec、stop、rm、compose）`), 'err'));
  return 1;
}

export interface DockerLocalHttpResponse {
  matched: true;
  ok: true;
  status: number;
  statusText: string;
  latencyMs: number;
  contentType: string;
  body: string;
  host: string;
  port: number;
  reqPath: string;
  recordLog: (statusTextOverride?: string) => void;
}

/** 離線 curl 存取 localhost / 127.0.0.1 時，對應到執行中的模擬 Docker 容器並支援 /health、/slow、/unstable、/metrics。 */
export function handleDockerLocalCurl(
  world: World,
  url: string,
  attempt = 0,
): DockerLocalHttpResponse | { matched: true; ok: false; code: number; err: string } | { matched: false } {
  const m = /^https?:\/\/(localhost|127\.0\.0\.1)(?::(\d+))?(\/.*)?$/i.exec(url);
  if (!m) return { matched: false };
  const host = m[1];
  const port = m[2] ? Number(m[2]) : 80;
  const reqPath = m[3] || '/';
  const running = world.docker?.containers.find((c) => c.status === 'running' && c.hostPort === port);
  if (!running) {
    return {
      matched: true,
      ok: false,
      code: 7,
      err: `curl: (7) Failed to connect to ${host} port ${port}: Connection refused`,
    };
  }

  const service = running.composeService ?? running.name;
  let status = 200;
  let statusText = 'OK';
  let latencyMs = 38;
  let contentType = 'application/json';
  let body: string;

  if (reqPath === '/health' || reqPath === '/api/health') {
    latencyMs = 35;
    body = JSON.stringify(
      {
        status: 'ok',
        service,
        container: running.name,
        image: running.image,
        path: reqPath,
        latency_ms: latencyMs,
      },
      null,
      2,
    );
  } else if (reqPath === '/slow' || reqPath === '/api/slow') {
    latencyMs = 2400;
    body = JSON.stringify(
      {
        status: 'ok',
        service,
        endpoint: reqPath,
        note: 'simulated high-latency response',
        latency_ms: latencyMs,
      },
      null,
      2,
    );
  } else if (reqPath === '/unstable' || reqPath === '/api/unstable') {
    latencyMs = 420;
    if (attempt < 2) {
      status = 503;
      statusText = 'Service Unavailable';
      body = JSON.stringify(
        {
          status: 'error',
          code: 503,
          service,
          message: 'Service temporarily unavailable',
          attempt: attempt + 1,
        },
        null,
        2,
      );
    } else {
      body = JSON.stringify(
        {
          status: 'ok',
          service,
          endpoint: reqPath,
          recovered_on_retry: attempt,
          latency_ms: latencyMs,
        },
        null,
        2,
      );
    }
  } else if (reqPath === '/metrics' || reqPath === '/api/metrics') {
    latencyMs = 45;
    body = JSON.stringify(
      {
        service,
        container: running.name,
        rps: 142.5,
        p95_latency_ms: 48,
        error_rate: 0.012,
        uptime_pct: 99.95,
      },
      null,
      2,
    );
  } else if (running.image.startsWith('nginx:') && reqPath === '/') {
    contentType = 'text/html; charset=utf-8';
    body = `<!DOCTYPE html><html><body><h1>Welcome to nginx!</h1><p>Container: ${running.name} (${running.image})</p></body></html>`;
  } else {
    body = JSON.stringify(
      {
        status: 'ok',
        service,
        container: running.name,
        image: running.image,
        path: reqPath,
        port,
      },
      null,
      2,
    );
  }

  const recordLog = (statusTextOverride?: string) => {
    const label = statusTextOverride ?? `${status} ${statusText}`;
    running.logs.push(`[HTTP] GET ${reqPath} ${label} (${host}:${port} -> :${running.containerPort ?? port}, ${latencyMs}ms)`);
  };

  return {
    matched: true,
    ok: true,
    status,
    statusText,
    latencyMs,
    contentType,
    body,
    host,
    port,
    reqPath,
    recordLog,
  };
}
