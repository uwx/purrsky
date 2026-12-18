/**
 * The client of the on-device web worker: one worker (and so one copy of the
 * models) shared by alt text generation and OCR, one request at a time from
 * each caller's point of view.
 */

import {
  type LocalAltTextProgress,
  type WorkerRequestPayload,
  type WorkerResponse,
} from './protocol'

/**
 * Built by `scripts/build-local-alt-text.mjs`; see `scripts/README.md`.
 *
 * The query parameter versions the worker protocol. A service worker that is
 * still waiting to activate, and the browser HTTP cache, can otherwise answer a
 * new app bundle with an older worker.js whose message handler does not know
 * about newer request types (for example `ocr`). Bump it when the worker
 * protocol or its bundled code changes.
 */
const WORKER_URL = '/static/local-alt-text/worker.js?v=2'

type Pending = {
  resolve: (text: string) => void
  reject: (error: Error) => void
  onProgress?: (progress: LocalAltTextProgress) => void
}

let worker: Worker | null = null
let nextId = 1
const pending = new Map<number, Pending>()

function failAll(error: Error) {
  for (const [id, entry] of pending) {
    pending.delete(id)
    entry.reject(error)
  }
}

function getWorker() {
  if (worker) return worker

  const next = new Worker(WORKER_URL, {type: 'module'})

  next.onmessage = (event: MessageEvent<WorkerResponse>) => {
    const message = event.data
    const entry = pending.get(message.id)
    if (!entry) return

    switch (message.type) {
      case 'progress':
        entry.onProgress?.({stage: message.stage, progress: message.progress})
        return
      case 'result':
        pending.delete(message.id)
        entry.resolve(message.text)
        return
      case 'error':
        pending.delete(message.id)
        entry.reject(new Error(message.message))
        return
    }
  }

  // Fatal worker failure (uncaught exception, script load failure). The models
  // and their cache live in the worker, so it has to be replaced wholesale.
  next.onerror = event => {
    failAll(new Error(event.message || 'The on-device model failed to load'))
    next.terminate()
    if (worker === next) worker = null
  }

  worker = next
  return next
}

/**
 * Posts one request and resolves with the text the worker replies. `transfer`
 * hands buffers over instead of copying them.
 */
export function requestWorker(
  request: WorkerRequestPayload,
  options: {
    transfer?: Transferable[]
    onProgress?: (progress: LocalAltTextProgress) => void
  } = {},
): Promise<string> {
  const id = nextId++
  /*
   * `Promise.withResolvers` is not available to this app's browser targets
   * (Chrome 97, Safari 15.4), so the executor form is used and the resolvers
   * are captured for the worker reply handlers.
   */
  let resolve: (text: string) => void = () => {}
  let reject: (error: Error) => void = () => {}
  const promise = new Promise<string>((res, rej) => {
    resolve = res
    reject = rej
  })
  pending.set(id, {resolve, reject, onProgress: options.onProgress})
  getWorker().postMessage({...request, id}, {transfer: options.transfer})
  return promise
}
