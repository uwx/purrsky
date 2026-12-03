import {type PickedFile} from './types'

/**
 * Opens the browser's file picker. A blob URL is returned rather than the
 * `File` object, so the caller can pass the pick across an async boundary
 * without holding a DOM reference alive.
 */
export function pickFile(): Promise<PickedFile | undefined> {
  const {promise, resolve} = Promise.withResolvers<PickedFile | undefined>()
  const input = document.createElement('input')
  input.type = 'file'
  input.style.display = 'none'
  document.body.appendChild(input)
  let settled = false
  const finish = (value: PickedFile | undefined) => {
    if (settled) return
    settled = true
    input.remove()
    resolve(value)
  }
  input.addEventListener('change', () => {
    const file = input.files?.[0]
    if (!file) return finish(undefined)
    finish({
      uri: URL.createObjectURL(file),
      name: file.name,
      mimeType: file.type || 'application/octet-stream',
      size: file.size,
    })
  })
  // A cancelled pick fires no change event; `cancel` is not universally
  // supported, so the input is also settled when focus returns to the page.
  input.addEventListener('cancel', () => finish(undefined))
  window.addEventListener(
    'focus',
    () => setTimeout(() => finish(undefined), 1000),
    {once: true},
  )
  input.click()
  return promise
}
