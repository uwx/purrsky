import {createContext, useContext, useEffect, useState} from 'react'

import * as persisted from '#/state/persisted'

const stateContext = createContext(false)
const setContext = createContext<(value: boolean) => void>(() => {})

export function Provider({children}: {children: React.ReactNode}) {
  const [state, setState] = useState(persisted.get('showMdniBadge') ?? false)

  function setStateWrapped(value: boolean) {
    setState(value)
    void persisted.write('showMdniBadge', value)
  }

  useEffect(() => {
    return persisted.onUpdate('showMdniBadge', value => {
      setState(value ?? false)
    })
  }, [])

  return (
    <stateContext.Provider value={state}>
      <setContext.Provider value={setStateWrapped}>
        {children}
      </setContext.Provider>
    </stateContext.Provider>
  )
}

/**
 * Whether accounts whose name or bio asks minors not to interact are marked
 * with a badge. Best-effort: the classifier has false positives and negatives,
 * and each basic profile view costs a full profile fetch.
 */
export function useShowMdniBadge() {
  return useContext(stateContext)
}

export function useSetShowMdniBadge() {
  return useContext(setContext)
}
