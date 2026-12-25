import {getWideImageSplit, WIDE_IMAGE_MIN_ASPECT_RATIO} from './wide-image'

describe('getWideImageSplit', () => {
  it('does not split an ordinary landscape image', () => {
    expect(getWideImageSplit({width: 1600, height: 900})).toBeNull()
  })

  it('does not split a non-positive image', () => {
    expect(getWideImageSplit({width: 0, height: 100})).toBeNull()
    expect(getWideImageSplit({width: 3000, height: 0})).toBeNull()
  })

  it('splits a 3:1 image into two equal-height columns', () => {
    expect(getWideImageSplit({width: 3000, height: 1000})).toEqual({
      count: 2,
      rects: [
        {originX: 0, originY: 0, width: 1500, height: 1000},
        {originX: 1500, originY: 0, width: 1500, height: 1000},
      ],
    })
  })

  it('splits a 4:1 image into three columns no wider than 3:2', () => {
    const split = getWideImageSplit({width: 4000, height: 1000})

    expect(split?.count).toBe(3)
    expect(
      split?.rects.map(rect => rect.width).reduce((a, b) => a + b, 0),
    ).toBe(4000)
    expect(split?.rects.every(rect => rect.width / rect.height <= 1.5)).toBe(
      true,
    )
  })

  it('caps the geometry at ten pieces for a 15:1 image', () => {
    const split = getWideImageSplit({width: 15000, height: 1000})

    expect(split?.count).toBe(10)
    expect(split?.rects).toHaveLength(10)
  })

  it('starts splitting exactly at the wide-image threshold', () => {
    expect(WIDE_IMAGE_MIN_ASPECT_RATIO).toBe(2)
    const split = getWideImageSplit({width: 2000, height: 1000})
    expect(split?.count).toBe(2)
  })
})
