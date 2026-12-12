import {
    ApplicationIntegrationType,
    EmbedBuilder,
    InteractionContextType,
    MessageFlags,
    SlashCommandBuilder,
} from 'discord.js'
import {
    type Authorization,
    loadAuthorizations,
    saveAuthorizations,
} from '../../Services/Authorizations'
import { Localize, T } from '../../Services/I18n';

const AuthorizedCommands = [
    'ia',
    'pagar',
    'gerarpix',
] as const

function buildEmbed(title: string, description: string, color: number): EmbedBuilder {
    return new EmbedBuilder()
        .setColor(color)
        .setTitle(title)
        .setDescription(description)
}

function isAuthorizedCommand(commandName: string): boolean {
    return AuthorizedCommands.includes(commandName as typeof AuthorizedCommands[number])
}

const Command = {
    data: Localize(new SlashCommandBuilder()
        .setName('autorizar')
        .setDescription('Gerencia autorizações de comandos sensíveis'), 'autorizar')
        .setIntegrationTypes(
            ApplicationIntegrationType.GuildInstall,
            ApplicationIntegrationType.UserInstall,
        )
        .setContexts(
            InteractionContextType.Guild,
            InteractionContextType.BotDM,
            InteractionContextType.PrivateChannel,
        )
        .addSubcommand((Subcommand) =>
            Localize(Subcommand
                .setName('adicionar')
                .setDescription('Autoriza uma pessoa a usar um comando'), 'autorizar.sub.adicionar')
                .addUserOption((Option) =>
                    Localize(Option
                        .setName('usuario')
                        .setDescription('Pessoa que receberá a autorização'), 'autorizar.option.usuario', 'autorizar.option.usuario.addDescription')
                        .setRequired(true),
                )
                .addStringOption((Option) =>
                    Localize(Option
                        .setName('comando')
                        .setDescription('Comando que será liberado'), 'autorizar.option.comando', 'autorizar.option.comando.addDescription')
                        .setRequired(true)
                        .addChoices(
                            ...AuthorizedCommands.map((Name) => ({
                                name: Name,
                                value: Name,
                            })),
                        ),
                ),
        )
        .addSubcommand((Subcommand) =>
            Localize(Subcommand
                .setName('remover')
                .setDescription('Remove a autorização de uma pessoa'), 'autorizar.sub.remover')
                .addUserOption((Option) =>
                    Localize(Option
                        .setName('usuario')
                        .setDescription('Pessoa que perderá a autorização'), 'autorizar.option.usuario', 'autorizar.option.usuario.removeDescription')
                        .setRequired(true),
                )
                .addStringOption((Option) =>
                    Localize(Option
                        .setName('comando')
                        .setDescription('Comando que será removido'), 'autorizar.option.comando', 'autorizar.option.comando.removeDescription')
                        .setRequired(true)
                        .addChoices(
                            ...AuthorizedCommands.map((Name) => ({
                                name: Name,
                                value: Name,
                            })),
                        ),
                ),
        )
        .addSubcommand((Subcommand) =>
            Localize(Subcommand
                .setName('listar')
                .setDescription('Mostra as autorizações atuais'), 'autorizar.sub.listar')
        ),

    async run(_Client: unknown, Interaction: any): Promise<void> {
        const Locale: string = Interaction.locale
        const BotOwnerId = process.env.BOT_OWNER

        if (!BotOwnerId || Interaction.user.id !== BotOwnerId) {
            await Interaction.reply({
                embeds: [buildEmbed(T(Locale, 'common.accessDenied'), T(Locale, 'autorizar.ownerOnly'), 0xed4245)],
                flags: MessageFlags.Ephemeral,
            })
            return
        }

        const Subcommand = Interaction.options.getSubcommand()

        if (Subcommand === 'listar') {
            const Authorizations = loadAuthorizations()
            const Description = Authorizations.length === 0
                ? T(Locale, 'autorizar.none')
                : Authorizations
                    .map((Authorization) => `<@${Authorization.userId}> • /${Authorization.commandName}`)
                    .join('\n')

            await Interaction.reply({
                embeds: [buildEmbed(T(Locale, 'autorizar.currentTitle'), Description, 0x5865f2)],
                flags: MessageFlags.Ephemeral,
            })
            return
        }

        const User = Interaction.options.getUser('usuario', true)
        const CommandName = Interaction.options.getString('comando', true)

        if (!isAuthorizedCommand(CommandName)) {
            await Interaction.reply({
                embeds: [buildEmbed(T(Locale, 'autorizar.invalidTitle'), T(Locale, 'autorizar.invalidDescription', { command: CommandName }), 0xed4245)],
                flags: MessageFlags.Ephemeral,
            })
            return
        }

        const Authorizations = loadAuthorizations()
        const ExistingIndex = Authorizations.findIndex(
            (Authorization) =>
                Authorization.userId === User.id &&
                Authorization.commandName === CommandName,
        )

        if (Subcommand === 'adicionar') {
            if (ExistingIndex !== -1) {
                await Interaction.reply({
                    embeds: [buildEmbed(T(Locale, 'autorizar.alreadyTitle'), T(Locale, 'autorizar.alreadyDescription', { user: User.username, command: CommandName }), 0xfee75c)],
                    flags: MessageFlags.Ephemeral,
                })
                return
            }

            const NewAuthorization: Authorization = {
                userId: User.id,
                commandName: CommandName,
            }

            saveAuthorizations([...Authorizations, NewAuthorization])

            await Interaction.reply({
                embeds: [buildEmbed(T(Locale, 'autorizar.addedTitle'), T(Locale, 'autorizar.addedDescription', { user: User.username, command: CommandName }), 0x57f287)],
                flags: MessageFlags.Ephemeral,
            })
            return
        }

        if (ExistingIndex === -1) {
            await Interaction.reply({
                embeds: [buildEmbed(T(Locale, 'autorizar.notFoundTitle'), T(Locale, 'autorizar.notFoundDescription', { user: User.username, command: CommandName }), 0xfee75c)],
                flags: MessageFlags.Ephemeral,
            })
            return
        }

        saveAuthorizations(Authorizations.filter((_, Index) => Index !== ExistingIndex))

        await Interaction.reply({
            embeds: [buildEmbed(T(Locale, 'autorizar.removedTitle'), T(Locale, 'autorizar.removedDescription', { user: User.username, command: CommandName }), 0xed4245)],
            flags: MessageFlags.Ephemeral,
        })
    },
}

export default Command
