import {useEffect, useRef} from 'react'

import {useOneko} from '#/state/preferences/oneko'
import {type OnekoEngineOptions, resolveOnekoOptions} from './config'

/**
 * The hosted oneko build (https://oneko.dhrv.pw/oneko.js). Loaded at runtime
 * only when the cat is enabled, so the engine (~33 KB gz) and its lazily
 * fetched coats never enter the app bundle - Metro has no code splitting to
 */
const ONEKO_URL = 'https://oneko.dhrv.pw/oneko.js'

interface OnekoInstance {
  update: (options: OnekoEngineOptions) => void
  destroy: () => void
}

interface OnekoModule {
  createOneko: (options: OnekoEngineOptions) => OnekoInstance
}

let modulePromise: Promise<OnekoModule>

/**
 * Metro statically resolves `import()` arguments - even through a const -
 * and cannot resolve a remote URL, so the import goes through a Function
 * constructor whose body the bundler leaves alone. Browsers execute it as a
 * native dynamic import.
 */
// oxlint-disable-next-line typescript/no-implied-eval -- Metro cannot resolve remote dynamic imports; see above.
const nativeImport = new Function('u', 'return import(u)') as (
  url: string,
) => Promise<OnekoModule>

function loadOnekoModule(): Promise<OnekoModule> {
  modulePromise ??= nativeImport(ONEKO_URL)
  return modulePromise
}

/**
 * Mounts the oneko cat on `document.body` (it takes no layout space) and
 * keeps it in sync with the visitor's preferences. Any failure to load the
 * hosted build degrades to no cat - it must never break the app.
 *
 * `pettable` is a mount-time option upstream, so toggling it recreates the
 * cat; every other option updates live via `instance.update`.
 */
export function OnekoCat() {
  const prefs = useOneko()
  const options = resolveOnekoOptions(prefs)
  const optionsRef = useRef(options)
  const instanceRef = useRef<OnekoInstance | null>(null)

  // Keep the latest options reachable from the async loader below.
  useEffect(() => {
    optionsRef.current = options
  })

  // Live-sync preference changes into the running cat.
  const optionsKey = JSON.stringify(options)
  useEffect(() => {
    instanceRef.current?.update(JSON.parse(optionsKey) as OnekoEngineOptions)
  }, [optionsKey])

  // Lifecycle: create on enable, destroy on disable/unmount.
  const {enabled, pettable} = prefs
  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    loadOnekoModule()
      .then(mod => {
        if (cancelled || instanceRef.current) return
        instanceRef.current = mod.createOneko(optionsRef.current)
      })
      .catch(() => {
        // Hosted build unreachable: no cat, no error surface.
      })
    return () => {
      cancelled = true
      instanceRef.current?.destroy()
      instanceRef.current = null
    }
  }, [enabled, pettable])

  return null
}
