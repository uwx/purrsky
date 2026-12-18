import {createSinglePathSVG} from '#/components/icons/TEMPLATE'

const thumb =
  'M16 4H6.8a2 2 0 0 0-1.9 1.4l-2 6A2 2 0 0 0 4.8 14H10l-.8 4.7a2.2 2.2 0 0 0 3.9 1.7l3.8-5.1A3 3 0 0 0 17.5 13V5.5A1.5 1.5 0 0 0 16 4Z'
const cuff = 'M20.5 4v10'
export const DislikeOutline = createSinglePathSVG({
  path: thumb + cuff,
  viewBox: '0 0 24 24',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
})
export const DislikeFilled = createSinglePathSVG({
  path: thumb + 'M19.5 4h2v10h-2Z',
  viewBox: '0 0 24 24',
})
