import {type ComponentProps} from 'react'
import {useLingui} from '@lingui/react/macro'

import * as SettingsList from '#/screens/Settings/components/SettingsList'
import {Accessibility_Stroke2_Corner2_Rounded as AccessibilityIcon} from '#/components/icons/Accessibility'
import {Bell_Stroke2_Corner0_Rounded as NotificationIcon} from '#/components/icons/Bell'
import {Earth_Stroke2_Corner2_Rounded as EarthIcon} from '#/components/icons/Earth'
import {Eclipse_Stroke2_Corner0_Rounded as EclipseIcon} from '#/components/icons/Eclipse'
import {Lock_Stroke2_Corner2_Rounded as LockIcon} from '#/components/icons/Lock'
import {PaintRoller_Stroke2_Corner2_Rounded as PaintRollerIcon} from '#/components/icons/PaintRoller'
import {Person_Stroke2_Corner2_Rounded as PersonIcon} from '#/components/icons/Person'
import {Window_Stroke2_Corner2_Rounded as WindowIcon} from '#/components/icons/Window'

export type SettingsSearchEntry = {
  id: string
  label: string
  route: string
  context: string
  icon: ComponentProps<typeof SettingsList.ItemIcon>['icon']
  searchText: string
}

type EntryInput = {
  id: string
  label: string
  keywords?: string
}

function entriesFor(
  prefix: string,
  route: string,
  context: string,
  icon: SettingsSearchEntry['icon'],
  entries: EntryInput[],
): SettingsSearchEntry[] {
  return entries.map(entry => ({
    id: `${prefix}-${entry.id}`,
    label: entry.label,
    route,
    context,
    icon,
    searchText: `${entry.label} ${entry.keywords ?? ''}`.toLowerCase(),
  }))
}

/**
 * Settings entries nested below the main Settings rows. The main screen already
 * searches its own rows, so this index only holds what lives inside subpages.
 */
export function useNestedSettingsSearchEntries(): SettingsSearchEntry[] {
  const {t: l} = useLingui()

  const runes = l`Runes`
  const usability = l`Usability`
  const feeds = l`Feeds`
  const profiles = l`Profiles`
  const display = l`Display`
  const alsoLiked = l`Also liked`
  const oneko = l`Oneko cat`
  const extra = l`Extra`

  return [
    ...entriesFor('account', '/settings/account', l`Account`, PersonIcon, [
      {id: 'email', label: l`Update email`, keywords: 'email address'},
      {id: 'verify-email', label: l`Verify your email`},
      {id: 'password', label: l`Password`, keywords: 'change password'},
      {id: 'handle', label: l`Handle`, keywords: 'username domain'},
      {id: 'birthday', label: l`Birthday`},
      {id: 'automation-label', label: l`Automation label`},
      {id: 'pet-label', label: l`Pet label`},
      {id: 'fictionkin-badge', label: l`Fictionkin badge`},
      {id: 'export', label: l`Export my data`},
      {id: 'deactivate', label: l`Deactivate account`},
      {id: 'delete', label: l`Delete account`},
    ]),

    ...entriesFor(
      'privacy',
      '/settings/privacy-and-security',
      l`Privacy and security`,
      LockIcon,
      [
        {
          id: '2fa',
          label: l`Two-factor authentication (2FA)`,
          keywords: 'two factor email 2fa',
        },
        {id: 'app-passwords', label: l`App passwords`},
        {
          id: 'activity',
          label: l`Allow others to be notified of your posts`,
          keywords: 'activity privacy',
        },
      ],
    ),

    ...entriesFor(
      'notifications',
      '/settings/notifications',
      l`Notifications`,
      NotificationIcon,
      [
        {id: 'push', label: l`Enable push notifications`},
        {id: 'likes', label: l`Likes`, keywords: 'like notifications'},
        {
          id: 'new-followers',
          label: l`New followers`,
          keywords: 'follow notifications',
        },
        {id: 'replies', label: l`Replies`, keywords: 'reply notifications'},
        {id: 'mentions', label: l`Mentions`, keywords: 'mention notifications'},
        {id: 'quotes', label: l`Quotes`, keywords: 'quote notifications'},
        {id: 'reposts', label: l`Reposts`, keywords: 'repost notifications'},
        {
          id: 'activity-from-others',
          label: l`Activity from others`,
          keywords: 'notifications',
        },
        {
          id: 'likes-of-reposts',
          label: l`Likes of your reposts`,
          keywords: 'notifications',
        },
        {
          id: 'reposts-of-reposts',
          label: l`Reposts of your reposts`,
          keywords: 'notifications',
        },
        {
          id: 'new-messages',
          label: l`New messages`,
          keywords: 'chat message notifications',
        },
        {
          id: 'new-message-requests',
          label: l`New message requests`,
          keywords: 'chat message request notifications',
        },
        {
          id: 'everything-else',
          label: l`Everything else`,
          keywords: 'notifications',
        },
      ],
    ),

    ...entriesFor(
      'content',
      '/settings/content-and-media',
      l`Content and media`,
      WindowIcon,
      [
        {id: 'saved-feeds', label: l`Manage saved feeds`},
        {id: 'threads', label: l`Thread preferences`},
        {
          id: 'following-feed',
          label: l`Following feed preferences`,
          keywords: 'show replies reposts quote posts',
        },
        {id: 'external-media', label: l`External media`},
        {id: 'interests', label: l`Your interests`},
        {id: 'view-counts', label: l`See view counts on your posts`},
        {id: 'in-app-browser', label: l`Use in-app browser to open links`},
        {id: 'autoplay', label: l`Autoplay videos and GIFs`},
        {id: 'trending-topics', label: l`Enable trending topics`},
        {
          id: 'trending-videos',
          label: l`Enable trending videos in your Discover feed`,
        },
      ],
    ),

    ...entriesFor(
      'appearance',
      '/settings/appearance',
      l`Appearance`,
      PaintRollerIcon,
      [
        {id: 'color-theme', label: l`Color Theme`, keywords: 'theme colors'},
        {id: 'themes', label: l`Themes`, keywords: 'theme gallery'},
        {id: 'app-icon', label: l`App icon`, keywords: 'app icon'},
        {id: 'hide-display-names', label: l`Hide display names`},
        {
          id: 'outline-display-names',
          label: l`Outline custom display names`,
        },
        {
          id: 'ignore-name-colors',
          label: l`Ignore custom name colors and fonts`,
        },
        {id: 'ignore-profile-themes', label: l`Ignore profile themes`},
        {
          id: 'repost-carousel',
          label: l`Combine reposts into a horizontal carousel`,
        },
        {id: 'kawaii-logo', label: l`Enable kawaii logo`},
        {id: 'corners-avatars', label: l`Avatars`, keywords: 'corners shape'},
        {id: 'corners-buttons', label: l`Buttons`, keywords: 'corners shape'},
        {
          id: 'letter-spacing',
          label: l`Add letter spacing to the system font`,
        },
      ],
    ),

    ...entriesFor(
      'accessibility',
      '/settings/accessibility',
      l`Accessibility`,
      AccessibilityIcon,
      [
        {
          id: 'warn-alt-text',
          label: l`Warn before posting without alt text`,
        },
        {id: 'force-alt-text', label: l`Require alt text before posting`},
        {
          id: 'larger-alt-text-badges',
          label: l`Display larger alt text badges`,
        },
        {
          id: 'auto-alt-text',
          label: l`Automatic alt text generation`,
          keywords: 'ai alt text',
        },
        {id: 'haptics', label: l`Disable haptic feedback`},
      ],
    ),

    ...entriesFor(
      'language',
      '/settings/language',
      l`Languages`,
      EarthIcon,
      [
        {id: 'app-language', label: l`App language`},
        {id: 'posting-languages', label: l`Default posting languages`},
        {id: 'content-languages', label: l`Content languages`},
        {id: 'translation-language', label: l`Translation language`},
        {id: 'translation-provider', label: l`Post translation provider`},
      ],
    ),

    ...entriesFor('runes', '/settings/runes/usability', runes, EclipseIcon, [
      {id: 'usability', label: usability},
      {
        id: 'feeds-page',
        label: feeds,
        keywords: 'feed settings usability',
      },
      {
        id: 'profiles-page',
        label: profiles,
        keywords: 'profile settings usability',
      },
      {
        id: 'go-links',
        label: l`Redirect through go.bsky.app`,
        keywords: 'links',
      },
      {id: 'paste-to-link', label: l`Paste anywhere to open link`},
      {id: 'confirm-follow', label: l`Confirm before following`},
      {
        id: 'hide-scary-follow',
        label: l`Hide follow button on posts and scrolled profile header`,
      },
      {id: 'verify-email-reminder', label: l`Disable verify email reminder`},
    ]),

    ...entriesFor(
      'runes-feeds',
      '/settings/runes/usability/feeds',
      `${runes} › ${usability} › ${feeds}`,
      EclipseIcon,
      [
        {id: 'infinite-scroll', label: l`Disable infinite scroll`},
        {id: 'discover-fallback', label: l`Do not fall back to discover feed`},
        {
          id: 'feeds-tab',
          label: l`Hide "Feeds ✨" tab when only one feed is selected`,
        },
        {id: 'composer-prompt', label: l`Disable composer prompt`},
        {id: 'top-of-feed', label: l`Disable top-of-feed button`},
        {
          id: 'avatar-follow-button',
          label: l`Show plus icon on unfollowed feed avatars`,
        },
        {
          id: 'unreplyable-posts',
          label: l`Hide posts that cannot be replied to from feeds`,
        },
        {
          id: 'seen-posts',
          label: l`Hide posts you’ve already seen from feeds`,
        },
        {
          id: 'deck-layout',
          label: l`Show each feed in its own column`,
          keywords: 'columns deck',
        },
        {
          id: 'quotes-of-blocked',
          label: l`Hide posts quoting blocked accounts`,
        },
        {
          id: 'thread-post-numbers',
          label: l`Thread post numbers under avatars`,
        },
        {
          id: 'full-thread-line',
          label: l`Connect the “View full thread” line`,
        },
      ],
    ),

    ...entriesFor(
      'runes-profiles',
      '/settings/runes/usability/profiles',
      `${runes} › ${usability} › ${profiles}`,
      EclipseIcon,
      [
        {
          id: 'handles-in-links',
          label: l`Use handles in profile links instead of DIDs`,
        },
        {
          id: 'link-in-handle',
          label: l`On non-bsky.social handles, show a link to that URL`,
        },
        {
          id: 'working-handle-links',
          label: l`Only show URL on handles with working links`,
        },
        {id: 'germ-dm', label: l`Show Germ DM button on profiles`},
        {
          id: 'labeler-profile',
          label: l`Show standard profile UI on labeler accounts`,
        },
        {
          id: 'similar-accounts',
          label: l`Disable similar accounts recommendations`,
        },
      ],
    ),

    ...entriesFor(
      'runes-display',
      '/settings/runes/display',
      `${runes} › ${display}`,
      EclipseIcon,
      [
        {
          id: 'also-liked',
          label: alsoLiked,
          keywords: 'recommendations replies',
        },
        {id: 'compact-posts', label: l`Compact posts`},
        {id: 'compact-labels', label: l`Compact account labels`},
        {
          id: 'quiet-labels',
          label: l`Quiet repeated account labels`,
          keywords: 'labeler',
        },
        {id: 'post-tags', label: l`Show tags beneath posts`},
        {
          id: 'custom-emoji-reactions',
          label: l`Hide custom emoji reactions`,
        },
        {id: 'client-used', label: l`Show client used to post`},
        {id: 'reply-icons', label: l`Reply icon indicators`},
        {id: 'thread-post-numbers', label: l`Thread post numbers`},
        {id: 'celebration', label: l`67 celebration`},
        {
          id: 'notification-redesign',
          label: l`Redesigned notification rows`,
        },
        {
          id: 'notification-times',
          label: l`Notification times under avatars`,
        },
        {
          id: 'notification-large-avatars',
          label: l`Larger notification avatars`,
        },
        {
          id: 'notification-quiet-authors',
          label: l`Hide repeated post authors in notifications`,
        },
        {id: 'blur-hidden-attachments', label: l`Blur hidden attachments`},
        {id: 'thumbnail-format', label: l`Thumbnail format`},
        {id: 'full-size-format', label: l`Full-size format`},
        {id: 'download-format', label: l`Download format`},
        {
          id: 'small-images-png',
          label: l`Load especially small images as PNGs`,
        },
        {
          id: 'teal-song',
          label: l`Show teal.fm song status`,
          keywords: 'music now playing',
        },
      ],
    ),

    ...entriesFor(
      'runes-also-liked',
      '/settings/runes/display/also-liked',
      `${runes} › ${display} › ${alsoLiked}`,
      EclipseIcon,
      [
        {
          id: 'show',
          label: l`Show "Also liked" recommendations under post replies`,
        },
        {id: 'collapse', label: l`Collapse "Also liked" by default`},
      ],
    ),

    ...entriesFor(
      'runes-impressions',
      '/settings/runes/impressions',
      `${runes} › ${l`Impressions`}`,
      EclipseIcon,
      [
        {id: 'likes', label: l`Likes`, keywords: 'impressions counts metrics'},
        {id: 'reposts', label: l`Reposts`, keywords: 'impressions metrics'},
        {id: 'quotes', label: l`Quotes`, keywords: 'impressions metrics'},
        {id: 'saves', label: l`Saves`, keywords: 'impressions metrics'},
        {id: 'replies', label: l`Replies`, keywords: 'impressions metrics'},
        {
          id: 'followers',
          label: l`Followers`,
          keywords: 'impressions metrics',
        },
        {
          id: 'following',
          label: l`Following`,
          keywords: 'impressions metrics',
        },
        {id: 'posts', label: l`Posts`, keywords: 'impressions metrics'},
        {
          id: 'followed-by',
          label: l`Show “Followed by” on own profile`,
        },
        {id: 'follows-you', label: l`Enable extra "Follows you" label`},
        {id: 'browser-title', label: l`Visible in browser title`},
        {
          id: 'notification-dot',
          label: l`Notification dot display`,
          keywords: 'badge unread count',
        },
        {
          id: 'chats-badge',
          label: l`Chats tab badge`,
          keywords: 'badge unread count',
        },
        {
          id: 'notifications-badge',
          label: l`Notifications tab badge`,
          keywords: 'badge unread count',
        },
      ],
    ),

    ...entriesFor(
      'runes-badges',
      '/settings/runes/badges',
      `${runes} › ${l`Badges`}`,
      EclipseIcon,
      [
        {id: 'verification', label: l`Verification badges`},
        {
          id: 'custom-verifiers',
          label: l`Use own selection of trusted verifiers`,
        },
        {id: 'eurosky-verifiers', label: l`Trust default Eurosky verifiers`},
        {id: 'per-verifier', label: l`Show one badge per verifier`},
        {
          id: 'appview-verifiers',
          label: l`Trust verifiers from current AppView`,
        },
        {id: 'pds-badges', label: l`PDS badges`},
        {
          id: 'pds-badge-profiles',
          label: l`Show a PDS badge next to the display name on profiles`,
        },
        {
          id: 'hide-bsky-pds',
          label: l`Hide PDS badge for Bluesky-hosted accounts`,
        },
        {id: 'favicon-service', label: l`Favicon service`},
        {id: 'trusted-verifiers', label: l`Trusted verifiers`},
      ],
    ),

    ...entriesFor(
      'runes-menus',
      '/settings/runes/menus',
      `${runes} › ${l`Menus`}`,
      EclipseIcon,
      [
        {id: 'explorer', label: l`ATProto explorer`},
        {id: 'explorer-name', label: l`ATProto explorer name`},
        {id: 'explorer-link', label: l`ATProto explorer link`},
      ],
    ),

    ...entriesFor(
      'runes-oneko',
      '/settings/runes/oneko',
      `${runes} › ${oneko}`,
      EclipseIcon,
      [
        {
          id: 'oneko',
          label: oneko,
          keywords: 'cat cursor sprite pixel pet oneko.dhrv.pw',
        },
        {id: 'enabled', label: l`Show the cat`},
        {id: 'coat', label: l`Coat`},
        {id: 'sprite-url', label: l`Custom sprite URL`},
        {id: 'size', label: l`Size`},
        {id: 'speed', label: l`Speed`},
        {id: 'hue', label: l`Hue`},
        {id: 'opacity', label: l`Opacity`},
        {id: 'follow-cursor', label: l`Follow the cursor`},
        {id: 'naps', label: l`Naps and grooming`},
        {id: 'zoomies', label: l`Zoomies`},
        {id: 'laser', label: l`Laser-pointer cursor`},
        {id: 'grabbable', label: l`Pick up and toss the cat`},
        {id: 'treats', label: l`Double-click for treats`},
        {id: 'seasonal', label: l`Seasonal hats`},
        {id: 'nap-typing', label: l`Nap while you type`},
        {id: 'follow-focus', label: l`Follow keyboard focus`},
        {id: 'perch', label: l`Perch on hovered links and buttons`},
        {id: 'bubbles', label: l`Speech bubbles`},
        {id: 'chattiness', label: l`Chattiness`},
        {id: 'thoughts', label: l`Custom thoughts`},
        {id: 'meow', label: l`Meows and purrs`},
        {id: 'volume', label: l`Volume`},
        {id: 'pet-button', label: l`“Pet the cat” keyboard button`},
        {id: 'clock', label: l`Follow the clock`},
        {id: 'affection', label: l`Remember pets and treats`},
        {id: 'reset', label: l`Reset cat`},
      ],
    ),

    ...entriesFor(
      'runes-infrastructure',
      '/settings/runes/infrastructure',
      `${runes} › ${l`Infrastructure`}`,
      EclipseIcon,
      [
        {id: 'app-server', label: l`App server`},
        {id: 'image-cdn', label: l`Image CDN`},
        {id: 'plc-directory', label: l`PLC Directory`},
        {id: 'constellation', label: l`Constellation Instance`},
        {id: 'slingshot', label: l`Slingshot Instance`},
        {id: 'bluemoji', label: l`Bluemoji AppView`},
        {id: 'tokimeki', label: l`TOKIMEKI AppView`},
        {id: 'tag-search', label: l`Tag Search Server`},
      ],
    ),

    ...entriesFor(
      'runes-sync',
      '/settings/runes/settings-sync',
      `${runes} › ${l`Settings sync`}`,
      EclipseIcon,
      [
        {
          id: 'enabled',
          label: l`Sync settings between devices`,
          keywords: 'cloud sync',
        },
        {
          id: 'theme',
          label: l`Include theme in synced settings`,
          keywords: 'cloud sync',
        },
      ],
    ),

    ...entriesFor(
      'runes-extra',
      '/settings/runes/extra',
      `${runes} › ${extra}`,
      EclipseIcon,
      [
        {
          id: 'direct-fetch',
          label: l`Fetch records directly from PDS to fix broken quotes`,
        },
        {
          id: 'menus-bite-poke',
          label: l`Show bite, poke and explode in menus`,
        },
        {id: 'muffin-button', label: l`Muffin button`},
        {id: 'see-through-blocks', label: l`See through blocks`},
        {
          id: 'bridged-fediverse',
          label: l`Render formatted text from bridged fediverse posts`,
        },
        {
          id: 'letter-spacing',
          label: l`Add letter spacing to the system font`,
        },
        {id: 'auto-like', label: l`Auto-like what you repost`},
        {
          id: 'via-repost-notifications',
          label: l`Disable via repost notifications from primary account`,
        },
        {
          id: 'debug-context',
          label: l`Show debug context for posts in Discover feed`,
        },
        {
          id: 'via-field',
          label: l`Don't include the 'via' field in own posts`,
        },
        {id: 'tid-suffix', label: l`Custom TID suffix for posts`},
        {
          id: 'auto-translate',
          label: l`Automatically translate posts in other languages`,
        },
        {id: 'mymemory-email', label: l`MyMemory contact email`},
        {id: 'developer-mode', label: l`Developer mode`},
        {
          id: 'feature-gates',
          label: l`Feature gates`,
          keywords: 'growthbook overrides',
        },
      ],
    ),

    ...entriesFor(
      'runes-feature-gates',
      '/settings/runes/extra/feature-gates',
      `${runes} › ${extra} › ${l`Feature gates`}`,
      EclipseIcon,
      [
        {
          id: 'reset',
          label: l`Reset all feature gate overrides`,
        },
      ],
    ),

    ...entriesFor(
      'runes-custom-emoji',
      '/settings/custom-emoji',
      `${runes} › ${l`Custom emoji`}`,
      EclipseIcon,
      [
        {id: 'custom-emoji', label: l`Custom emoji`, keywords: 'bluemoji emoji'},
        {id: 'upload-several', label: l`Upload several at once`},
      ],
    ),
  ]
}
