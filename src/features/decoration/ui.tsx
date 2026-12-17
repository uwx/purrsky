import {type ModerationDecision} from '@bsky/sdk/moderation'
import {type PropsWithChildren} from 'react'
import {
  type PostDraft,
  type PostAction,
} from '#/view/com/composer/state/composer'
import {type Decoration} from './model'

export type DraftProps = {
  post: PostDraft
  active: boolean
  handle?: string
  name?: string
  avatar?: string
  change: (value: Decoration) => void
}
export type ToolsProps = {
  post: PostDraft
  dispatch: (action: PostAction) => void
  wrap: (tag: 'sparkle' | 'wiggle') => void
}
export function Workbench({children}: PropsWithChildren) {
  return children
}
export function DraftCanvas({children}: PropsWithChildren<DraftProps>) {
  return children
}
export function DecorateButton() {
  return null
}
export function Tools(_props: ToolsProps) {
  return null
}
export function PostSkin({
  children,
}: PropsWithChildren<{
  record: unknown
  moderation: ModerationDecision | undefined
}>) {
  return children
}
export function useDecoration(): Decoration | undefined {
  return undefined
}
export function effectText(
  text: string,
  _offset: number,
  _ranges: Decoration['ranges'],
) {
  return text
}
