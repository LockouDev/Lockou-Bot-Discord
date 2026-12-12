import Fs from 'node:fs';
import Path from 'node:path';

// Todos os idiomas que o Discord oferece
export const DiscordLocales = [
    'id', 'da', 'de', 'en-GB', 'en-US', 'es-ES', 'es-419', 'fr', 'hr', 'it', 'lt', 'hu', 'nl', 'no', 'pl',
    'pt-BR', 'ro', 'fi', 'sv-SE', 'vi', 'tr', 'cs', 'el', 'bg', 'ru', 'uk', 'hi', 'th', 'zh-CN', 'ja', 'zh-TW', 'ko',
] as const;

export type DiscordLocale = typeof DiscordLocales[number];
export type Vars = Record<string, string | number>;

const LocalesDir = Path.resolve(import.meta.dir, '..', 'Locales');
const Dictionaries: Record<string, Record<string, string>> = {};

for (const File of Fs.existsSync(LocalesDir) ? Fs.readdirSync(LocalesDir) : []) {
    if (!File.endsWith('.json')) continue;

    try {
        Dictionaries[File.slice(0, -5)] = JSON.parse(Fs.readFileSync(Path.join(LocalesDir, File), 'utf-8'));
    } catch (Error) {
        console.error(`[I18N] Falha ao ler Locales/${File}:`, Error);
    }
}

// Idioma parecido para usar quando falta uma tradução
const Fallbacks: Record<string, string> = {
    'en-GB': 'en-US',
    'es-419': 'es-ES',
    'zh-TW': 'zh-CN',
};

function Format(Text: string, Values?: Vars): string {
    if (!Values) return Text;
    return Text.replace(/\{(\w+)\}/g, (Match, Name) => (Name in Values ? String(Values[Name]) : Match));
}

// Texto já traduzido para o idioma do usuário, com {placeholders} preenchidos
export function T(Locale: string | null | undefined, Key: string, Values?: Vars): string {
    const Chain = [Locale, Locale ? Fallbacks[Locale] : undefined, 'en-US'];

    for (const Candidate of Chain) {
        const Text = Candidate ? Dictionaries[Candidate]?.[Key] : undefined;
        if (Text) return Format(Text, Values);
    }

    return Key;
}

// Só a tradução exata do idioma, sem cair em outro (usado pelo /devex)
export function TryT(Locale: string | null | undefined, Key: string, Values?: Vars): string | undefined {
    const Text = Locale ? Dictionaries[Locale]?.[Key] : undefined;
    return Text ? Format(Text, Values) : undefined;
}

// Mapa { idioma: texto } para setNameLocalizations / setDescriptionLocalizations
export function Localizations(Key: string): Partial<Record<DiscordLocale, string>> {
    const Result: Partial<Record<DiscordLocale, string>> = {};

    for (const Locale of DiscordLocales) {
        const Text = Dictionaries[Locale]?.[Key];
        if (Text) Result[Locale] = Text;
    }

    return Result;
}

// Aplica nome e descrição traduzidos num comando, opção ou subcomando
export function Localize<B extends { setNameLocalizations: (Map: any) => any; setDescriptionLocalizations: (Map: any) => any }>(
    Builder: B,
    Prefix: string,
    DescriptionKey = `${Prefix}.description`,
): B {
    Builder.setNameLocalizations(Localizations(`${Prefix}.name`));
    Builder.setDescriptionLocalizations(Localizations(DescriptionKey));
    return Builder;
}

// Erro com mensagem traduzível, para os serviços que não sabem o idioma do usuário
export class LocalizedError extends Error {
    Key: string;
    Values?: Vars;

    constructor(Key: string, Values?: Vars) {
        super(T('pt-BR', Key, Values));
        this.name = 'LocalizedError';
        this.Key = Key;
        this.Values = Values;
    }
}

export function ErrorText(Locale: string | null | undefined, Error: unknown, FallbackKey = 'common.unknownError'): string {
    if (Error instanceof LocalizedError) {
        return T(Locale, Error.Key, Error.Values);
    }

    return T(Locale, FallbackKey);
}
