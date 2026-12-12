import {
    ApplicationIntegrationType,
    AttachmentBuilder,
    EmbedBuilder,
    InteractionContextType,
    MessageFlags,
    SlashCommandBuilder,
    type Attachment,
    type ChatInputCommandInteraction,
} from 'discord.js';
import Dotenv from 'dotenv';
import Path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
    IMAGE_INPUT_OPTIONS,
    MAX_IMAGE_BYTES,
    loadSharp,
    downloadImage,
    tryAcquireImageJob,
} from '../../Services/ImageProcessing';
import { ErrorText, Localize, LocalizedError, T } from '../../Services/I18n';

type OcrParsedResult = {
    ParsedText?: string | null;
    ErrorMessage?: string | string[] | null;
    ErrorDetails?: string | null;
};

type OcrApiResponse = {
    IsErroredOnProcessing?: boolean;
    ErrorMessage?: string | string[] | null;
    ErrorDetails?: string | null;
    ParsedResults?: OcrParsedResult[];
};

const OCR_ENDPOINT = 'https://api.ocr.space/parse/image';
const MAX_FILE_SIZE_BYTES = 1 * 1024 * 1024;
const SUPPORTED_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'gif', 'bmp', 'tif', 'tiff', 'pdf']);
const ProjectRoot = Path.resolve(Path.dirname(fileURLToPath(import.meta.url)), '..', '..');

// Uses the bot root instead of PM2's current directory when loading the API key
Dotenv.config({
    path: Path.join(ProjectRoot, '.env'),
    override: false,
    quiet: true,
});

function getExtension(attachment: Attachment): string {
    const filename = attachment.name ?? '';
    const extension = filename.split('.').pop()?.toLowerCase() ?? '';

    return extension;
}

function formatApiError(value: string | string[] | null | undefined): string {
    if (Array.isArray(value)) {
        return value.join(' ');
    }

    return value?.trim() || '';
}

function getParsedText(result: OcrApiResponse): string {
    const parsedText = result.ParsedResults
        ?.map((page) => page.ParsedText?.trim())
        .filter((text): text is string => Boolean(text))
        .join('\n\n');

    if (parsedText) {
        return parsedText;
    }

    const pageError = result.ParsedResults
        ?.map((page) => formatApiError(page.ErrorMessage ?? page.ErrorDetails))
        .find((message) => message !== '');

    throwApiError(pageError ?? formatApiError(result.ErrorMessage ?? result.ErrorDetails));
}

// Mensagem que veio da própria OCR.space, ou um aviso traduzido quando ela não explica
function throwApiError(message: string): never {
    if (message) {
        throw new Error(message);
    }

    throw new LocalizedError('ocr.apiNoReason');
}

function formatPreview(text: string): string {
    const maximumLength = 3_700;
    const safeText = text.replace(/```/g, '``\\`');

    if (safeText.length <= maximumLength) {
        return `\`\`\`\n${safeText}\n\`\`\``;
    }

    return `\`\`\`\n${safeText.slice(0, maximumLength)}\n…\n\`\`\``;
}

async function prepareOcrFile(attachment: Attachment): Promise<{
    buffer: Buffer;
    filename: string;
    contentType: string;
    wasCompressed: boolean;
}> {
    const originalBuffer = await downloadImage(attachment.url);

    if (originalBuffer.byteLength <= MAX_FILE_SIZE_BYTES) {
        return {
            buffer: originalBuffer,
            filename: attachment.name ?? `imagem.${getExtension(attachment) || 'png'}`,
            contentType: attachment.contentType ?? 'application/octet-stream',
            wasCompressed: false,
        };
    }

    if (getExtension(attachment) === 'pdf') {
        throw new LocalizedError('ocr.pdfTooBig');
    }

    try {
        const Sharp = await loadSharp();
        let compressedBuffer = await Sharp(originalBuffer, IMAGE_INPUT_OPTIONS)
            .rotate()
            .resize({
                width: 2_000,
                height: 2_000,
                fit: 'inside',
                withoutEnlargement: true,
            })
            .flatten({ background: '#FFFFFF' })
            .jpeg({ quality: 85 })
            .toBuffer();

        if (compressedBuffer.byteLength > MAX_FILE_SIZE_BYTES) {
            const smaller = await Sharp(compressedBuffer, IMAGE_INPUT_OPTIONS)
                .resize({ width: 1_200, height: 1_200, fit: 'inside', withoutEnlargement: true })
                .jpeg({ quality: 70 })
                .toBuffer();
            compressedBuffer.fill(0);
            compressedBuffer = smaller;
        }

        if (compressedBuffer.byteLength <= MAX_FILE_SIZE_BYTES) {
            return {
                buffer: compressedBuffer,
                filename: 'ocr-imagem.jpg',
                contentType: 'image/jpeg',
                wasCompressed: true,
            };
        }
    } catch {
        throw new LocalizedError('ocr.optimizeFailed');
    } finally {
        originalBuffer.fill(0);
    }

    throw new LocalizedError('ocr.stillTooBig');
}

async function extractText(attachment: Attachment, apiKey: string): Promise<{
    text: string;
    wasCompressed: boolean;
}> {
    const file = await prepareOcrFile(attachment);
    const blobBuffer = new ArrayBuffer(file.buffer.byteLength);
    new Uint8Array(blobBuffer).set(file.buffer);
    const form = new FormData();
    form.append('file', new Blob([blobBuffer], { type: file.contentType }), file.filename);
    form.append('language', 'por');
    form.append('OCREngine', '2');
    form.append('detectOrientation', 'true');
    form.append('scale', 'true');
    form.append('isOverlayRequired', 'false');

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30_000);

    try {
        const response = await fetch(OCR_ENDPOINT, {
            method: 'POST',
            headers: {
                apikey: apiKey,
            },
            body: form,
            signal: controller.signal,
        });

        const result = await response.json().catch(() => null) as OcrApiResponse | null;

        if (!response.ok) {
            if (response.status === 429) {
                throw new LocalizedError('ocr.rateLimited');
            }

            if (!result) {
                throw new LocalizedError('ocr.apiHttp', { status: response.status });
            }

            throwApiError(formatApiError(result.ErrorMessage ?? result.ErrorDetails));
        }

        if (!result || result.IsErroredOnProcessing) {
            throwApiError(formatApiError(result?.ErrorMessage ?? result?.ErrorDetails));
        }

        return {
            text: getParsedText(result),
            wasCompressed: file.wasCompressed,
        };
    } finally {
        clearTimeout(timeout);
    }
}

const Command = {
    data: Localize(new SlashCommandBuilder()
        .setName('ocr')
        .setDescription('Lê o texto de uma imagem ou PDF'), 'ocr')
        .setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall)
        .setContexts(
            InteractionContextType.Guild,
            InteractionContextType.BotDM,
            InteractionContextType.PrivateChannel,
        )
        .addAttachmentOption((option) =>
            Localize(option
                .setName('imagem')
                .setDescription('Imagem ou PDF contendo o texto'), 'ocr.option.imagem')
                .setRequired(true),
        ),

    async run(_client: unknown, interaction: ChatInputCommandInteraction): Promise<void> {
        const locale = interaction.locale ?? 'pt-BR';
        const attachment = interaction.options.getAttachment('imagem', true);
        const apiKey = process.env.OCR_KEY?.trim();

        if (!apiKey) {
            await interaction.reply({
                content: T(locale, 'ocr.keyMissing'),
                flags: MessageFlags.Ephemeral,
            });
            return;
        }

        const extension = getExtension(attachment);

        if (!SUPPORTED_EXTENSIONS.has(extension)) {
            await interaction.reply({
                content: T(locale, 'ocr.unsupported'),
                flags: MessageFlags.Ephemeral,
            });
            return;
        }

        if (attachment.size > MAX_IMAGE_BYTES) {
            await interaction.reply({ content: T(locale, 'common.fileTooBig'), flags: MessageFlags.Ephemeral });
            return;
        }

        const releaseImageJob = tryAcquireImageJob();

        if (!releaseImageJob) {
            await interaction.reply({
                content: T(locale, 'common.busyImage'),
                flags: MessageFlags.Ephemeral,
            });
            return;
        }

        try {
            await interaction.deferReply();
            const result = await extractText(attachment, apiKey);
            const parsedText = result.text;
            const isLongText = parsedText.length > 3_700;
            const files = isLongText
                ? [new AttachmentBuilder(Buffer.from(parsedText, 'utf-8'), { name: 'ocr-texto.txt' })]
                : [];

            const embed = new EmbedBuilder()
                .setColor('#98F768')
                .setTitle(T(locale, 'ocr.title'))
                .setDescription(formatPreview(parsedText))
                .setFooter({
                    text: isLongText
                        ? T(locale, 'ocr.fullAttached')
                        : result.wasCompressed
                            ? T(locale, 'ocr.optimized')
                            : T(locale, 'ocr.fileLabel', { name: attachment.name ?? T(locale, 'ocr.imageFallback') }),
                });

            await interaction.editReply({ embeds: [embed], files });
        } catch (error) {
            console.error('[OCR] Erro ao ler arquivo:', error);

            const message = error instanceof LocalizedError
                ? ErrorText(locale, error)
                : error instanceof Error
                    ? error.name === 'AbortError'
                        ? T(locale, 'ocr.timeout')
                        : error.message
                    : T(locale, 'common.unknownError');

            await interaction.editReply({
                embeds: [
                    new EmbedBuilder()
                        .setColor('#FF4D5A')
                        .setTitle(T(locale, 'ocr.failTitle'))
                        .setDescription(message),
                ],
            });
        } finally {
            releaseImageJob();
        }
    },
};

export default Command;
