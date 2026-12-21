import {tokens} from '#/alf'

export const LINEAR_AVI_WIDTH = 42
export const REPLY_LINE_WIDTH = 2
export const OUTER_SPACE = tokens.space.lg
export const READER_PART_PADDING = tokens.space.sm

export const TREE_AVI_WIDTH = 24
/** Match the space between the avatar and author in PostMeta. */
export const TREE_AVI_GAP = tokens.space.xs + tokens.space._2xs
/** Center the vertical line on the avatar at the edge of each indent. */
export const TREE_INDENT = OUTER_SPACE + TREE_AVI_WIDTH / 2
export const TREE_BRANCH_GAP = tokens.space.xs
export const TREE_BRANCH_WIDTH =
  OUTER_SPACE + REPLY_LINE_WIDTH / 2 - TREE_BRANCH_GAP

export const READER_LINE_INDENT = tokens.space.sm
export const READER_BRACKET_WIDTH = 1
// Fixed height for the seam's interaction row, so the bracket's bottom can be
// placed at its vertical center (level with the action icons).
export const READER_SEAM_HEIGHT = 28

/**
 * Links the reader thread's posts to the reader bar for keyboard shortcuts,
 * which act on the bar's controls.
 */
export const READER_BAR_ACTIONS = 'reader-bar'
