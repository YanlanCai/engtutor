import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { AiError, chat } from './client'
import type { AiTask, ChatRequest, ChatResult } from './client'
import { providerById } from './providers'
import type { AiConnection } from './providers'

/**
 * AI 帳號彙整：
 * - 帳號清單與用量都存在「這台裝置」的 localStorage，依登入者分開保存；API 金鑰不會上傳到雲端。
 * - 「自動輪替」模式：依清單順序挑第一個可用的免費帳號；遇到額度用完、限流、服務錯誤就冷卻該帳號並自動換下一個。
 */

export const AUTO = 'auto'

export interface Usage {
  date: string
  requests: number
  inputTokens: number
  outputTokens: number
  errors: number
  cooldownUntil: string | null
  lastError: string
  lastUsedAt: string | null
}

export interface Attempt {
  conn: AiConnection
  error: string
}

export interface RunResult extends ChatResult {
  conn: AiConnection
  /** 自動輪替時，先前嘗試失敗的帳號。 */
  skipped: Attempt[]
}

interface Stored {
  connections: AiConnection[]
  activeId: string | null
  /** 各功能的優先帳號：'' = 建議（依服務特性），'list' = 依清單順序，其他 = 帳號 id。 */
  taskFirst?: Partial<Record<AiTask, string>>
}

export const TASKS: { id: AiTask; label: string; hint: string }[] = [
  { id: 'word', label: '單字講解', hint: '講求速度' },
  { id: 'read', label: '段落精讀', hint: '講求準確' },
]

/** 「建議」模式下，各功能偏好的服務順序：查單字重速度，段落精讀重品質。 */
const TASK_PREFS: Record<AiTask, string[]> = {
  word: ['groq', 'cerebras', 'gemini', 'openrouter', 'mistral', 'github'],
  read: ['gemini', 'anthropic', 'openai', 'mistral', 'openrouter', 'github', 'groq', 'cerebras'],
}

export const TASK_SUGGESTED = ''
export const TASK_LIST = 'list'

/** 依功能排出輪替順序：優先帳號排第一，其餘維持清單順序。 */
export function orderForTask(pool: AiConnection[], task: AiTask | undefined, setting: string | undefined): AiConnection[] {
  if (!task || setting === TASK_LIST) return pool
  let first: AiConnection | undefined
  if (setting) first = pool.find((c) => c.id === setting)
  else
    for (const pid of TASK_PREFS[task]) {
      first = pool.find((c) => c.providerId === pid)
      if (first) break
    }
  return first ? [first, ...pool.filter((c) => c !== first)] : pool
}

interface AiState {
  connections: AiConnection[]
  /** 'auto' 或某個帳號 id。 */
  activeId: string
  isAuto: boolean
  /** 目前選定的單一帳號（自動輪替時為 null）。 */
  activeConn: AiConnection | null
  /** 目前選定的是訂閱帳號（手動模式）時回傳該帳號。 */
  manualActive: AiConnection | null
  /** 有沒有任何可用的 AI（API 帳號或訂閱帳號）。 */
  hasAny: boolean
  usage: Record<string, Usage>
  taskFirst: Partial<Record<AiTask, string>>
  setTaskFirst(task: AiTask, value: string): void
  /** 某功能在自動輪替下的實際順序（只含 API 帳號）。 */
  orderFor(task: AiTask): AiConnection[]
  save(c: AiConnection): void
  remove(id: string): void
  setActive(id: string): void
  move(id: string, delta: number): void
  clearCooldown(id: string): void
  availability(c: AiConnection): { ok: boolean; reason: string }
  /** 所有 AI 功能的統一入口。 */
  run(req: ChatRequest): Promise<RunResult>
  /** 直接測試某個帳號（也計入用量）。 */
  test(c: AiConnection): Promise<RunResult>
}

const AiContext = createContext<AiState | null>(null)

const today = () => new Date().toLocaleDateString('sv-SE') // YYYY-MM-DD（本地時間）

const emptyUsage = (): Usage => ({
  date: today(),
  requests: 0,
  inputTokens: 0,
  outputTokens: 0,
  errors: 0,
  cooldownUntil: null,
  lastError: '',
  lastUsedAt: null,
})

function fmtUntil(iso: string) {
  const d = new Date(iso)
  const hm = d.toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  return d.toDateString() === new Date().toDateString() ? hm : `明天 ${hm}`
}

export const isApi = (c: AiConnection) => providerById(c.providerId).kind !== 'manual'
export const inRotation = (c: AiConnection) => isApi(c) && c.inRotation !== false

/** 依錯誤類型決定冷卻多久（毫秒）；null 表示不冷卻（換下一個帳號即可）。 */
function cooldownMs(err: AiError): number | null {
  const msg = err.message
  const retry = err.retryAfterSec ? err.retryAfterSec * 1000 : 0
  switch (err.kind) {
    case 'rate':
      return Math.max(retry, 60_000)
    case 'quota': {
      if (/per.?minute|PerMinute|RPM|TPM/i.test(msg)) return Math.max(retry, 60_000)
      if (/per.?day|PerDay|daily|RPD/i.test(msg)) {
        const midnight = new Date()
        midnight.setHours(24, 0, 0, 0)
        return midnight.getTime() - Date.now()
      }
      return Math.max(retry, 15 * 60_000)
    }
    case 'server':
      return Math.max(retry, 2 * 60_000)
    case 'network':
      return 5 * 60_000
    case 'auth':
    case 'config':
      return 30 * 60_000
    case 'content':
      return null
  }
}

export function AiProvider({ scope, children }: { scope: string; children: ReactNode }) {
  const key = `engtutor:ai:${scope}`
  const usageKey = `engtutor:ai-usage:${scope}`

  const loadStored = useCallback((): Stored => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? '') as Stored
    } catch {
      return { connections: [], activeId: AUTO }
    }
  }, [key])
  const loadUsage = useCallback((): Record<string, Usage> => {
    try {
      return JSON.parse(localStorage.getItem(usageKey) ?? '{}')
    } catch {
      return {}
    }
  }, [usageKey])

  const [state, setState] = useState<Stored>(loadStored)
  const [usage, setUsage] = useState<Record<string, Usage>>(loadUsage)
  const usageRef = useRef(usage)

  useEffect(() => {
    setState(loadStored())
    const u = loadUsage()
    usageRef.current = u
    setUsage(u)
  }, [loadStored, loadUsage])

  // 在其他分頁（例如新分頁開的帳號管理）改了帳號或用量時，這裡同步更新，不必離開目前畫面
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === key) setState(loadStored())
      if (e.key === usageKey) {
        const u = loadUsage()
        usageRef.current = u
        setUsage(u)
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [key, usageKey, loadStored, loadUsage])

  const persist = (next: Stored) => {
    localStorage.setItem(key, JSON.stringify(next))
    setState(next)
  }

  /** 讀出某帳號今天的用量（跨日自動歸零，但保留尚未結束的冷卻）。 */
  const usageOf = (id: string): Usage => {
    const u = usageRef.current[id]
    if (!u) return emptyUsage()
    if (u.date !== today()) return { ...emptyUsage(), cooldownUntil: u.cooldownUntil }
    return u
  }

  const updateUsage = (id: string, fn: (u: Usage) => Usage) => {
    const next = { ...usageRef.current, [id]: fn(usageOf(id)) }
    usageRef.current = next
    localStorage.setItem(usageKey, JSON.stringify(next))
    setUsage(next)
  }

  const availability = (c: AiConnection) => {
    const u = usageOf(c.id)
    if (u.cooldownUntil && new Date(u.cooldownUntil).getTime() > Date.now())
      return { ok: false, reason: `冷卻至 ${fmtUntil(u.cooldownUntil)}` }
    if (c.dailyLimit && u.requests >= c.dailyLimit) return { ok: false, reason: '已達今日上限' }
    return { ok: true, reason: '可用' }
  }

  async function attempt(c: AiConnection, req: ChatRequest): Promise<ChatResult> {
    try {
      const r = await chat(c, req)
      updateUsage(c.id, (u) => ({
        ...u,
        requests: u.requests + 1,
        inputTokens: u.inputTokens + r.inputTokens,
        outputTokens: u.outputTokens + r.outputTokens,
        cooldownUntil: null,
        lastError: '',
        lastUsedAt: new Date().toISOString(),
      }))
      return r
    } catch (e) {
      const err = e instanceof AiError ? e : new AiError(String(e), 'network')
      const ms = cooldownMs(err)
      updateUsage(c.id, (u) => ({
        ...u,
        // 額度類錯誤也算一次請求（多數服務會計入）
        requests: u.requests + (err.kind === 'rate' || err.kind === 'quota' ? 0 : 1),
        errors: u.errors + 1,
        cooldownUntil: ms ? new Date(Date.now() + ms).toISOString() : u.cooldownUntil,
        lastError: err.message.slice(0, 200),
        lastUsedAt: new Date().toISOString(),
      }))
      throw err
    }
  }

  const activeId = state.activeId ?? AUTO
  const activeConn = activeId === AUTO ? null : (state.connections.find((c) => c.id === activeId) ?? null)
  const isAuto = activeId === AUTO || !activeConn

  const value: AiState = {
    connections: state.connections,
    activeId: isAuto ? AUTO : activeId,
    isAuto,
    activeConn,
    manualActive: activeConn && !isApi(activeConn) ? activeConn : null,
    hasAny: state.connections.length > 0,
    usage,
    taskFirst: state.taskFirst ?? {},
    setTaskFirst(task, v) {
      persist({ ...state, taskFirst: { ...state.taskFirst, [task]: v } })
    },
    orderFor(task) {
      return orderForTask(state.connections.filter(inRotation), task, state.taskFirst?.[task])
    },
    save(c) {
      const list = state.connections.some((x) => x.id === c.id)
        ? state.connections.map((x) => (x.id === c.id ? c : x))
        : [...state.connections, c]
      persist({ ...state, connections: list })
    },
    remove(id) {
      const taskFirst = Object.fromEntries(
        Object.entries(state.taskFirst ?? {}).map(([t, v]) => [t, v === id ? TASK_SUGGESTED : v]),
      )
      persist({
        connections: state.connections.filter((c) => c.id !== id),
        activeId: state.activeId === id ? AUTO : state.activeId,
        taskFirst,
      })
    },
    setActive(id) {
      persist({ ...state, activeId: id })
    },
    move(id, delta) {
      const list = [...state.connections]
      const i = list.findIndex((c) => c.id === id)
      const j = i + delta
      if (i < 0 || j < 0 || j >= list.length) return
      ;[list[i], list[j]] = [list[j], list[i]]
      persist({ ...state, connections: list })
    },
    clearCooldown(id) {
      updateUsage(id, (u) => ({ ...u, cooldownUntil: null, lastError: '' }))
    },
    availability,
    async run(req) {
      if (!isAuto) {
        const r = await attempt(activeConn!, req)
        return { ...r, conn: activeConn!, skipped: [] }
      }
      const pool = orderForTask(state.connections.filter(inRotation), req.task, state.taskFirst?.[req.task ?? 'word'])
      if (!pool.length) throw new AiError('自動輪替中沒有可用的 API 帳號。請到「AI 帳號」新增免費 API 帳號。', 'config')
      const skipped: Attempt[] = []
      for (const c of pool) {
        const a = availability(c)
        if (!a.ok) {
          skipped.push({ conn: c, error: a.reason })
          continue
        }
        try {
          const r = await attempt(c, req)
          return { ...r, conn: c, skipped }
        } catch (e) {
          skipped.push({ conn: c, error: e instanceof Error ? e.message : String(e) })
        }
      }
      throw new AiError(
        '所有帳號目前都無法使用：\n' + skipped.map((s) => `・${s.conn.name}：${s.error}`).join('\n'),
        'quota',
      )
    },
    async test(c) {
      const r = await attempt(c, { system: 'You are a connectivity check. Reply with exactly: OK', user: 'ping', light: true })
      return { ...r, conn: c, skipped: [] }
    },
  }

  return <AiContext.Provider value={value}>{children}</AiContext.Provider>
}

export function useAi() {
  const v = useContext(AiContext)
  if (!v) throw new Error('useAi must be used inside AiProvider')
  return v
}
