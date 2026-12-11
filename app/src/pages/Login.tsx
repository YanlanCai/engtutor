import { useState } from 'react'
import type { FormEvent } from 'react'
import { supabase } from '../lib/session'

export default function Login() {
  const [mode, setMode] = useState<'in' | 'up'>('in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ kind: 'error' | 'info'; text: string } | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!supabase) return
    setBusy(true)
    setMsg(null)
    try {
      if (mode === 'in') {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
      } else {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { display_name: name } },
        })
        if (error) throw error
        if (!data.session) setMsg({ kind: 'info', text: '註冊成功，請到信箱點確認連結後再登入。' })
      }
    } catch (err) {
      setMsg({ kind: 'error', text: err instanceof Error ? err.message : String(err) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login">
      <form className="card login-card" onSubmit={submit}>
        <h1>EngTutor</h1>
        <p className="muted">你的英文閱讀、單字與口說學習助理</p>
        <div className="tabs">
          <button type="button" className={mode === 'in' ? 'tab active' : 'tab'} onClick={() => setMode('in')}>
            登入
          </button>
          <button type="button" className={mode === 'up' ? 'tab active' : 'tab'} onClick={() => setMode('up')}>
            註冊
          </button>
        </div>
        {mode === 'up' && (
          <label>
            顯示名稱
            <input value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
        )}
        <label>
          Email
          <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label>
          密碼
          <input
            type="password"
            autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
        {msg && <p className={msg.kind === 'error' ? 'error' : 'info'}>{msg.text}</p>}
        <button className="btn primary" disabled={busy}>
          {busy ? '處理中…' : mode === 'in' ? '登入' : '建立帳號'}
        </button>
      </form>
    </div>
  )
}
