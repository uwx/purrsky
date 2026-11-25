import {
  createContext,
  type PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react'

import * as persisted from '#/state/persisted'

type StateContext = persisted.Schema['showTealNowPlaying']
type SetContext = (v: persisted.Schema['showTealNowPlaying']) => void

const stateContext = createContext<StateContext>(
  persisted.defaults.showTealNowPlaying,
)
const setContext = createContext<SetContext>(
  (_: persisted.Schema['showTealNowPlaying']) => {},
)

export function Provider({children}: PropsWithChildren<{}>) {
  const [state, setState] = useState(persisted.get('showTealNowPlaying'))

  const setStateWrapped = useCallback(
    (showTealNowPlaying: persisted.Schema['showTealNowPlaying']) => {
      setState(showTealNowPlaying)
      void persisted.write('showTealNowPlaying', showTealNowPlaying)
    },
    [setState],
  )

  useEffect(() => {
    return persisted.onUpdate('showTealNowPlaying', next => {
      setState(next)
    })
  }, [setStateWrapped])

  return (
    <stateContext.Provider value={state}>
      <setContext.Provider value={setStateWrapped}>
        {children}
      </setContext.Provider>
    </stateContext.Provider>
  )
}

export function useShowTealNowPlaying() {
  return useContext(stateContext)
}

export function useSetShowTealNowPlaying() {
  return useContext(setContext)
}
