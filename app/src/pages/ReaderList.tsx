import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useStore } from '../lib/session'
import { CATEGORY_LABELS } from '../lib/types'
import type { Article, ArticleCategory } from '../lib/types'

const SAMPLE = {
  title: 'Why Idempotent APIs Make Retries Safe',
  url: '',
  category: 'tech' as ArticleCategory,
  content: `Distributed systems fail in partial and often ambiguous ways. A client sends a payment request, the network drops the response, and the client is left wondering whether the charge actually went through. The pragmatic answer is to retry, but a naive retry can charge the customer twice.

This is where idempotency comes in. An operation is idempotent if performing it multiple times has the same effect as performing it once. GET, PUT and DELETE are idempotent by definition in HTTP, whereas POST generally is not.

A common mitigation is the idempotency key: the client generates a unique token for each logical operation and attaches it to every attempt. The server persists the key together with the outcome, so a duplicate request simply returns the stored result instead of executing the side effect again.

The trade-off is extra storage and a little latency, but in exchange you get retries that are safe by construction. For any endpoint that moves money or mutates critical state, that guarantee is rarely negotiable.`,
}

export default function ReaderList() {
  const store = useStore()
  const navigate = useNavigate()
  const [articles, setArticles] = useState<Article[] | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const [category, setCategory] = useState<ArticleCategory>('tech')
  const [content, setContent] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    store.listArticles().then(setArticles).catch((e) => setError(e.message))
  }, [store])

  async function save(e: FormEvent) {
    e.preventDefault()
    try {
      const a = await store.saveArticle({ title: title.trim(), url: url.trim(), category, content: content.trim() })
      navigate(`/reader/${a.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  async function loadSample() {
    const a = await store.saveArticle(SAMPLE)
    navigate(`/reader/${a.id}`)
  }

  return (
    <div className="page">
      <div className="page-head">
        <h1>閱讀</h1>
        <button className="btn primary" onClick={() => setShowForm((v) => !v)}>
          {showForm ? '取消' : '＋ 新增文章'}
        </button>
      </div>

      {showForm && (
        <form className="card form" onSubmit={save}>
          <label>
            標題
            <input value={title} onChange={(e) => setTitle(e.target.value)} required />
          </label>
          <div className="row wrap">
            <label className="grow">
              來源網址（選填）
              <input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" />
            </label>
            <label>
              類別
              <select value={category} onChange={(e) => setCategory(e.target.value as ArticleCategory)}>
                {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label>
            內文（從網頁或 PDF 複製貼上）
            <textarea rows={10} value={content} onChange={(e) => setContent(e.target.value)} required />
          </label>
          <button className="btn primary">儲存並開始閱讀</button>
        </form>
      )}

      {error && <p className="error">{error}</p>}
      {!articles && <p className="muted">載入中…</p>}
      {articles?.length === 0 && !showForm && (
        <div className="card">
          <p>還沒有文章。可以貼上一篇技術文章、論文段落或新聞，或先試試範例：</p>
          <button className="btn" onClick={loadSample}>
            載入範例文章
          </button>
        </div>
      )}

      <ul className="list">
        {articles?.map((a) => (
          <li key={a.id}>
            <Link to={`/reader/${a.id}`} className="list-item">
              <div>
                <div className="list-title">{a.title}</div>
                <div className="muted small">
                  {CATEGORY_LABELS[a.category]}・{a.content.split(/\s+/).length} 字・
                  {a.lastReadAt ? `上次閱讀 ${new Date(a.lastReadAt).toLocaleDateString('zh-TW')}` : '未讀'}
                </div>
              </div>
              <span aria-hidden>›</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
