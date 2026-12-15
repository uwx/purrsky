import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react'

import * as persisted from '#/state/persisted'

type OnekoPrefs = NonNullable<persisted.Schema['oneko']>

type SetContext = (next: Partial<OnekoPrefs>) => void

const stateContext = createContext<OnekoPrefs>(persisted.defaults.oneko!)
stateContext.displayName = 'OnekoStateContext'

const setContext = createContext<SetContext>((_: Partial<OnekoPrefs>) => {})
setContext.displayName = 'OnekoSetContext'

export function Provider({children}: React.PropsWithChildren<{}>) {
  const [state, setState] = useState<OnekoPrefs>(
    () => persisted.get('oneko') ?? persisted.defaults.oneko!,
  )

  const setStateWrapped = useCallback(
    (next: Partial<OnekoPrefs>) => {
      setState(prev => {
        const merged = {...prev, ...next}
        void persisted.write('oneko', merged)
        return merged
      })
    },
    [setState],
  )

  useEffect(() => {
    return persisted.onUpdate('oneko', next => {
      if (next) setState(next)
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

export function useOneko() {
  return useContext(stateContext)
}

export function useSetOneko() {
  return useContext(setContext)
}
