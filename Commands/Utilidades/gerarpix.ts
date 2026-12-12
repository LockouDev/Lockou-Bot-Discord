import 'dotenv/config';
import {
    InteractionContextType,
    EmbedBuilder,
    SlashCommandBuilder,
    AttachmentBuilder,
    ApplicationIntegrationType,
    MessageFlags,
} from 'discord.js';
import Fs from 'node:fs';
import Path from 'node:path';
import { Localize, T } from '../../Services/I18n';

type Authorization = {
    userId: string;
    commandName: string;
};

const FilePath = Path.join(process.cwd(), 'Registro', 'autorizacoes.json');

function LoadAuthorizations(): Authorization[] {
    Fs.mkdirSync(Path.dirname(FilePath), { recursive: true });

    if (!Fs.existsSync(FilePath)) {
        Fs.writeFileSync(FilePath, '[]', 'utf-8');
    }

    try {
        const Data = Fs.readFileSync(FilePath, 'utf-8');
        const Parsed = JSON.parse(Data);
        return Array.isArray(Parsed) ? Parsed : [];
    } catch {
        return [];
    }
}

const Command = {
    data: Localize(new SlashCommandBuilder()
        .setName('gerarpix')
        .setDescription('Gerar pix'), 'gerarpix')
        .setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall)
        .setContexts(
            InteractionContextType.Guild,
            InteractionContextType.BotDM,
            InteractionContextType.PrivateChannel,
        )
        .addNumberOption((Option) =>
            Localize(Option
                .setName('valor')
                .setDescription('Valor em Real Brasileiro'), 'gerarpix.option.valor')
                .setRequired(true),
        )
        .addStringOption((Option) =>
            Localize(Option
                .setName('descricao')
                .setDescription('Descrição do PIX'), 'gerarpix.option.descricao')
                .setRequired(true),
        ),

    async run(_client: any, Interaction: any) {
        const Locale: string = Interaction.locale;
        const BotOwnerId = process.env.BOT_OWNER;
        const Authorizations = LoadAuthorizations();

        const IsAuthorized =
            Interaction.user.id === BotOwnerId ||
            Authorizations.some(
                (Authorization) =>
                    Authorization.userId === Interaction.user.id &&
                    Authorization.commandName === 'gerarpix',
            );

        if (!IsAuthorized) {
            const Embed = new EmbedBuilder()
                .setColor('Red')
                .setTitle(T(Locale, 'common.accessDenied'))
                .setDescription(
                    T(Locale, 'common.notAuthorized'),
                );

            await Interaction.reply({ embeds: [Embed], flags: MessageFlags.Ephemeral });
            return;
        }

        const Amount = Interaction.options.getNumber('valor');
        if (!Amount || Amount <= 0) {
            await Interaction.reply({
                content: T(Locale, 'gerarpix.positive'),
                flags: MessageFlags.Ephemeral,
            });
            return;
        }

        const Description = Interaction.options.getString('descricao');
        if (!Description) {
            await Interaction.reply({
                content: T(Locale, 'gerarpix.invalidDescription'),
                flags: MessageFlags.Ephemeral,
            });
            return;
        }

        const AccessToken = process.env.MERCADO_PAGO_ACCESS_TEST_TOKEN;
        const PayerEmail = process.env.MERCADO_PAGO_EMAIL;
        if (!AccessToken || !PayerEmail) {
            await Interaction.reply({
                content: T(Locale, 'gerarpix.credentialsMissing'),
                flags: MessageFlags.Ephemeral,
            });
            return;
        }

        try {
            await Interaction.deferReply();

            // Chamada direta à API do Mercado Pago, sem o SDK, para economizar memória
            const ApiResponse = await fetch('https://api.mercadopago.com/v1/payments', {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${AccessToken}`,
                    'Content-Type': 'application/json',
                    'X-Idempotency-Key': Interaction.id,
                },
                body: JSON.stringify({
                    transaction_amount: Amount,
                    description: Description,
                    payment_method_id: 'pix',
                    payer: { email: PayerEmail },
                }),
                signal: AbortSignal.timeout(10_000),
            });

            const Response = (await ApiResponse.json().catch(() => null)) as any;
            if (!ApiResponse.ok) {
                throw new Error(`Mercado Pago retornou ${ApiResponse.status}: ${Response?.message ?? 'sem detalhes'}`);
            }

            const TransactionData = Response?.point_of_interaction?.transaction_data;
            const QrCodeBase64 = TransactionData?.qr_code_base64 as string | undefined;
            const CopyPasteCode = TransactionData?.qr_code as string | undefined;

            if (!QrCodeBase64 || !CopyPasteCode) {
                throw new Error('Resposta do Mercado Pago sem QR Code de PIX');
            }

            const QrCodeBuffer = Buffer.from(QrCodeBase64, 'base64');
            const Attachment = new AttachmentBuilder(QrCodeBuffer, { name: 'qrcode.png' });
            const Embed = new EmbedBuilder()
                .setColor('#4DB6AC')
                .setTitle(T(Locale, 'gerarpix.title', { amount: Amount.toLocaleString(Locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }))
                .setDescription(`${T(Locale, 'gerarpix.copyPaste')}\n\`\`\`${CopyPasteCode}\`\`\``)
                .addFields([
                    {
                        name: T(Locale, 'gerarpix.paymentDescription'),
                        value: `\`\`${Description}\`\``,
                        inline: false,
                    },
                ])
                .setImage('attachment://qrcode.png');

            await Interaction.editReply({ embeds: [Embed], files: [Attachment] });
        } catch (Error) {
            console.error('[GERARPIX] Falha ao gerar pagamento PIX:', Error);
            if (Interaction.deferred || Interaction.replied) {
                await Interaction.editReply({
                    content: T(Locale, 'gerarpix.error'),
                });
                return;
            }

            await Interaction.reply({
                content: T(Locale, 'gerarpix.error'),
                flags: MessageFlags.Ephemeral,
            });
        }
    },
};

export default Command;
