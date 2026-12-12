import { InteractionContextType, EmbedBuilder, SlashCommandBuilder, ApplicationIntegrationType, MessageFlags } from 'discord.js';
import { Localize, T } from '../../Services/I18n';

const RobloxCookie = process.env.COOKIE?.trim() ?? null;
const UserAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36';
const ProfileApiUrl = 'https://apis.roblox.com/profile-platform-api/v1/profiles/get';

const PlusEmoji = '<:RobloxPlus:1581139302581014558>';
const PremiumEmoji = '<:Premium:1315261369955913728>';
const ConfirmEmoji = '<:Confirm:1315286412664508426>';
const DeclineEmoji = '<:Decline:1315286423170977803>';

type ProfileHeader = {
  isPremium?: boolean;
  isRobloxPlus?: boolean;
  isVerified?: boolean;
  counts?: {
    friendsCount?: number;
    followersCount?: number;
    followingsCount?: number;
    isFriendsCountEnabled?: boolean;
    isFollowersCountEnabled?: boolean;
    isFollowingsCountEnabled?: boolean;
  };
};

let CsrfToken = '';

async function RobloxRequest(Url: string, Options: { Method?: 'GET' | 'POST'; Body?: unknown; UseCookie?: boolean; TimeoutMs?: number } = {}): Promise<any> {
  const Method = Options.Method ?? 'GET';

  for (let Attempt = 0; Attempt < 2; Attempt++) {
    const Headers: Record<string, string> = {
      Accept: 'application/json',
      'User-Agent': UserAgent,
    };

    if (Options.Body !== undefined) {
      Headers['Content-Type'] = 'application/json';
    }

    if (Options.UseCookie && RobloxCookie) {
      Headers.Cookie = `.ROBLOSECURITY=${RobloxCookie}`;

      if (Method === 'POST' && CsrfToken) {
        Headers['x-csrf-token'] = CsrfToken;
      }
    }

    const Response = await fetch(Url, {
      method: Method,
      headers: Headers,
      body: Options.Body !== undefined ? JSON.stringify(Options.Body) : undefined,
      signal: AbortSignal.timeout(Options.TimeoutMs ?? 8000),
    });

    // O Roblox devolve 403 com um token novo quando o x-csrf-token expira
    const NewToken = Response.headers.get('x-csrf-token');
    if (Response.status === 403 && NewToken && Attempt === 0) {
      CsrfToken = NewToken;
      continue;
    }

    if (!Response.ok) {
      throw new Error(`${Method} ${Url} retornou ${Response.status}`);
    }

    return Response.json();
  }

  throw new Error(`${Method} ${Url} falhou`);
}

async function FetchProfileHeader(UserId: number): Promise<ProfileHeader | null> {
  if (!RobloxCookie) {
    return null;
  }

  try {
    const Data = await RobloxRequest(ProfileApiUrl, {
      Method: 'POST',
      UseCookie: true,
      Body: {
        profileType: 'User',
        profileId: String(UserId),
        components: [{ component: 'UserProfileHeader' }],
      },
    });

    return Data?.components?.UserProfileHeader ?? null;
  } catch (Error) {
    console.warn(`[PROCURAR] Falha na API de perfil para ${UserId}:`, Error);
    return null;
  }
}

// Usado só se a API de perfil falhar; o contador de seguidores costuma dar 429
async function FetchLegacyCount(Url: string): Promise<number | null> {
  try {
    const Data = await RobloxRequest(Url, { UseCookie: true, TimeoutMs: 5000 });
    const Count = Number(Data?.count);
    return Number.isFinite(Count) ? Count : null;
  } catch {
    return null;
  }
}

function FormatCount(Locale: string, Count: number | null | undefined, Enabled: boolean | undefined): string {
  if (Enabled === false) {
    return T(Locale, 'procurar.hidden');
  }

  if (typeof Count !== 'number' || !Number.isFinite(Count)) {
    return 'N/A';
  }

  return Count.toLocaleString(Locale);
}

function FormatSubscription(Locale: string, Header: ProfileHeader | null): string {
  if (!Header) {
    return 'N/A';
  }

  if (Header.isRobloxPlus) {
    return `${ConfirmEmoji} ${T(Locale, 'common.yes')}`;
  }

  if (Header.isPremium) {
    return `${ConfirmEmoji} ${T(Locale, 'procurar.legacyPremium')}`;
  }

  return `${DeclineEmoji} ${T(Locale, 'common.no')}`;
}

const Command = {

  data: Localize(new SlashCommandBuilder()
    .setName('procurar')
    .setDescription('Procurar um jogador no Roblox!'), 'procurar')
    .setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall)
    .setContexts(InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel)
    .addStringOption(Option =>
      Localize(Option.setName('player')
        .setDescription('Nickname do player'), 'procurar.option.player')
        .setRequired(true)
    ),

  async run(_Client: any, Interaction: any): Promise<void> {
    const Locale: string = Interaction.locale;
    const Player = Interaction.options.getString('player')?.trim();
    if (!Player) {
      await Interaction.reply({ content: T(Locale, 'procurar.invalidName'), flags: MessageFlags.Ephemeral });
      return;
    }

    await Interaction.deferReply();

    try {
      const UserResponse = await RobloxRequest('https://users.roblox.com/v1/usernames/users', {
        Method: 'POST',
        Body: { usernames: [Player], excludeBannedUsers: false },
      });

      const PlayerData = UserResponse?.data?.[0];
      if (!PlayerData) {
        await Interaction.editReply({
          embeds: [new EmbedBuilder()
            .setColor('#FB5151')
            .setTitle(`<:ContentDeleted:1315331180521979904> ${T(Locale, 'procurar.notFoundTitle')}`)
            .setDescription(T(Locale, 'procurar.notFoundDescription', { player: Player }))
          ]
        });
        return;
      }

      const UserId: number = PlayerData.id;

      const [Info, Thumb, Headshot, PresenceRaw, Header] = await Promise.all([
        RobloxRequest(`https://users.roblox.com/v1/users/${UserId}`),
        RobloxRequest(`https://thumbnails.roblox.com/v1/users/avatar?userIds=${UserId}&size=420x420&format=Png&isCircular=false`).catch(() => null),
        RobloxRequest(`https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${UserId}&size=150x150&format=Png&isCircular=true`).catch(() => null),
        RobloxRequest('https://presence.roblox.com/v1/presence/users', { Method: 'POST', Body: { userIds: [UserId] } }).catch(() => null),
        FetchProfileHeader(UserId),
      ]);

      const Counts = Header?.counts;
      let FriendsCount = Counts?.friendsCount ?? null;
      let FollowersCount = Counts?.followersCount ?? null;
      let FollowingsCount = Counts?.followingsCount ?? null;

      if (!Counts && !Info.isBanned) {
        [FriendsCount, FollowersCount, FollowingsCount] = await Promise.all([
          FetchLegacyCount(`https://friends.roblox.com/v1/users/${UserId}/friends/count`),
          FetchLegacyCount(`https://friends.roblox.com/v1/users/${UserId}/followers/count`),
          FetchLegacyCount(`https://friends.roblox.com/v1/users/${UserId}/followings/count`),
        ]);
      }

      const PresenceType: number = PresenceRaw?.userPresences?.[0]?.userPresenceType ?? 0;
      const CreatedMs = new Date(Info.created).getTime();

      const PresenceIcons: Record<number, string> = {
        0: '<:Offline:1315623606176190505>',
        1: '<:Online:1315623596730880001>',
        2: '<:Playing:1315623571619446784>',
        3: '<:Studio:1315623586903621632>'
      };

      const PresenceTexts: Record<number, string> = {
        0: T(Locale, 'procurar.presence.offline'),
        1: T(Locale, 'procurar.presence.online'),
        2: T(Locale, 'procurar.presence.playing'),
        3: T(Locale, 'procurar.presence.studio'),
      };

      const PresenceIcon = PresenceIcons[PresenceType] ?? PresenceIcons[0];
      const PresenceText = PresenceTexts[PresenceType] ?? T(Locale, 'common.unknown');

      const DisplayNameFormatted = Info.name === Info.displayName ? Info.name : `${Info.name} (${Info.displayName})`;
      const BanStatus = Info.isBanned ? `${ConfirmEmoji} ${T(Locale, 'common.yes')}` : `${DeclineEmoji} ${T(Locale, 'common.no')}`;
      const SubscriptionEmoji = !Header?.isRobloxPlus && Header?.isPremium ? PremiumEmoji : PlusEmoji;
      const AvatarUrl: string | undefined = Thumb?.data?.[0]?.imageUrl;
      const HeadshotUrl: string | undefined = Headshot?.data?.[0]?.imageUrl;

      const Embed = new EmbedBuilder()
        .setColor(Info.isBanned ? '#FB5151' : '#50FB5B')
        .setAuthor({ name: T(Locale, 'procurar.profileOf', { name: Info.name }), iconURL: 'https://img.icons8.com/ios11/200/FFFFFF/roblox.png' })
        .setTitle(`${PresenceIcon} ${DisplayNameFormatted}${Header?.isVerified ? ' ☑️' : ''}`)
        .setURL(`https://www.roblox.com/users/${UserId}/profile`)
        .setDescription(Info.description?.trim() || null)
        .addFields(
          { name: `<:PlayerIcon:1315270644107182140> ${T(Locale, 'procurar.playerId')}`, value: `\`${UserId}\``, inline: true },
          { name: `<:ContentDeleted:1315331180521979904> ${T(Locale, 'procurar.banned')}`, value: BanStatus, inline: true },
          { name: `${SubscriptionEmoji} ${T(Locale, 'procurar.robloxPlus')}`, value: FormatSubscription(Locale, Header), inline: true },
          { name: `<:DateAccount:1315278306425438248> ${T(Locale, 'procurar.created')}`, value: `<t:${Math.floor(CreatedMs / 1000)}:d>`, inline: true },
          { name: `<:CreatedAccount:1315277832871739413> ${T(Locale, 'procurar.accountAge')}`, value: T(Locale, 'procurar.days', { days: Math.floor((Date.now() - CreatedMs) / 86400000).toLocaleString(Locale) }), inline: true },
          { name: `${PresenceIcon} ${T(Locale, 'procurar.status')}`, value: PresenceText, inline: true },
        )
        .setFooter({ text: DisplayNameFormatted, iconURL: HeadshotUrl })
        .setTimestamp();

      if (AvatarUrl) {
        Embed.setThumbnail(AvatarUrl);
      }

      if (!Info.isBanned) {
        Embed.addFields(
          { name: `<:Friends:1315278590685745205> ${T(Locale, 'procurar.connections')}`, value: FormatCount(Locale, FriendsCount, Counts?.isFriendsCountEnabled), inline: true },
          { name: `<:Followers:1315279069029601371> ${T(Locale, 'procurar.followers')}`, value: FormatCount(Locale, FollowersCount, Counts?.isFollowersCountEnabled), inline: true },
          { name: `<:Following:1315280134244401204> ${T(Locale, 'procurar.following')}`, value: FormatCount(Locale, FollowingsCount, Counts?.isFollowingsCountEnabled), inline: true },
        );
      }

      await Interaction.editReply({ embeds: [Embed] });
    } catch (Error) {
      console.error('[PROCURAR] Erro ao buscar informações do jogador:', Error);
      await Interaction.editReply({
        content: `<:Roblox:1314141291621126165> ${T(Locale, 'procurar.error')}`,
      });
    }
  }

}

export default Command;
