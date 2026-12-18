/*
 * The app notification preferences query, kept apart from `settings.ts`:
 * that module imports the session hooks, which reach the whole UI graph, and
 * notification helpers that only need this query must not pull it in.
 */
import {type Client} from '@atproto/lex'

import {app} from '#/lexicons'

export const RQKEY_APP = ['notification-settings', 'app']

export type AppNotificationSettingsPreferences = Omit<
  app.bsky.notification.defs.Preferences,
  'chat'
>

export function appNotificationSettings(client: Client) {
  return {
    queryKey: RQKEY_APP,
    queryFn: async (): Promise<AppNotificationSettingsPreferences> => {
      const data = await client.call(app.bsky.notification.getPreferences)
      return appPreferencesWithoutChat(data.preferences)
    },
  }
}

export function appPreferencesWithoutChat(
  preferences: app.bsky.notification.defs.Preferences,
): AppNotificationSettingsPreferences {
  const {chat: _ignoredChat, ...appPreferences} = preferences
  return appPreferences
}
