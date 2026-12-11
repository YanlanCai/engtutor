import { useCallback, useEffect, useMemo, useState } from 'react'
import WordSheet from '../components/WordSheet'
import { useStore } from '../lib/session'
import { parseWords } from '../lib/ai/tasks'
import { newSrs } from '../lib/srs'
import { formatInterval, STATE_LABELS } from '../lib/srs'
import type { Word } from '../lib/types'

type Filter = 'all' | 'new' | 'learning' | 'due' | 'nozh'

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'due', label: '已到期' },
  { key: 'new', label: '新字' },
  { key: 'learning', label: '學習中' },
  { key: 'nozh', label: '缺中文' },
]

export default function Words() {
  const store = useStore()
  const [words, setWords] = useState<Word[] | null>(null)
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [open, setOpen] = useState<Word | null>(null)
  const [adding, setAdding] = useState('')
  const [lookupWord, setLookupWord] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)
  const [importText, setImportText] = useState('')
  const [importMsg, setImportMsg] = useState('')

  async function importAi() {
    const list = parseWords(importText)
    if (!list.length) {
      setImportMsg('找不到 engtutor.words 格式的 JSON，請貼上 AI 的完整回覆。')
      return
    }
    const have = new Set((words ?? []).map((w) => w.word))
    let added = 0
    for (const w of list) {
      const word = w.word.trim().toLowerCase()
      if (have.has(word)) continue
      const srs = newSrs()
      const note = [
        w.level && `[${w.level}]`,
        w.note,
        w.collocations?.length && `搭配：${w.collocations.map((c) => (typeof c === 'string' ? c : c.phrase)).join('; ')}`,
      ]
        .filter(Boolean)
        .join('\n')
      await store.addWord({
        word,
        phonetic: w.ipaUs || w.phonetic || '',
        audio: '',
        senses: w.definition
          ? [{ pos: w.pos || '', definitions: [{ text: w.definition, example: w.examples?.[0] }] }]
          : [],
        zh: w.zh || '',
        note,
        context: w.context || '',
        source: 'AI 匯入',
        articleId: null,
        tags: w.tags ?? (w.level ? [w.level] : []),
        srs,
        due: srs.due,
        state: 0,
        introducedAt: null,
      })
      have.add(word)
      added++
    }
    setImportMsg(`匯入 ${added} 個單字（略過 ${list.length - added} 個已存在）。`)
    setImportText('')
    load()
  }

  const load = useCallback(() => {
    store.listWords().then(setWords)
  }, [store])
  useEffect(load, [load])

  const shown = useMemo(() => {
    const now = new Date().toISOString()
    const needle = q.trim().toLowerCase()
    return (words ?? []).filter((w) => {
      if (needle && !w.word.includes(needle) && !w.zh.includes(needle) && !w.tags.some((t) => t.includes(needle)))
        return false
      switch (filter) {
        case 'new':
          return w.state === 0
        case 'learning':
          return w.state === 1 || w.state === 3
        case 'due':
          return w.state !== 0 && w.due <= now
        case 'nozh':
          return !w.zh
        default:
          return true
      }
    })
  }, [words, q, filter])

  return (
    <div className="page">
      <div className="page-head">
        <h1>單字本</h1>
        <div className="row">
          <span className="muted">{words?.length ?? 0} 個</span>
          <button className="btn" onClick={() => setImporting((v) => !v)}>
            {importing ? '取消匯入' : '匯入 AI 結果'}
          </button>
        </div>
      </div>

      {importing && (
        <div className="card form">
          <p className="small muted">
            把 ChatGPT／Claude／Gemini 回覆中含 <code>engtutor.words</code> 的整段內容貼上，會一次建立多張單字卡。
          </p>
          <textarea rows={6} value={importText} onChange={(e) => setImportText(e.target.value)} />
          <div className="row">
            <button className="btn primary" disabled={!importText.trim()} onClick={importAi}>
              匯入
            </button>
            {importMsg && <span className="small">{importMsg}</span>}
          </div>
        </div>
      )}

      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault()
          if (adding.trim()) setLookupWord(adding.trim())
        }}
      >
        <input
          className="grow"
          value={adding}
          onChange={(e) => setAdding(e.target.value)}
          placeholder="直接查詢或新增單字／片語…"
        />
        <button className="btn primary">查詢</button>
      </form>

      <div className="row wrap filters">
        <input className="grow" value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔍 搜尋單字、中文、標籤" />
        {FILTERS.map((f) => (
          <button
            key={f.key}
            className={filter === f.key ? 'chip-btn active' : 'chip-btn'}
            onClick={() => setFilter(f.key)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {!words && <p className="muted">載入中…</p>}
      {words && !shown.length && <p className="muted">沒有符合的單字。</p>}

      <ul className="list">
        {shown.map((w) => (
          <li key={w.id}>
            <button className="list-item" onClick={() => setOpen(w)}>
              <div>
                <div className="list-title">
                  {w.word} <span className="muted small">{w.phonetic}</span>
                </div>
                <div className="small">{w.zh || <span className="muted">（尚未填中文）</span>}</div>
              </div>
              <div className="right small">
                <span className={`chip state-${w.state}`}>{STATE_LABELS[w.state]}</span>
                {w.state !== 0 && <div className="muted">{formatInterval(w.due)}後</div>}
              </div>
            </button>
          </li>
        ))}
      </ul>

      {(open || lookupWord) && words && (
        <WordSheet
          existing={open ?? undefined}
          query={lookupWord ?? undefined}
          words={words}
          onClose={() => {
            setOpen(null)
            setLookupWord(null)
          }}
          onChanged={() => {
            load()
            setAdding('')
          }}
        />
      )}
    </div>
  )
}
