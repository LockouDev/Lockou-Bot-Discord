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

config({ path: fileURLToPath(new URL('../../.env', import.meta.url)), quiet: true });

export function buildLocationEmbed(result: PhotoLocation): EmbedBuilder {
    const embed = new EmbedBuilder()
        .setColor(result.identified ? '#98F768' : '#E9B44C')
        .setTitle(result.source === 'gps'
            ? 'Localização nos metadados'
            : result.identified ? 'Localização provável' : 'Local não identificado')
        .setDescription(escapeMarkdown(result.explanation).slice(0, 1_800));

    const fields = [
        { name: 'País', value: result.country },
        { name: 'Região', value: result.region },
        { name: 'Cidade', value: result.city },
        { name: 'Ponto de referência', value: result.landmark },
    ].filter((field): field is { name: string; value: string } => Boolean(field.value));

    if (fields.length) {
        embed.addFields(fields.map((field) => ({
            name: field.name,
            value: escapeMarkdown(field.value).slice(0, 400),
            inline: true,
        })));
    }

    if (result.source === 'visual' && result.identified) {
        embed.addFields({ name: 'Confiança estimada pela IA', value: result.confidence ?? 'baixa', inline: true });
    }

    if (result.clues.length) {
        embed.addFields({
            name: 'Pistas na imagem',
            value: result.clues.map((clue) => `• ${escapeMarkdown(clue)}`).join('\n').slice(0, 1_024),
        });
    }

    if (result.latitude !== null && result.longitude !== null) {
        const coordinates = `${result.latitude.toFixed(5)}, ${result.longitude.toFixed(5)}`;
        const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(coordinates)}`;

        embed.addFields({
            name: result.source === 'gps' ? 'Coordenadas do arquivo' : 'Coordenadas aproximadas',
            value: `\`${coordinates}\`\n[Abrir no mapa](${mapUrl})`,
        });
    }

    return embed.setFooter({
        text: result.source === 'gps'
            ? 'Origem: GPS do arquivo • Metadados podem ter sido alterados'
            : 'Estimativa visual do Gemini • Pode estar incorreta',
    });
}

const Command = {
    data: new SlashCommandBuilder()
        .setName('localizar')
        .setDescription('Tenta identificar a localização de uma imagem por GPS ou IA')
        .setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall)
        .setContexts(
            InteractionContextType.Guild,
            InteractionContextType.BotDM,
            InteractionContextType.PrivateChannel,
        )
        .addAttachmentOption((option) => option
            .setName('imagem')
            .setDescription('Foto do cenário que você quer localizar, de até 10 MB')
            .setRequired(true)),

    async run(_client: unknown, interaction: ChatInputCommandInteraction): Promise<void> {
        const attachment = interaction.options.getAttachment('imagem', true);

        if (attachment.size > MAX_IMAGE_BYTES || !/\.(jpe?g|png|webp|gif|tiff?|avif|heic)$/i.test(attachment.name ?? '')) {
            await interaction.reply({
                embeds: [new EmbedBuilder()
                    .setColor('#FF4D5A')
                    .setTitle('Não foi possível ler a imagem')
                    .setDescription('Envie uma imagem JPG, PNG, WebP, GIF, TIFF, AVIF ou HEIC de até 10 MB')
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
                    .setTitle('Aguarde um momento')
                    .setDescription('Já estou analisando outras imagens, aguarde um momento e tente novamente')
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
                );
                embed = buildLocationEmbed(result);
            } catch (error) {
                const message = getLocationError(error);
                console.error('[LOCALIZAR]', message);
                embed = new EmbedBuilder()
                    .setColor('#FF4D5A')
                    .setTitle('Não foi possível localizar a imagem')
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
