import {
  createContext,
  type PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react'

import * as persisted from '#/state/persisted'

type StateContext = persisted.Schema['muffin']
type SetContext = (v: persisted.Schema['muffin']) => void

const stateContext = createContext<StateContext>(
  persisted.defaults.muffin,
)
const setContext = createContext<SetContext>(
  (_: persisted.Schema['muffin']) => {},
)

export function Provider({children}: PropsWithChildren<{}>) {
  const [state, setState] = useState(persisted.get('muffin'))

  const setStateWrapped = useCallback(
    (muffin: persisted.Schema['muffin']) => {
      setState(muffin)
      void persisted.write('muffin', muffin)
    },
    [setState],
  )

  useEffect(() => {
    return persisted.onUpdate('muffin', nextMuffin => {
      setState(nextMuffin)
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

export function useMuffin() {
  return useContext(stateContext)
}

export function useSetMuffin() {
  return useContext(setContext)
}
