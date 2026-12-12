// Confere os arquivos de Locales/ contra o en-US.json
// bun Scripts/check-locales.ts            -> todos os idiomas
// bun Scripts/check-locales.ts fr de      -> só os idiomas citados
import Fs from 'node:fs';
import Path from 'node:path';

const Dir = Path.resolve(import.meta.dir, '..', 'Locales');
const DiscordLocales = [
    'id', 'da', 'de', 'en-GB', 'en-US', 'es-ES', 'es-419', 'fr', 'hr', 'it', 'lt', 'hu', 'nl', 'no', 'pl',
    'pt-BR', 'ro', 'fi', 'sv-SE', 'vi', 'tr', 'cs', 'el', 'bg', 'ru', 'uk', 'hi', 'th', 'zh-CN', 'ja', 'zh-TW', 'ko',
];
const NameRegex = /^[-_'\p{L}\p{N}\p{sc=Deva}\p{sc=Thai}]{1,32}$/u;

const Base: Record<string, string> = JSON.parse(Fs.readFileSync(Path.join(Dir, 'en-US.json'), 'utf-8'));
const Wanted = process.argv.slice(2);
const Targets = Wanted.length ? Wanted : DiscordLocales;
let Problems = 0;

const Placeholders = (Text: string) => [...Text.matchAll(/\{(\w+)\}/g)].map((M) => M[1]).sort().join(',');

for (const Locale of Targets) {
    const File = Path.join(Dir, `${Locale}.json`);
    const Errors: string[] = [];

    if (!DiscordLocales.includes(Locale)) {
        Errors.push('não é um idioma do Discord');
    }

    if (!Fs.existsSync(File)) {
        console.log(`✖ ${Locale}: arquivo não existe`);
        Problems++;
        continue;
    }

    let Data: Record<string, string>;
    try {
        Data = JSON.parse(Fs.readFileSync(File, 'utf-8'));
    } catch (Error) {
        console.log(`✖ ${Locale}: JSON inválido (${(Error as any).message})`);
        Problems++;
        continue;
    }

    for (const Key of Object.keys(Base)) {
        const Value = Data[Key];

        if (typeof Value !== 'string' || !Value.trim()) {
            Errors.push(`falta a chave ${Key}`);
            continue;
        }

        if (Placeholders(Value) !== Placeholders(Base[Key])) {
            Errors.push(`${Key}: placeholders diferentes do en-US (${Placeholders(Base[Key])})`);
        }

        if (Key.endsWith('.name')) {
            if (!NameRegex.test(Value) || Value !== Value.toLocaleLowerCase(Locale)) {
                Errors.push(`${Key}: nome inválido para o Discord "${Value}" (minúsculas, sem espaço, até 32)`);
            }
        } else if (/\.description$|Description$/.test(Key) && Key.split('.').length >= 2 && /^(\w+)\.(description|option\.|sub\.)/.test(Key)) {
            if (Value.length > 100) {
                Errors.push(`${Key}: descrição com ${Value.length} caracteres (máximo 100)`);
            }
        }
    }

    for (const Key of Object.keys(Data)) {
        if (!(Key in Base)) {
            Errors.push(`chave a mais: ${Key}`);
        }
    }

    // Nomes de comandos precisam ser únicos no mesmo idioma
    const CommandNames = Object.entries(Data).filter(([Key]) => /^[a-z]+\.name$/.test(Key)).map(([, Value]) => Value);
    const Duplicated = CommandNames.filter((Name, Index) => CommandNames.indexOf(Name) !== Index);
    if (Duplicated.length) {
        Errors.push(`nomes de comando repetidos: ${[...new Set(Duplicated)].join(', ')}`);
    }

    if (Errors.length) {
        Problems += Errors.length;
        console.log(`✖ ${Locale}: ${Errors.length} problema(s)`);
        for (const Line of Errors) console.log(`   - ${Line}`);
    } else {
        console.log(`✔ ${Locale}`);
    }
}

process.exit(Problems ? 1 : 0);
