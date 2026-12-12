import {
    ApplicationIntegrationType,
    AttachmentBuilder,
    EmbedBuilder,
    InteractionContextType,
    MessageFlags,
    SlashCommandBuilder,
    escapeMarkdown,
    type ChatInputCommandInteraction,
} from 'discord.js';
import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';
import { tryAcquireImageJob } from '../../Services/ImageProcessing';
import {
    MAX_IMAGE_BYTES,
    DEFAULT_GEO_MODEL,
    downloadPhoto,
    getLocationError,
    locatePreparedPhoto,
    preparePhoto,
    type PhotoLocation,
} from '../../Services/PhotoLocation';
import { Localize, T } from '../../Services/I18n';

config({ path: fileURLToPath(new URL('../../.env', import.meta.url)), quiet: true });

const ConfidenceKeys: Record<string, string> = {
    baixa: 'localizar.confidence.low',
    média: 'localizar.confidence.medium',
    alta: 'localizar.confidence.high',
};

export function buildLocationEmbed(result: PhotoLocation, locale = 'pt-BR'): EmbedBuilder {
    const explanation = result.source === 'gps'
        ? T(locale, 'localizar.gpsExplanation')
        : result.explanation || T(locale, 'localizar.noClues');

    const embed = new EmbedBuilder()
        .setColor(result.identified ? '#98F768' : '#E9B44C')
        .setTitle(result.source === 'gps'
            ? T(locale, 'localizar.titleGps')
            : result.identified ? T(locale, 'localizar.titleProbable') : T(locale, 'localizar.titleUnknown'))
        .setDescription(escapeMarkdown(explanation).slice(0, 1_800));

    const fields = [
        { name: T(locale, 'localizar.country'), value: result.country },
        { name: T(locale, 'localizar.region'), value: result.region },
        { name: T(locale, 'localizar.city'), value: result.city },
        { name: T(locale, 'localizar.landmark'), value: result.landmark },
    ].filter((field): field is { name: string; value: string } => Boolean(field.value));

    if (fields.length) {
        embed.addFields(fields.map((field) => ({
            name: field.name,
            value: escapeMarkdown(field.value).slice(0, 400),
            inline: true,
        })));
    }

    if (result.source === 'visual' && result.identified) {
        embed.addFields({
            name: T(locale, 'localizar.confidence'),
            value: T(locale, ConfidenceKeys[result.confidence ?? 'baixa'] ?? 'localizar.confidence.low'),
            inline: true,
        });
    }

    if (result.clues.length) {
        embed.addFields({
            name: T(locale, 'localizar.clues'),
            value: result.clues.map((clue) => `• ${escapeMarkdown(clue)}`).join('\n').slice(0, 1_024),
        });
    }

    if (result.latitude !== null && result.longitude !== null) {
        const coordinates = `${result.latitude.toFixed(5)}, ${result.longitude.toFixed(5)}`;
        const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(coordinates)}`;

        embed.addFields({
            name: result.source === 'gps' ? T(locale, 'localizar.coordsFile') : T(locale, 'localizar.coordsApprox'),
            value: `\`${coordinates}\`\n[${T(locale, 'localizar.openMap')}](${mapUrl})`,
        });
    }

    return embed.setFooter({
        text: result.source === 'gps'
            ? T(locale, 'localizar.footerGps')
            : T(locale, 'localizar.footerVisual'),
    });
}

const Command = {
    data: Localize(new SlashCommandBuilder()
        .setName('localizar')
        .setDescription('Tenta identificar a localização de uma imagem por GPS ou IA'), 'localizar')
        .setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall)
        .setContexts(
            InteractionContextType.Guild,
            InteractionContextType.BotDM,
            InteractionContextType.PrivateChannel,
        )
        .addAttachmentOption((option) => Localize(option
            .setName('imagem')
            .setDescription('Foto do cenário que você quer localizar, de até 10 MB'), 'localizar.option.imagem')
            .setRequired(true)),

    async run(_client: unknown, interaction: ChatInputCommandInteraction): Promise<void> {
        const locale = interaction.locale ?? 'pt-BR';
        const attachment = interaction.options.getAttachment('imagem', true);

        if (attachment.size > MAX_IMAGE_BYTES || !/\.(jpe?g|png|webp|gif|tiff?|avif|heic)$/i.test(attachment.name ?? '')) {
            await interaction.reply({
                embeds: [new EmbedBuilder()
                    .setColor('#FF4D5A')
                    .setTitle(T(locale, 'localizar.badImageTitle'))
                    .setDescription(T(locale, 'localizar.badImageDescription'))
                    .setImage(attachment.url)],
                flags: MessageFlags.Ephemeral,
            });
            return;
        }

        const releaseImageJob = tryAcquireImageJob();

        if (!releaseImageJob) {
            await interaction.reply({
                embeds: [new EmbedBuilder()
                    .setColor('#E9B44C')
                    .setTitle(T(locale, 'common.waitTitle'))
                    .setDescription(T(locale, 'localizar.busy'))
                    .setImage(attachment.url)],
                flags: MessageFlags.Ephemeral,
            });
            return;
        }

        let image: Buffer | undefined;
        let preview: Buffer | undefined;

        try {
            await interaction.deferReply();

            let embed: EmbedBuilder;

            try {
                image = await downloadPhoto(attachment.url);
                const prepared = await preparePhoto(image);
                preview = prepared.image;
                image.fill(0);
                image = undefined;

                const result = await locatePreparedPhoto(
                    prepared,
                    process.env.AI_KEY?.trim() ?? '',
                    process.env.GEO_MODEL?.trim() || DEFAULT_GEO_MODEL,
                    locale,
                );
                embed = buildLocationEmbed(result, locale);
            } catch (error) {
                const message = getLocationError(error, locale);
                console.error('[LOCALIZAR]', message);
                embed = new EmbedBuilder()
                    .setColor('#FF4D5A')
                    .setTitle(T(locale, 'localizar.failTitle'))
                    .setDescription(message);
            }

            const files = preview
                ? [new AttachmentBuilder(preview, { name: 'localizar-imagem.jpg' })]
                : [];

            embed.setImage(preview ? 'attachment://localizar-imagem.jpg' : attachment.proxyURL || attachment.url);

            await interaction.editReply({ embeds: [embed], files, allowedMentions: { parse: [] } });
        } finally {
            image?.fill(0);
            preview?.fill(0);
            releaseImageJob();
        }
    },
};

export default Command;
