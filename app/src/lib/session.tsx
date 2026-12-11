import { createClient } from '@supabase/supabase-js'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { LocalStore } from './localStore'
import { SupabaseStore } from './supabaseStore'
import { DEFAULT_SETTINGS } from './types'
import type { Settings, Store } from './types'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_KEY as string | undefined

export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null
export const cloudEnabled = !!supabase

interface SessionValue {
  ready: boolean
  store: Store | null
  email: string | null
  /** 本機模式為 'local'，雲端模式為使用者 id；用來隔離每個人的裝置端資料。 */
  scope: string
  settings: Settings
  updateSettings(s: Settings): Promise<void>
  signOut(): Promise<void>
}

const SessionContext = createContext<SessionValue | null>(null)

export function SessionProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(!supabase)
  const [userId, setUserId] = useState<string | null>(null)
  const [email, setEmail] = useState<string | null>(null)
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS)

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => {
      setUserId(data.session?.user.id ?? null)
      setEmail(data.session?.user.email ?? null)
      setReady(true)
    })
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user.id ?? null)
      setEmail(session?.user.email ?? null)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const store = useMemo<Store | null>(() => {
    if (!supabase) return new LocalStore()
    return userId ? new SupabaseStore(supabase, userId) : null
  }, [userId])

  useEffect(() => {
    if (!store) return
    store.getSettings().then(setSettings).catch(() => setSettings(DEFAULT_SETTINGS))
  }, [store])

  const updateSettings = useCallback(
    async (s: Settings) => {
      if (!store) return
      await store.saveSettings(s)
      setSettings(s)
    },
    [store],
  )

  const signOut = useCallback(async () => {
    await supabase?.auth.signOut()
  }, [])

  return (
    <SessionContext.Provider value={{ ready, store, email, scope: supabase ? (userId ?? 'anon') : 'local', settings, updateSettings, signOut }}>
      {children}
    </SessionContext.Provider>
  )
}

export function useSession() {
  const v = useContext(SessionContext)
  if (!v) throw new Error('useSession must be used inside SessionProvider')
  return v
}

/** 已登入頁面使用：保證 store 存在。 */
export function useStore(): Store {
  const { store } = useSession()
  if (!store) throw new Error('尚未登入')
  return store
}
