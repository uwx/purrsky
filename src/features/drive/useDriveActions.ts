import {useCallback} from 'react'
import * as Clipboard from 'expo-clipboard'
import {useLingui} from '@lingui/react/macro'
import {useNavigation} from '@react-navigation/native'

import {type NavigationProp} from '#/lib/routes/types'
import {usePdsClient, useSession} from '#/state/session'
import * as Toast from '#/components/Toast'
import {makeDriveLink} from './links'
import {pickFile} from './pickFile'
import {type DriveKind, useAddDriveItem} from './queries'
import {readFileBytes} from './transfer'
import {type DriveItem} from './types'
import {uploadFile, uploadPaste} from './upload'

/**
 * The Drive's write and share actions, shared by the list and the editor, so a
 * shared link is built in exactly one place.
 */
export function useDriveActions(kind: DriveKind) {
  const {t: l} = useLingui()
  const navigation = useNavigation<NavigationProp>()
  const pdsClient = usePdsClient()
  const {currentAccount} = useSession()
  const addItem = useAddDriveItem()

  const shareItem = useCallback(
    async (item: DriveItem, passphrase?: string) => {
      const link = makeDriveLink(
        {did: currentAccount?.did ?? '', handle: currentAccount?.handle},
        item.rkey,
        {passphrase},
      )
      await Clipboard.setStringAsync(link)
      Toast.show(
        passphrase
          ? l`Link copied, passphrase included.`
          : l`Link copied to your clipboard.`,
      )
    },
    [currentAccount?.did, currentAccount?.handle, l],
  )

  const newPasteAction = useCallback(() => {
    // The tab decides where the paste is stored, so it is carried into the
    // editor rather than asked for again there.
    navigation.push('DriveEditor', {private: kind === 'private'})
  }, [kind, navigation])

  const uploadFileAction = useCallback(async () => {
    if (!currentAccount) return
    const picked = await pickFile()
    if (!picked) return
    try {
      const bytes = await readFileBytes(picked.uri)
      const result = await uploadFile({
        client: pdsClient,
        file: {name: picked.name, mimeType: picked.mimeType},
        bytes,
        encrypted: false,
        private: kind === 'private',
      })
      addItem(result.item)
      await shareItem(result.item)
    } catch (error) {
      Toast.show(l`The file could not be uploaded.`, {type: 'error'})
      throw error
    }
  }, [addItem, currentAccount, kind, l, pdsClient, shareItem])

  const createPasteAction = useCallback(
    async ({
      text,
      name,
      encrypted,
    }: {
      text: string
      name: string
      encrypted: boolean
    }) => {
      if (!currentAccount) return undefined
      const result = await uploadPaste({
        client: pdsClient,
        text,
        name,
        encrypted,
        private: kind === 'private',
      })
      addItem(result.item)
      return result
    },
    [addItem, currentAccount, kind, pdsClient],
  )

  return {shareItem, newPasteAction, uploadFileAction, createPasteAction}
}
