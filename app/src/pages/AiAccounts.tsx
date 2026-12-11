import { useState } from 'react'
import type { FormEvent } from 'react'
import { listModels } from '../lib/ai/client'
import { AUTO, TASK_LIST, TASK_SUGGESTED, TASKS, inRotation, isApi, useAi } from '../lib/ai/context'
import { PROVIDERS, providerById } from '../lib/ai/providers'
import type { AiConnection, ProviderDef } from '../lib/ai/providers'

const GROUPS: { label: string; filter: (id: string) => boolean }[] = [
  { label: '免費額度 API', filter: (id) => ['gemini', 'groq', 'openrouter', 'mistral', 'cerebras', 'github', 'ollama'].includes(id) },
  { label: '付費 API', filter: (id) => ['anthropic', 'openai', 'custom'].includes(id) },
  { label: '訂閱帳號（手動模式）', filter: (id) => id.endsWith('-web') },
]

function blank(providerId: string): AiConnection {
  const p = providerById(providerId)
  return {
    id: crypto.randomUUID(),
    name: p.name,
    providerId,
    apiKey: '',
    model: p.defaultModel ?? '',
    baseUrl: p.baseUrl ?? '',
    openUrl: p.openUrl ?? '',
  }
}

function Editor({ initial, onDone }: { initial: AiConnection; onDone(): void }) {
  const { save, connections, test: testConn } = useAi()
  const [c, setC] = useState<AiConnection>(initial)
  const [showKey, setShowKey] = useState(false)
  const [models, setModels] = useState<string[]>([])
  const [status, setStatus] = useState<{ kind: 'ok' | 'error' | 'info'; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const p = providerById(c.providerId)
  const isNew = !connections.some((x) => x.id === initial.id)

  const set = <K extends keyof AiConnection>(k: K, v: AiConnection[K]) => setC((x) => ({ ...x, [k]: v }))

  function changeProvider(id: string) {
    const b = blank(id)
    setC({ ...b, id: c.id })
    setModels([])
    setStatus(null)
  }

  async function loadModels() {
    setBusy(true)
    setStatus({ kind: 'info', text: '載入模型清單中…' })
    try {
      const list = await listModels(c)
      setModels(list)
      setStatus({ kind: 'ok', text: `找到 ${list.length} 個模型，可在模型欄位下拉選擇。` })
    } catch (e) {
      setStatus({ kind: 'error', text: e instanceof Error ? e.message : String(e) })
    } finally {
      setBusy(false)
    }
  }

  async function test() {
    setBusy(true)
    setStatus({ kind: 'info', text: '測試中…' })
    const t0 = performance.now()
    try {
      const r = await testConn(c)
      setStatus({ kind: 'ok', text: `連線成功（${Math.round(performance.now() - t0)} ms）：${r.text.trim().slice(0, 60)}` })
    } catch (e) {
      setStatus({ kind: 'error', text: e instanceof Error ? e.message : String(e) })
    } finally {
      setBusy(false)
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    save({ ...c, name: c.name.trim() || p.name, apiKey: c.apiKey.trim(), model: c.model.trim() })
    onDone()
  }

  return (
    <form className="card form" onSubmit={submit}>
      <h2>{isNew ? '新增 AI 帳號' : '編輯 AI 帳號'}</h2>
      <label>
        服務
        <select value={c.providerId} onChange={(e) => changeProvider(e.target.value)}>
          {GROUPS.map((g) => (
            <optgroup key={g.label} label={g.label}>
              {PROVIDERS.filter((x) => g.filter(x.id)).map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}（{x.pricing}）
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      {p.note && <p className="muted small">💡 {p.note}</p>}
      {p.steps && <KeyGuide p={p} open={!c.apiKey} />}

      <label>
        顯示名稱
        <input value={c.name} onChange={(e) => set('name', e.target.value)} placeholder="例：Gemini 免費（個人）" />
      </label>

      {p.kind !== 'manual' && (
        <>
          <label>
            <span>
              API 金鑰 {!p.needsKey && <span className="muted">（選填）</span>}
              {p.keyUrl && (
                <a className="small" href={p.keyUrl} target="_blank" rel="noreferrer" style={{ marginLeft: 8 }}>
                  取得金鑰 ↗
                </a>
              )}
            </span>
            <div className="row">
              <input
                className="grow"
                type={showKey ? 'text' : 'password'}
                autoComplete="off"
                value={c.apiKey}
                onChange={(e) => set('apiKey', e.target.value)}
                placeholder={p.keyHint}
                required={p.needsKey}
              />
              <button type="button" className="btn" onClick={() => setShowKey((v) => !v)}>
                {showKey ? '隱藏' : '顯示'}
              </button>
            </div>
          </label>
          <label>
            模型
            <div className="row">
              <input
                className="grow"
                list="model-options"
                value={c.model}
                onChange={(e) => set('model', e.target.value)}
                required
              />
              <button type="button" className="btn" disabled={busy || (p.needsKey && !c.apiKey)} onClick={loadModels}>
                載入模型清單
              </button>
            </div>
            <datalist id="model-options">
              {models.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </label>
          {p.kind !== 'anthropic' && (
            <label>
              API 端點
              <input value={c.baseUrl} onChange={(e) => set('baseUrl', e.target.value)} required={p.kind === 'openai-compat'} />
            </label>
          )}
        </>
      )}

      {p.kind !== 'manual' && (
        <div className="row wrap">
          <label className="grow">
            每日請求上限（選填）
            <input
              type="number"
              min={0}
              value={c.dailyLimit || ''}
              onChange={(e) => set('dailyLimit', Math.max(0, Number(e.target.value) || 0))}
              placeholder="依該服務的免費額度填寫，空白＝不限"
            />
          </label>
          <label className="ai-pick" style={{ flex: '0 0 auto' }}>
            <input type="checkbox" checked={c.inRotation !== false} onChange={(e) => set('inRotation', e.target.checked)} />
            納入自動輪替
          </label>
        </div>
      )}

      {p.kind === 'manual' && (
        <label>
          開啟網址（可改成你的自訂 GPT／Claude Project／Gem 網址）
          <input value={c.openUrl} onChange={(e) => set('openUrl', e.target.value)} />
          <span className="muted small">網址中的 {'{q}'} 會自動帶入提示詞；不論是否支援，提示詞都會先複製到剪貼簿。</span>
        </label>
      )}

      {status && <p className={status.kind === 'error' ? 'error' : status.kind === 'ok' ? 'info' : 'muted'}>{status.text}</p>}

      <div className="row wrap">
        <button className="btn primary">儲存</button>
        {p.kind !== 'manual' && (
          <button type="button" className="btn" disabled={busy || (p.needsKey && !c.apiKey) || !c.model} onClick={test}>
            測試連線
          </button>
        )}
        <button type="button" className="btn" onClick={onDone}>
          取消
        </button>
      </div>
    </form>
  )
}

function fmtTokens(n: number) {
  return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n)
}

/** 取得 API 金鑰的步驟說明。 */
function KeyGuide({ p, open }: { p: ProviderDef; open?: boolean }) {
  return (
    <details className="key-guide" open={open}>
      <summary>🔑 如何取得 {p.name} 的金鑰</summary>
      <ol>
        {p.steps!.map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </ol>
      {p.cardNote && <p className="muted small">ℹ️ {p.cardNote}</p>}
      {p.keyUrl && (
        <a className="btn small-btn" href={p.keyUrl} target="_blank" rel="noreferrer">
          開啟申請頁面 ↗
        </a>
      )}
    </details>
  )
}

/** 各家免費金鑰總覽：點「用這家新增」直接開啟編輯區。 */
function FreeKeyOverview({ onAdd }: { onAdd: (providerId: string) => void }) {
  const free = PROVIDERS.filter((p) => p.kind !== 'manual' && p.steps && !p.pricing.includes('付費'))
  return (
    <section className="card">
      <h2>🔑 免費 API 金鑰怎麼取得</h2>
      <p className="muted small">
        建議先申請 Groq 和 Gemini（各約 2 分鐘、不需信用卡）。拿到金鑰後按「用這家新增」，貼上金鑰、按「測試連線」再儲存。金鑰只存在這台裝置。
      </p>
      {free.map((p) => (
        <details key={p.id} className="key-guide">
          <summary>
            <b>{p.name}</b> <span className="muted small">・{p.pricing}</span>
          </summary>
          {p.note && <p className="muted small">💡 {p.note}</p>}
          <ol>
            {p.steps!.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
          {p.cardNote && <p className="muted small">ℹ️ {p.cardNote}</p>}
          <div className="row wrap">
            {p.keyUrl && (
              <a className="btn" href={p.keyUrl} target="_blank" rel="noreferrer">
                開啟申請頁面 ↗
              </a>
            )}
            <button className="btn primary" onClick={() => onAdd(p.id)}>
              ＋ 用這家新增
            </button>
          </div>
        </details>
      ))}
    </section>
  )
}

/** 依功能指定優先帳號：其餘帳號維持清單順序當備援。 */
function TaskPriority() {
  const ai = useAi()
  const pool = ai.connections.filter(inRotation)
  return (
    <div className="task-prio">
      <div className="small"><b>依功能優先</b> <span className="muted">（優先帳號不能用時，照清單順序換下一個）</span></div>
      {TASKS.map((t) => {
        const order = ai.orderFor(t.id)
        return (
          <label key={t.id} className="task-row small">
            <span className="task-name">
              {t.label}
              <span className="muted">・{t.hint}</span>
            </span>
            <select value={ai.taskFirst[t.id] ?? TASK_SUGGESTED} onChange={(e) => ai.setTaskFirst(t.id, e.target.value)}>
              <option value={TASK_SUGGESTED}>建議（{t.id === 'word' ? '快的優先' : '品質好的優先'}）</option>
              <option value={TASK_LIST}>照清單順序</option>
              {pool.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} 優先
                </option>
              ))}
            </select>
            <span className="muted task-order">{order.map((c) => c.name).join(' → ')}</span>
          </label>
        )
      })}
    </div>
  )
}

export default function AiAccounts() {
  const ai = useAi()
  const { connections, activeId, setActive, remove, move, usage, availability, clearCooldown } = ai
  const [editing, setEditing] = useState<AiConnection | null>(null)
  const pool = connections.filter(inRotation)
  const poolReady = pool.filter((c) => availability(c).ok).length
  const totals = connections.reduce(
    (t, c) => {
      const u = usage[c.id]
      if (u && u.date === new Date().toLocaleDateString('sv-SE')) {
        t.req += u.requests
        t.tok += u.inputTokens + u.outputTokens
      }
      return t
    },
    { req: 0, tok: 0 },
  )

  return (
    <div className="page">
      <div className="page-head">
        <h1>AI 帳號</h1>
        {!editing && (
          <button className="btn primary" onClick={() => setEditing(blank('gemini'))}>
            ＋ 新增
          </button>
        )}
      </div>
      <p className="muted small">
        把各家 AI 的免費額度彙整在一起：所有功能都在這個 App 裡用，不必在不同 AI 之間切換。
        今日共 {totals.req} 次請求・{fmtTokens(totals.tok)} tokens。
      </p>

      {editing && <Editor key={editing.id} initial={editing} onDone={() => setEditing(null)} />}

      {connections.length === 0 && !editing && (
        <div className="card">
          <p>還沒有 AI 帳號。建議依序加入幾家<b>免費額度 API</b>，額度用完時會自動換下一家：</p>
          <ol className="small">
            <li>
              <b>Google Gemini</b>：到{' '}
              <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">
                AI Studio
              </a>{' '}
              用 Google 帳號登入，按「Create API key」，不需信用卡。
            </li>
            <li>
              <b>Groq</b>、<b>OpenRouter</b>、<b>Cerebras</b>、<b>Mistral</b>、<b>GitHub Models</b>：各自註冊後取得金鑰。
            </li>
            <li>已有 ChatGPT／Claude／Gemini 訂閱：可另外加入「訂閱帳號」，需要時手動切換使用。</li>
          </ol>
        </div>
      )}

      {connections.length > 0 && (
        <div className={activeId === AUTO ? 'list-item ai-item active auto-card' : 'list-item ai-item'}>
          <label className="ai-pick">
            <input type="radio" name="active-ai" checked={activeId === AUTO} onChange={() => setActive(AUTO)} />
            <div>
              <div className="list-title">
                ⚡ 自動輪替（建議）{activeId === AUTO && <span className="chip">使用中</span>}
              </div>
              <div className="muted small">
                依順序使用第一個可用的 API 帳號；限流、額度用完或服務異常時自動換下一個。目前 {poolReady}/{pool.length} 個可用。
              </div>
            </div>
          </label>
          {pool.length > 1 && <TaskPriority />}
        </div>
      )}

      <ul className="list">
        {connections.map((c, idx) => {
          const p = providerById(c.providerId)
          const isActive = activeId === c.id
          const api = isApi(c)
          const u = usage[c.id]
          const todayUsage = u && u.date === new Date().toLocaleDateString('sv-SE') ? u : null
          const a = availability(c)
          return (
            <li key={c.id}>
              <div className={isActive ? 'list-item ai-item active' : 'list-item ai-item'}>
                <div className="order-btns">
                  <button className="icon-btn" title="往前（優先使用）" disabled={idx === 0} onClick={() => move(c.id, -1)}>
                    ▲
                  </button>
                  <button
                    className="icon-btn"
                    title="往後"
                    disabled={idx === connections.length - 1}
                    onClick={() => move(c.id, 1)}
                  >
                    ▼
                  </button>
                </div>
                <label className="ai-pick">
                  <input type="radio" name="active-ai" checked={isActive} onChange={() => setActive(c.id)} />
                  <div>
                    <div className="list-title">
                      {api && inRotation(c) && <span className="muted small">#{pool.indexOf(c) + 1} </span>}
                      {c.name}
                      {isActive && <span className="chip">使用中</span>}
                    </div>
                    <div className="muted small">
                      {api ? `${p.name}・${c.model}` : '訂閱帳號・手動模式（複製提示詞並開啟）'}・{p.pricing}
                      {api && !inRotation(c) && '・不輪替'}
                    </div>
                    {api && (
                      <div className="usage">
                        <span className={a.ok ? 'status-ok' : 'status-bad'}>● {a.reason}</span>
                        <span>
                          今日 {todayUsage?.requests ?? 0}
                          {c.dailyLimit ? ` / ${c.dailyLimit}` : ''} 次
                        </span>
                        <span>{fmtTokens((todayUsage?.inputTokens ?? 0) + (todayUsage?.outputTokens ?? 0))} tokens</span>
                        {!!todayUsage?.errors && <span>錯誤 {todayUsage.errors} 次</span>}
                      </div>
                    )}
                    {api && u?.lastError && <div className="error small">{u.lastError}</div>}
                  </div>
                </label>
                <div className="row">
                  {api && !a.ok && (
                    <button className="icon-btn" title="解除冷卻，立即可用" onClick={() => clearCooldown(c.id)}>
                      🔄
                    </button>
                  )}
                  <button className="icon-btn" title="編輯" onClick={() => setEditing(c)}>
                    ✏️
                  </button>
                  <button className="icon-btn" title="刪除" onClick={() => confirm(`刪除「${c.name}」？`) && remove(c.id)}>
                    🗑️
                  </button>
                </div>
              </div>
            </li>
          )
        })}
      </ul>

      <FreeKeyOverview
        onAdd={(id) => {
          setEditing(blank(id))
          window.scrollTo({ top: 0, behavior: 'smooth' })
        }}
      />

      <section className="card small">
        <h2>說明</h2>
        <ul>
          <li>
            <b>自動輪替</b>：每次 AI 請求依清單順序找第一個可用的帳號。遇到限流（429）會冷卻約 1 分鐘，每日額度用完會冷卻到午夜，服務異常冷卻 2 分鐘，金鑰或模型設定錯誤冷卻 30 分鐘，然後自動改用下一個帳號。用 ▲▼ 調整優先順序，例如把最快的 Groq 排第一、額度最多的 Gemini 排第二。
          </li>
          <li>
            <b>每日上限</b>：填入該服務免費額度的每日請求數，到達後當天就不再使用該帳號，避免被收費或封鎖。各家額度會變動，請以官方公告為準。
          </li>
          <li>
            <b>訂閱帳號</b>：ChatGPT、Claude、Gemini 的網頁或 App（包含免費版）依服務條款不能由程式代為呼叫，所以不納入自動輪替。選它時，App 會複製提示詞並開啟該服務，你再把回覆貼回 App。
          </li>
          <li>
            <b>規則提醒</b>：同一家服務請只用一個帳號。用多個帳號規避免費額度，通常違反服務條款，可能導致帳號被停用。彙整<b>不同家</b>的免費額度沒有這個問題。
          </li>
          <li>API 金鑰和用量只存在<b>這台裝置</b>，並依登入者分開保存，不會上傳到雲端。</li>
        </ul>
      </section>
    </div>
  )
}
