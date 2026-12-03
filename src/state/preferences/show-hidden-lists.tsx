import {createContext, useContext, useEffect, useState} from 'react'

import * as persisted from '#/state/persisted'

const stateContext = createContext(false)
const setContext = createContext<(value: boolean) => void>(() => {})

export function Provider({children}: {children: React.ReactNode}) {
  const [state, setState] = useState(persisted.get('showHiddenLists') ?? true)

  function setStateWrapped(value: boolean) {
    setState(value)
    void persisted.write('showHiddenLists', value)
  }

  useEffect(() => {
    return persisted.onUpdate('showHiddenLists', value => {
      setState(value ?? true)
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
 * Whether lists hidden by Bluesky Moderation or a subscribed labeler are shown
 * and can be revealed, instead of being filtered out and replaced by the
 * hidden-list screen.
 */
export function useShowHiddenLists() {
  return useContext(stateContext)
}

export function useSetShowHiddenLists() {
  return useContext(setContext)
}
