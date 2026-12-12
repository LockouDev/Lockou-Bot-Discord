// Envia o bot para a VPS da Oracle e reinicia no pm2
// bun run deploy        -> envia uma vez o que mudou
// bun run deploy:watch  -> fica olhando a pasta e envia a cada alteração
import { createHash } from 'node:crypto';
import Fs from 'node:fs';
import Path from 'node:path';

type DeployConfig = {
    host: string;
    user: string;
    key: string;
    ssh: string;
    remoteDir: string;
    pm2Name: string;
};

type FileMap = Map<string, string>;

const Root = Path.resolve(import.meta.dir, '..');
const Config: DeployConfig = JSON.parse(Fs.readFileSync(Path.join(Root, 'deploy.json'), 'utf-8'));

// O que vai para o servidor. Registro/ fica de fora porque guarda as autorizações reais do servidor
const ManagedDirs = ['Commands', 'Events', 'Handler', 'Services', 'Utils', 'Locales'];
const ManagedFiles = ['index.ts', 'config.ts', 'ecosystem.config.cjs', 'package.json', 'tsconfig.json', 'requirements.txt', '.env'];
const IgnoredParts = new Set(['__pycache__', 'node_modules']);
const IgnoredExtensions = new Set(['.pyc']);
const DebounceMs = 1200;

function Log(Message: string): void {
    const Time = new Date().toLocaleTimeString('pt-BR');
    console.log(`[${Time}] ${Message}`);
}

function IsManaged(Rel: string): boolean {
    const Parts = Rel.split('/');
    if (Parts.some((Part) => IgnoredParts.has(Part))) return false;
    if (IgnoredExtensions.has(Path.extname(Rel))) return false;
    if (Parts.length === 1) return ManagedFiles.includes(Rel);
    return ManagedDirs.includes(Parts[0]);
}

function Walk(Dir: string, Out: string[]): void {
    if (!Fs.existsSync(Dir)) return;
    for (const Entry of Fs.readdirSync(Dir, { withFileTypes: true })) {
        const Full = Path.join(Dir, Entry.name);
        if (Entry.isDirectory()) {
            if (!IgnoredParts.has(Entry.name)) Walk(Full, Out);
        } else if (Entry.isFile()) {
            Out.push(Full);
        }
    }
}

function ListLocal(): FileMap {
    const Files: string[] = [];
    for (const Dir of ManagedDirs) Walk(Path.join(Root, Dir), Files);
    for (const File of ManagedFiles) {
        const Full = Path.join(Root, File);
        if (Fs.existsSync(Full)) Files.push(Full);
    }

    const Result: FileMap = new Map();
    for (const Full of Files) {
        const Rel = Path.relative(Root, Full).replace(/\\/g, '/');
        if (!IsManaged(Rel)) continue;
        Result.set(Rel, createHash('md5').update(Fs.readFileSync(Full)).digest('hex'));
    }
    return Result;
}

// Roda no servidor: lista hashes, grava/apaga arquivos, instala dependências e reinicia o pm2
const RemoteScript = String.raw`
import base64, hashlib, json, os, subprocess, sys, time
req = json.loads(sys.stdin.buffer.read())
root = os.path.realpath(req['root'])
out = {}
def safe(rel):
    full = os.path.realpath(os.path.join(root, rel))
    if not full.startswith(root + os.sep):
        raise SystemExit('caminho inválido: ' + rel)
    return full
if req['action'] == 'list':
    files = {}
    targets = [os.path.join(root, d) for d in req['dirs']]
    for t in targets:
        for base, dirs, names in os.walk(t):
            dirs[:] = [d for d in dirs if d not in ('node_modules', '__pycache__')]
            for n in names:
                full = os.path.join(base, n)
                files[os.path.relpath(full, root).replace(os.sep, '/')] = hashlib.md5(open(full, 'rb').read()).hexdigest()
    for f in req['files']:
        full = os.path.join(root, f)
        if os.path.isfile(full):
            files[f] = hashlib.md5(open(full, 'rb').read()).hexdigest()
    out['files'] = files
else:
    for item in req['writes']:
        full = safe(item['path'])
        os.makedirs(os.path.dirname(full), exist_ok=True)
        tmp = full + '.deploytmp'
        with open(tmp, 'wb') as fh:
            fh.write(base64.b64decode(item['data']))
        os.replace(tmp, full)
    for rel in req['deletes']:
        full = safe(rel)
        if os.path.isfile(full):
            os.remove(full)
    env = dict(os.environ)
    env['PATH'] = os.path.expanduser('~/.bun/bin') + os.pathsep + env.get('PATH', '')
    if req['install']:
        r = subprocess.run(['bun', 'install'], cwd=root, env=env, capture_output=True, text=True)
        out['install'] = (r.stdout + r.stderr)[-1500:]
    subprocess.run(['pm2', 'restart', req['pm2'], '--update-env'], cwd=root, env=env, capture_output=True, text=True)
    time.sleep(5)
    procs = json.loads(subprocess.run(['pm2', 'jlist'], env=env, capture_output=True, text=True).stdout or '[]')
    proc = next((p for p in procs if p['name'] == req['pm2']), None)
    out['status'] = proc['pm2_env']['status'] if proc else 'não encontrado'
    out['restarts'] = proc['pm2_env'].get('restart_time') if proc else None
    logs = subprocess.run(['pm2', 'logs', req['pm2'], '--lines', '15', '--nostream', '--raw'], env=env, capture_output=True, text=True)
    out['logs'] = (logs.stdout + logs.stderr)[-3000:]
print(json.dumps(out))
`;

async function RunRemote(Payload: Record<string, unknown>): Promise<any> {
    const Encoded = Buffer.from(RemoteScript, 'utf-8').toString('base64');
    const Command = `python3 -c "import base64;exec(base64.b64decode('${Encoded}'))"`;
    const Body = JSON.stringify({ root: Config.remoteDir, ...Payload });

    const Proc = Bun.spawn(
        [
            Config.ssh,
            '-i', Config.key,
            '-o', 'BatchMode=yes',
            '-o', 'StrictHostKeyChecking=accept-new',
            '-o', 'ConnectTimeout=20',
            `${Config.user}@${Config.host}`,
            Command,
        ],
        { stdin: Buffer.from(Body, 'utf-8'), stdout: 'pipe', stderr: 'pipe' },
    );

    const [Stdout, Stderr, Code] = await Promise.all([
        new Response(Proc.stdout).text(),
        new Response(Proc.stderr).text(),
        Proc.exited,
    ]);

    if (Code !== 0) {
        throw new Error(`ssh saiu com código ${Code}: ${(Stderr || Stdout).trim().slice(-800)}`);
    }

    return JSON.parse(Stdout.trim().split('\n').pop() ?? '{}');
}

// Confere a sintaxe antes de enviar para não derrubar o bot com um erro de digitação
function CheckSyntax(Paths: string[]): string[] {
    const Errors: string[] = [];
    const Transpiler = new Bun.Transpiler({ loader: 'ts' });
    for (const Rel of Paths) {
        if (!Rel.endsWith('.ts')) continue;
        try {
            Transpiler.transformSync(Fs.readFileSync(Path.join(Root, Rel), 'utf-8'));
        } catch (Error) {
            Errors.push(`${Rel}: ${String((Error as any)?.message ?? Error).split('\n')[0]}`);
        }
    }
    return Errors;
}

let RemoteState: FileMap | null = null;
let Running = false;
let Pending = false;

async function Sync(): Promise<void> {
    if (Running) {
        Pending = true;
        return;
    }
    Running = true;

    try {
        if (!RemoteState) {
            Log('Lendo os arquivos do servidor...');
            const Listed = await RunRemote({ action: 'list', dirs: ManagedDirs, files: ManagedFiles });
            RemoteState = new Map(
                Object.entries(Listed.files as Record<string, string>).filter(([Rel]) => IsManaged(Rel)),
            );
        }

        const Local = ListLocal();
        const Changed = [...Local].filter(([Rel, Hash]) => RemoteState!.get(Rel) !== Hash).map(([Rel]) => Rel);
        const Deleted = [...RemoteState.keys()].filter((Rel) => !Local.has(Rel));

        if (Changed.length === 0 && Deleted.length === 0) {
            Log('Nada mudou, o servidor já está atualizado');
            return;
        }

        const SyntaxErrors = CheckSyntax(Changed);
        if (SyntaxErrors.length > 0) {
            Log('Envio cancelado, há erro de sintaxe:');
            for (const Line of SyntaxErrors) console.log('   ' + Line);
            return;
        }

        for (const Rel of Changed) Log(`↑ ${Rel}`);
        for (const Rel of Deleted) Log(`✕ ${Rel}`);

        const Install = Changed.includes('package.json');
        Log(Install ? 'Enviando, rodando bun install e reiniciando...' : 'Enviando e reiniciando...');

        const Result = await RunRemote({
            action: 'deploy',
            writes: Changed.map((Rel) => ({
                path: Rel,
                data: Fs.readFileSync(Path.join(Root, Rel)).toString('base64'),
            })),
            deletes: Deleted,
            install: Install,
            pm2: Config.pm2Name,
        });

        RemoteState = Local;

        if (Result.install) console.log(Result.install.trim());
        const Ok = Result.status === 'online';
        Log(`${Ok ? '✔' : '✖'} ${Config.pm2Name}: ${Result.status} (reinícios: ${Result.restarts})`);
        if (!Ok) {
            console.log('--- últimos logs ---');
            console.log(String(Result.logs ?? '').trim());
        }
    } catch (Error) {
        RemoteState = null;
        Log(`Falha no envio: ${(Error as any)?.message ?? Error}`);
    } finally {
        Running = false;
        if (Pending) {
            Pending = false;
            void Sync();
        }
    }
}

const Watch = process.argv.includes('--watch');
await Sync();

if (Watch) {
    let Timer: ReturnType<typeof setTimeout> | null = null;
    Fs.watch(Root, { recursive: true }, (_Event, FileName) => {
        if (!FileName) return;
        const Rel = String(FileName).replace(/\\/g, '/');
        if (Rel.endsWith('.deploytmp') || !IsManaged(Rel)) return;
        if (Timer) clearTimeout(Timer);
        Timer = setTimeout(() => void Sync(), DebounceMs);
    });
    Log(`Observando alterações em ${Root} (Ctrl+C para parar)`);
}
