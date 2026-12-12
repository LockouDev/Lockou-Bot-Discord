import {
    InteractionContextType,
    SlashCommandBuilder,
    EmbedBuilder,
    CommandInteraction,
    ApplicationIntegrationType,
    User,
} from 'discord.js';
import { Localize, T } from '../../Services/I18n';

const Command = {
    data: Localize(new SlashCommandBuilder()
        .setName('banner')
        .setDescription('Veja o banner de um usuário'), 'banner')
        .setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall)
        .setContexts(InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel)
        .addUserOption((Option) =>
            Localize(Option
                .setName('usuario')
                .setDescription('Usuário para ver o banner'), 'banner.option.usuario')
                .setRequired(false),
        )
        .addStringOption((Option) =>
            Localize(Option
                .setName('id')
                .setDescription('ID do usuário para ver o banner'), 'banner.option.id')
                .setRequired(false),
        ),

    async run(Client: any, Interaction: CommandInteraction) {
        if (!Interaction.isChatInputCommand()) {
            return;
        }

        const IsInteractionAlreadyAcknowledged = (Error: any): boolean =>
            Error?.code === 40060 || Error?.rawError?.code === 40060;
        const IsUnknownInteraction = (Error: any): boolean =>
            Error?.code === 10062 || Error?.rawError?.code === 10062;
        const IsInteractionNotReplied = (Error: any): boolean => Error?.code === 'InteractionNotReplied';
        const IsIgnorableInteractionError = (Error: any): boolean =>
            IsInteractionAlreadyAcknowledged(Error) || IsUnknownInteraction(Error) || IsInteractionNotReplied(Error);

        const EnsureInteractionAcknowledged = async (): Promise<boolean> => {
            if (Interaction.deferred || Interaction.replied) {
                return true;
            }

            try {
                await Interaction.deferReply();
                return true;
            } catch (Error) {
                if (IsIgnorableInteractionError(Error)) {
                    return false;
                }

                throw Error;
            }
        };

        const Respond = async (Payload: any) => {
            const CanReply = await EnsureInteractionAcknowledged();
            if (!CanReply) {
                return;
            }

            try {
                await Interaction.editReply(Payload);
            } catch (Error) {
                if (IsIgnorableInteractionError(Error)) {
                    return;
                }

                throw Error;
            }
        };

        const CanReply = await EnsureInteractionAcknowledged();
        if (!CanReply) {
            return;
        }

        try {
            let User: User | null = Interaction.options.getUser('usuario');
            const Id = Interaction.options.getString('id');

            if (!User && Id) {
                try {
                    User = await Client.users.fetch(Id, { force: true });
                } catch {
                    await Respond({
                        content: T(Interaction.locale, 'banner.notFound'),
                    });
                    return;
                }
            }

            if (!User) {
                User = Interaction.user;
            }

            const FetchedUser = User.banner !== undefined ? User : await Client.users.fetch(User.id, { force: true });
            const IsAnimatedBanner = Boolean(FetchedUser.banner?.startsWith('a_'));
            let BannerUrl = FetchedUser.bannerURL({ size: 1024, extension: IsAnimatedBanner ? 'gif' : 'png' });
            if (!BannerUrl && IsAnimatedBanner) {
                BannerUrl = FetchedUser.bannerURL({ size: 1024, extension: 'png' });
            }

            if (!BannerUrl) {
                await Respond({
                    content: T(Interaction.locale, 'banner.none', { user: User.username }),
                });
                return;
            }

            const Embed = new EmbedBuilder()
                .setColor('#98F768')
                .setTitle(T(Interaction.locale, 'banner.title', { user: User.username }))
                .setURL(BannerUrl)
                .setImage(BannerUrl);

            await Respond({ content: BannerUrl, embeds: [Embed] });
        } catch (Error) {
            console.error('Erro no comando /banner:', Error);
            await Respond({
                content: T(Interaction.locale, 'banner.error'),
            });
        }
    },
};

export default Command;
