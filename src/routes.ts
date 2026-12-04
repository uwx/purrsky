import {Router} from '#/lib/routes/router'
import {type FlatNavigatorParams} from './lib/routes/types'

type AllNavigatableRoutes = Omit<
  FlatNavigatorParams,
  'NotFound' | 'SharedPreferencesTester'
>

export const router = new Router<AllNavigatableRoutes>({
  Home: ['/', '/download'],
  AuthCallback: '/auth/web/callback',
  Search: '/search',
  Atmosphere: '/atmosphere',
  AtmosphereActivityList: '/atmosphere/activity',
  Feeds: '/feeds',
  Notifications: '/notifications',
  NotificationsActivityList: '/notifications/activity',
  LegacyNotificationSettings: '/notifications/settings',
  Settings: '/settings',
  Lists: '/lists',
  Event: '/profile/:name/event/:rkey',
  EmojiPack: '/profile/:name/emoji-pack/:rkey',
  Apps: '/apps',
  /*
   * The Drive: the list, the paste editor, and an item's page. The editor is
   * registered before the item route so `/drive/new` is not read as a record
   * key.
   */
  Drive: '/drive',
  DriveEditor: '/drive/new',
  DriveItem: '/:name/drive/:rkey',
  NewsFeed: '/news',
  NewsSettings: '/news/settings',
  /*
   * The `/newsroom` paths are the news hub's old addresses, kept so shared
   * links still open. The old explore and article paths are matched before
   * the frontpage route, whose `:name` would otherwise swallow them.
   */
  NewsExplore: ['/news/explore', '/newsroom/explore'],
  NewsArticle: ['/news/article', '/newsroom/article'],
  NewsOutlets: '/news/outlets',
<<<<<<< HEAD
  Supplements: '/news/supplements',
  SupplementNew: '/news/supplements/new',
  Supplement: '/news/supplements/:name/:rkey',
  OutletDirectory: ['/outlets', '/newsrooms'],
  Frontpage: ['/frontpage/:name', '/frontpage', '/newsroom/:name', '/newsroom'],
||||||| parent of 2b90bc3445 (deploy (#366))
  /*
   * On news v2 a frontpage needs a name, so the bare paths open the directory.
   * Matching them to `Frontpage` would rewrite the URL to the literal
   * `/frontpage/undefined`. The legacy screen picks a default publisher instead.
   */
  OutletDirectory: NEWS_V2_ENABLED
    ? ['/outlets', '/newsrooms', '/frontpage', '/newsroom']
    : ['/outlets', '/newsrooms'],
  Frontpage: NEWS_V2_ENABLED
    ? ['/frontpage/:name', '/newsroom/:name']
    : ['/frontpage/:name', '/frontpage', '/newsroom/:name', '/newsroom'],
=======
  Supplements: '/news/supplements',
  SupplementNew: '/news/supplements/new',
  Supplement: '/news/supplements/:name/:rkey',
  /*
   * On news v2 a frontpage needs a name, so the bare paths open the directory.
   * Matching them to `Frontpage` would rewrite the URL to the literal
   * `/frontpage/undefined`. The legacy screen picks a default publisher instead.
   */
  OutletDirectory: NEWS_V2_ENABLED
    ? ['/outlets', '/newsrooms', '/frontpage', '/newsroom']
    : ['/outlets', '/newsrooms'],
  Frontpage: NEWS_V2_ENABLED
    ? ['/frontpage/:name', '/newsroom/:name']
    : ['/frontpage/:name', '/frontpage', '/newsroom/:name', '/newsroom'],
>>>>>>> 2b90bc3445 (deploy (#366))
  // moderation
  Moderation: '/moderation',
  ModerationInbox: '/moderation/inbox',
  ModerationInboxSettings: '/moderation/inbox/settings',
  ModerationInboxReportDetails:
    '/moderation/inbox/report/:moderationService/:id',
  ModerationInboxNoticeDetails: '/moderation/inbox/notice/details',
  ModerationModlists: '/moderation/modlists',
  ModerationMutedAccounts: '/moderation/muted-accounts',
  ModerationBlockedAccounts: '/moderation/blocked-accounts',
  ModerationInteractionSettings: '/moderation/interaction-settings',
  ModerationVerificationSettings: '/moderation/verification-settings',
  // profiles, threads, lists
  Profile: ['/profile/:name', '/profile/:name/rss'],
  ProfileFollowers: '/profile/:name/followers',
  ProfileFollows: '/profile/:name/follows',
  ProfileKnownFollowers: '/profile/:name/known-followers',
  ProfileSearch: '/profile/:name/search',
  ProfileList: '/profile/:name/lists/:rkey',
  PostThread: '/profile/:name/post/:rkey',
  PostLikedBy: '/profile/:name/post/:rkey/liked-by',
  PostRepostedBy: '/profile/:name/post/:rkey/reposted-by',
  PostQuotes: '/profile/:name/post/:rkey/quotes',
  PostQuoteChain: '/profile/:name/post/:rkey/quote-chain',
  PostImage: '/profile/:name/post/:rkey/image',
  PostEditHistory: '/profile/:name/post/:rkey/edit-history',
  CustomFeed: '/profile/:name/feed/:rkey',
  CustomFeedLikedBy: '/profile/:name/feed/:rkey/liked-by',
  ProfileLabelerLikedBy: '/profile/:name/labeler/liked-by',
  // debug
  Debug: '/sys/debug',
  DebugMod: '/sys/debug-mod',
  Log: '/sys/log',
  // invite friends
  InviteScanner: '/invite/scan',
  // settings
  LanguageSettings: '/settings/language',
  AppPasswords: '/settings/app-passwords',
  PreferencesFollowingFeed: '/settings/following-feed',
  PreferencesThreads: '/settings/threads',
  PreferencesExternalEmbeds: '/settings/external-embeds',
  AccessibilitySettings: '/settings/accessibility',
  AltTextAiSettings: '/settings/accessibility/ai-alt-text',
  RunesSettings: '/settings/runes',
  RunesMenusSettings: '/settings/runes/menus',
  RunesBadgesSettings: '/settings/runes/badges',
  RunesImpressionsSettings: '/settings/runes/impressions',
  RunesUsabilitySettings: '/settings/runes/usability',
  RunesUsabilityFeedSettings: '/settings/runes/usability/feeds',
  RunesUsabilityProfileSettings: '/settings/runes/usability/profiles',
  RunesDisplaySettings: '/settings/runes/display',
  RunesDisplayAlsoLikedSettings: '/settings/runes/display/also-liked',
  CustomEmojiSettings: '/settings/custom-emoji',
  RunesInfrastructureSettings: '/settings/runes/infrastructure',
  RunesExtraSettings: '/settings/runes/extra',
  RunesExtraFeatureGatesSettings: '/settings/runes/extra/feature-gates',
  RunesSettingsSyncSettings: '/settings/runes/settings-sync',
  AppearanceSettings: '/settings/appearance',
  AppearanceColorThemeSettings: '/settings/appearance/color-theme',
  ThemeGallery: '/settings/appearance/themes/:mode',
  ThemeEditor: '/settings/appearance/themes/edit/:rkey?',
  BetaFeaturesSettings: '/settings/beta-features',
  SavedFeeds: '/settings/saved-feeds',
  AccountSettings: '/settings/account',
  AutomationLabelSettings: '/settings/automation-label',
  PetLabelSettings: '/settings/pet-label',
  FictionkinBadgeSettings: '/settings/fictionkin-badge',
  PrivacyAndSecuritySettings: '/settings/privacy-and-security',
  ActivityPrivacySettings: '/settings/privacy-and-security/activity',
  ContentAndMediaSettings: '/settings/content-and-media',
  InterestsSettings: '/settings/interests',
  AboutSettings: '/settings/about',
  AppIconSettings: '/settings/app-icon',
  NotificationSettings: '/settings/notifications',
  ActivityNotificationSettings: '/settings/notifications/activity',
  FindContactsSettings: '/settings/find-contacts',
  // support
  Support: '/support',
  PrivacyPolicy: '/support/privacy',
  TermsOfService: '/support/tos',
  CommunityGuidelines: '/support/community-guidelines',
  CopyrightPolicy: '/support/copyright',
  // hashtags
  Hashtag: '/hashtag/:tag',
  Theme: '/profile/:name/theme/:rkey',
  Topic: '/topic/:topic',
  // DMs
  Messages: '/messages',
  MessagesSettings: '/messages/settings',
  MessagesInbox: '/messages/inbox',
  MessagesConversation: '/messages/:conversation',
  MessagesConversationSettings: '/messages/:conversation/settings',
  MessagesJoinRequests: '/messages/:conversation/requests',
  // Starter Packs
  Start: '/start/:name/:rkey',
  StarterPackEdit: '/starter-pack/edit/:rkey',
  StarterPack: '/starter-pack/:name/:rkey',
  StarterPackShort: '/starter-pack-short/:code',
  StarterPackWizard: '/starter-pack/create',
  VideoFeed: '/video-feed',
  Bookmarks: '/saved',
  TokimekiBookmarkLists: '/saved/lists',
  TokimekiBookmarkList: '/saved/list/:listId',
  SeenPosts: '/seen',
  FindContactsFlow: '/find-contacts',
  /*
   * EUROSKY: a tile running by itself, by its author's handle (or DID) and
   * its record key. Last, so that no route above, each of which starts with
   * a word of its own, is ever read as an author.
   */
  TileApp: '/:name/app/:rkey',
})
