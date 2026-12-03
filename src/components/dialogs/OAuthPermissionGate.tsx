import {useEffect, useState} from 'react'
import {type StyleProp, View, type ViewStyle} from 'react-native'
import {Trans, useLingui} from '@lingui/react/macro'

import {cleanError} from '#/lib/strings/errors'
import {useSession, useSessionApi} from '#/state/session'
import {restoreOAuthSession} from '#/state/session/oauth-client-adapter'
import {
  hasOAuthPermission,
  hasOAuthSpaceScope,
  type OAuthPermission,
  OPTIONAL_OAUTH_SCOPES,
} from '#/state/session/oauth-config'
import {getOAuthScope} from '#/state/session/oauth-scopes'
import {atoms as a, web} from '#/alf'
import {Admonition} from '#/components/Admonition'
import {Button, ButtonText} from '#/components/Button'
import * as Dialog from '#/components/Dialog'
import {Loader} from '#/components/Loader'
import {Text} from '#/components/Typography'
import {APP_NAME} from '#/env'

/**
 * Whether a grant covers an optional permission. Space permissions are parsed
 * on their own: they name a space type in the resource position, not an
 * `identity:`/`account:` attribute.
 */
function isPermissionGranted(
  scope: string,
  permission: OAuthPermission,
  did: string | undefined,
) {
  return permission === 'drive'
    ? !!did && hasOAuthSpaceScope(scope, did)
    : hasOAuthPermission(scope, permission)
}

/**
 * Render inside an opened action dialog, or in page content with `style`.
 *
 * The prompt has no padding of its own: a dialog body supplies it
 * (`Dialog.ScrollableInner`, or this component's own `standalone` surface). A
 * caller rendering the gate directly in a page passes the page gutter as
 * `style`.
 */
export function OAuthPermissionGate({
  permission,
  children,
  standalone = false,
  style,
}: {
  permission: OAuthPermission
  children: React.ReactNode
  /** Own the dialog surface when the authorized child supplies its own inner. */
  standalone?: boolean
  /** Applied to the inline prompt, for a host that supplies no padding. */
  style?: StyleProp<ViewStyle>
}) {
  const {currentAccount} = useSession()
  const {reauthenticateAccount, resumeSession} = useSessionApi()
  const {t: l} = useLingui()
  const [grant, setGrant] = useState<{did: string; scope: string}>()
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const did = currentAccount?.did
  const isOauth = currentAccount?.isOauthSession
  const granted = grant?.did === did ? grant?.scope : undefined

  useEffect(() => {
    let active = true
    setGrant(undefined)
    setError('')
    if (did && isOauth) {
      void restoreOAuthSession(did)
        .then(session => session.getTokenInfo(false))
        .then(info => {
          if (active) setGrant({did, scope: info.scope})
        })
        .catch(err => {
          if (active) setError(cleanError(err))
        })
    }
    return () => {
      active = false
    }
  }, [did, isOauth])

  if (
    !isOauth ||
    (granted !== undefined && isPermissionGranted(granted, permission, did))
  ) {
    return children
  }

  const authorize = async () => {
    if (!currentAccount || !did || pending) return
    setPending(true)
    setError('')
    try {
      // Older granular grants can still request the production transition grant.
      const permissions = (
        Object.keys(OPTIONAL_OAUTH_SCOPES) as OAuthPermission[]
      ).filter(
        key =>
          key === permission ||
          (granted !== undefined && isPermissionGranted(granted, key, did)),
      )
      const scope = getOAuthScope(permissions)
      const account = await reauthenticateAccount(currentAccount, {
        scope,
        directOAuth: true,
      })
      if (!account.isOauthSession) {
        await resumeSession(account)
        return
      }
      const session = await restoreOAuthSession(account.did)
      const info = await session.getTokenInfo(false)
      if (!isPermissionGranted(info.scope, permission, did)) {
        throw new Error(l`The requested permission was not granted.`)
      }
      await resumeSession(account)
      setGrant({did, scope: info.scope})
    } catch (err) {
      setError(cleanError(err))
    } finally {
      setPending(false)
    }
  }

  const prompt = (
    <View style={[a.gap_md, style]}>
      <Text style={[a.text_xl, a.font_semi_bold]}>
        <Trans>Additional permission required</Trans>
      </Text>
      <Text>
        {permission === 'handle'
          ? l`Allow ${APP_NAME} to change your handle to continue.`
          : permission === 'drive'
            ? l`Allow ${APP_NAME} to store private files in your private Drive space.`
            : l`Allow ${APP_NAME} to view and verify your email address to continue.`}
      </Text>
      {error ? <Admonition type="error">{error}</Admonition> : null}
      {!granted && !error ? (
        <Loader size="lg" />
      ) : (
        <Button
          label={l`Continue to authorization`}
          onPress={authorize}
          disabled={pending}
          size="large"
          color="primary">
          <ButtonText>
            <Trans>Continue to authorization</Trans>
          </ButtonText>
        </Button>
      )}
    </View>
  )
  if (!standalone) return prompt
  return (
    <>
      <Dialog.Handle />
      <Dialog.ScrollableInner
        label={l`Additional permission required`}
        style={web({maxWidth: 400})}>
        {prompt}
        <Dialog.Close />
      </Dialog.ScrollableInner>
    </>
  )
}
