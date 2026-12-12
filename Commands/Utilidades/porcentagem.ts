import {
    InteractionContextType,
    SlashCommandBuilder,
    EmbedBuilder,
    AttachmentBuilder,
    ApplicationIntegrationType,
    MessageFlags,
} from 'discord.js';
import { Localize, T } from '../../Services/I18n';

const Command = {

    data: Localize(new SlashCommandBuilder()
        .setName('porcentagem')
        .setDescription('Descubra o preço da Gamepass do Roblox para receber um valor depois da taxa de 30%'), 'porcentagem')
        .setIntegrationTypes(
            ApplicationIntegrationType.GuildInstall,
            ApplicationIntegrationType.UserInstall
        )
        .setContexts(
            InteractionContextType.Guild,
            InteractionContextType.BotDM,
            InteractionContextType.PrivateChannel
        )
        .addStringOption(Option =>
            Localize(Option
                .setName('valor')
                .setDescription('Quantos Robux você quer receber'), 'porcentagem.option.valor')
                .setRequired(true)),

    async run(Client: any, Interaction: any) {

        const ValorString = Interaction.options.getString('valor');
        const Valor = parseFloat(ValorString);

        if (isNaN(Valor)) {

            return Interaction.reply({

                content: T(Interaction.locale, 'porcentagem.invalid'),
                flags: MessageFlags.Ephemeral,

            });

        }

        const Resultado = Math.ceil(Valor / 0.7);

        const Embed = new EmbedBuilder()

            .setColor('#98F768')
            .setTitle(T(Interaction.locale, 'porcentagem.title', { value: Valor.toLocaleString(Interaction.locale) }))
            .setDescription(`<:Robux:1311957287178469447> **${Resultado.toLocaleString(Interaction.locale)}**`);

        await Interaction.reply({ embeds: [Embed] });

    },

};

export default Command;

