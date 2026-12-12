import {
    ApplicationIntegrationType,
    ColorResolvable,
    EmbedBuilder,
    InteractionContextType,
    SlashCommandBuilder,
} from 'discord.js';
import Config from '../../config';

import { Localize, T } from '../../Services/I18n';
const Command = {
    data: Localize(new SlashCommandBuilder()
        .setName('ping')
        .setDescription('Veja o meu ping!'), 'ping')
        .setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall)
        .setContexts(
            InteractionContextType.Guild,
            InteractionContextType.BotDM,
            InteractionContextType.PrivateChannel,
        ),

    async run(Client: any, Interaction: any) {
        const Embed = new EmbedBuilder()
            .setColor(Config.discord.color as ColorResolvable)
            .setAuthor({
                name: Client.user.username,
                iconURL: Client.user.displayAvatarURL(),
            })
            .setDescription(T(Interaction.locale, 'ping.reply', { user: Interaction.user.username, ping: Client.ws.ping }));

        await Interaction.reply({ embeds: [Embed] });
    },
};

export default Command;
