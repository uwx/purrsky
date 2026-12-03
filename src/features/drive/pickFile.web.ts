import {type PickedFile} from './types'

/**
 * Opens the browser's file picker. A blob URL is returned rather than the
 * `File` object, so the caller can pass the pick across an async boundary
 * without holding a DOM reference alive.
 */
export function pickFile(): Promise<PickedFile | undefined> {
  /*
   * `Promise.withResolvers` is not available to this app's browser targets
   * (Chrome 97, Safari 15.4), so the executor form is used and the resolver is
   * captured for the event handlers below.
   */
  let settle: (value: PickedFile | undefined) => void = () => {}
  const promise = new Promise<PickedFile | undefined>(resolve => {
    settle = resolve
  })
  const input = document.createElement('input')
  input.type = 'file'
  input.style.display = 'none'
  document.body.appendChild(input)
  let settled = false
  const finish = (value: PickedFile | undefined) => {
    if (settled) return
    settled = true
    input.remove()
    settle(value)
  }
  input.addEventListener('change', () => {
    const file = input.files?.[0]
    if (!file) return finish(undefined)
    settle({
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
