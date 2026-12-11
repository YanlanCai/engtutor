import { useEffect, useState } from 'react'
import type { ChangeEvent } from 'react'
import { useSession, useStore } from '../lib/session'
import { speak } from '../lib/speech'
import type { Article, Settings, Word } from '../lib/types'

export default function SettingsPage() {
  const store = useStore()
  const { settings, updateSettings, email, signOut } = useSession()
  const [form, setForm] = useState<Settings>(settings)
  const [msg, setMsg] = useState('')

  useEffect(() => setForm(settings), [settings])

  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setForm((f) => ({ ...f, [k]: v }))

  async function save() {
    await updateSettings(form)
    setMsg('已儲存')
    setTimeout(() => setMsg(''), 2000)
  }

  async function exportData() {
    const data = { version: 1, exportedAt: new Date().toISOString(), words: await store.listWords(), articles: await store.listArticles() }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `engtutor-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  async function importData(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const data = JSON.parse(await file.text()) as { words?: Word[]; articles?: Article[] }
      const existing = new Set((await store.listWords()).map((w) => w.word))
      let added = 0
      for (const w of data.words ?? []) {
        if (existing.has(w.word)) continue
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { id, createdAt, updatedAt, ...rest } = w
        await store.addWord({ ...rest, articleId: null })
        added++
      }
      const titles = new Set((await store.listArticles()).map((a) => a.title))
      let articles = 0
      for (const a of data.articles ?? []) {
        if (titles.has(a.title)) continue
        await store.saveArticle({ title: a.title, url: a.url, category: a.category, content: a.content })
        articles++
      }
      setMsg(`匯入完成：${added} 個單字、${articles} 篇文章`)
    } catch (err) {
      setMsg(`匯入失敗：${err instanceof Error ? err.message : String(err)}`)
    }
  }

  return (
    <div className="page">
      <h1>設定</h1>

      <section className="card form">
        <h2>帳號</h2>
        {store.mode === 'cloud' ? (
          <>
            <p>
              已登入：<b>{email}</b>（雲端同步，手機與電腦共用）
            </p>
            <button className="btn" onClick={signOut}>
              登出
            </button>
          </>
        ) : (
          <p className="warn">
            目前為<b>本機模式</b>：資料只存在這個瀏覽器。設定 Supabase 後即可登入、多人隔離並跨裝置同步（見 README）。
          </p>
        )}
        <label>
          顯示名稱
          <input value={form.displayName} onChange={(e) => set('displayName', e.target.value)} />
        </label>
      </section>

      <section className="card form">
        <h2>每日單字</h2>
        <label>
          每日新字數：<b>{form.dailyNew}</b>
          <input type="range" min={0} max={30} value={form.dailyNew} onChange={(e) => set('dailyNew', +e.target.value)} />
          <span className="muted small">建議 8 個：穩定後每日複習約 40–60 張，10 分鐘內可完成。</span>
        </label>
        <label>
          每日複習上限：<b>{form.dailyReviewMax}</b>
          <input
            type="range"
            min={20}
            max={300}
            step={10}
            value={form.dailyReviewMax}
            onChange={(e) => set('dailyReviewMax', +e.target.value)}
          />
        </label>
      </section>

      <section className="card form">
        <h2>發音</h2>
        <label>
          口音
          <select value={form.accent} onChange={(e) => set('accent', e.target.value as Settings['accent'])}>
            <option value="en-US">美式 en-US</option>
            <option value="en-GB">英式 en-GB</option>
          </select>
        </label>
        <label>
          朗讀速度：<b>{form.speechRate.toFixed(2)}</b>
          <input
            type="range"
            min={0.6}
            max={1.3}
            step={0.05}
            value={form.speechRate}
            onChange={(e) => set('speechRate', +e.target.value)}
          />
        </label>
        <button
          className="btn"
          onClick={() => speak('Idempotency makes retries safe by construction.', { accent: form.accent, rate: form.speechRate })}
        >
          🔊 試聽
        </button>
      </section>

      <div className="row">
        <button className="btn primary" onClick={save}>
          儲存設定
        </button>
        {msg && <span className="info">{msg}</span>}
      </div>

      <section className="card form">
        <h2>資料備份</h2>
        <p className="muted small">匯出單字與文章為 JSON；可用於備份，或從本機模式搬到雲端帳號。</p>
        <div className="row wrap">
          <button className="btn" onClick={exportData}>
            匯出備份
          </button>
          <label className="btn file-btn">
            匯入備份
            <input type="file" accept="application/json" onChange={importData} hidden />
          </label>
        </div>
      </section>
    </div>
  )
}
