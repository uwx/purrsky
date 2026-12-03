import {createContext, useContext, useEffect, useState} from 'react'

import * as persisted from '#/state/persisted'

const stateContext = createContext(false)
const setContext = createContext<(value: boolean) => void>(() => {})

export function Provider({children}: {children: React.ReactNode}) {
  const [state, setState] = useState(
    persisted.get('showBlockedMessages') ?? true,
  )

  function setStateWrapped(value: boolean) {
    setState(value)
    void persisted.write('showBlockedMessages', value)
  }

  useEffect(() => {
    return persisted.onUpdate('showBlockedMessages', value => {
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
 * Whether group chat messages from accounts that block us are rendered instead
 * of the blocked placeholder.
 */
export function useShowBlockedMessages() {
  return useContext(stateContext)
}

export function useSetShowBlockedMessages() {
  return useContext(setContext)
}
