import { useEffect, useState } from 'react'
import { dictionaryLinks, lookup, pronunciationLinks } from '../lib/dictionary'
import { noteFromExplanation } from '../lib/ai/tasks'
import { AiWordPanel } from './AiPanels'
import type { LookupResult } from '../lib/dictionary'
import { useSession, useStore } from '../lib/session'
import { speak } from '../lib/speech'
import { newSrs, STATE_LABELS, formatInterval } from '../lib/srs'
import type { Sense, Word } from '../lib/types'

interface Props {
  /** 要查的字或片語（從閱讀頁點選）。 */
  query?: string
  /** 已在單字本中的字（從單字本開啟）。 */
  existing?: Word
  context?: string
  source?: string
  articleId?: string | null
  /** 預先帶入的中文與筆記（例如來自 AI 段落精讀）。 */
  prefill?: { zh?: string; note?: string }
  /** 目前單字本，用來判斷是否已收錄。 */
  words: Word[]
  onClose(): void
  onChanged(): void
}

export function highlight(sentence: string, word: string) {
  if (!sentence) return null
  const esc = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const re = new RegExp(`(\\b${esc}[a-z]*)`, 'i')
  return sentence.split(re).map((part, i) => (i % 2 === 1 ? <mark key={i}>{part}</mark> : part))
}

export function SenseList({ senses }: { senses: Sense[] }) {
  if (!senses.length) return null
  return (
    <div className="senses">
      {senses.map((s) => (
        <div key={s.pos} className="sense">
          <span className="pos">{s.pos}</span>
          <ol>
            {s.definitions.map((d, i) => (
              <li key={i}>
                {d.text}
                {d.example && <div className="example">“{d.example}”</div>}
              </li>
            ))}
          </ol>
          {!!s.synonyms?.length && <div className="syn">同義：{s.synonyms.join(', ')}</div>}
        </div>
      ))}
    </div>
  )
}

export default function WordSheet({ query, existing, context = '', source = '', articleId = null, prefill, words, onClose, onChanged }: Props) {
  const store = useStore()
  const { settings } = useSession()
  const [result, setResult] = useState<LookupResult | null>(null)
  const [loading, setLoading] = useState(!existing)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState<Word | null>(existing ?? null)
  const [zh, setZh] = useState(existing?.zh ?? prefill?.zh ?? '')
  const [note, setNote] = useState(existing?.note ?? prefill?.note ?? '')
  const [tags, setTags] = useState(existing?.tags.join(', ') ?? '')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (existing || !query) return
    let alive = true
    setLoading(true)
    lookup(query, settings.accent)
      .then((r) => {
        if (!alive) return
        setResult(r)
        const head = (r?.word ?? query).toLowerCase()
        const found = words.find((w) => w.word === head || w.word === query.toLowerCase())
        if (found) {
          setSaved(found)
          setZh(found.zh)
          setNote(found.note)
          setTags(found.tags.join(', '))
        }
      })
      .catch((e) => alive && setError(e.message))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [query, existing, settings.accent, words])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const headword = saved?.word ?? (result?.word ?? query ?? '').toLowerCase()
  const phonetic = saved?.phonetic || result?.phonetic || ''
  const audio = saved?.audio || result?.audio || ''
  const senses = saved?.senses.length ? saved.senses : (result?.senses ?? [])
  const tagList = tags.split(',').map((t) => t.trim()).filter(Boolean)

  async function add() {
    setBusy(true)
    setError('')
    try {
      const srs = newSrs()
      const w = await store.addWord({
        word: headword,
        phonetic,
        audio,
        senses,
        zh: zh.trim(),
        note: note.trim(),
        context,
        source,
        articleId,
        tags: tagList,
        srs,
        due: srs.due,
        state: 0,
        introducedAt: null,
      })
      setSaved(w)
      onChanged()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  async function update() {
    if (!saved) return
    setBusy(true)
    try {
      const patch = { zh: zh.trim(), note: note.trim(), tags: tagList, ...(context && !saved.context ? { context } : {}) }
      await store.updateWord(saved.id, patch)
      setSaved({ ...saved, ...patch })
      onChanged()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!saved || !confirm(`確定要從單字本刪除「${saved.word}」？複習紀錄也會一併刪除。`)) return
    await store.deleteWord(saved.id)
    onChanged()
    onClose()
  }

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={headword}>
        <div className="sheet-head">
          <div>
            <h2 className="headword">{headword}</h2>
            <div className="phonetic">
              {phonetic}
              <button
                className="icon-btn"
                title="發音"
                onClick={() => speak(headword, { accent: settings.accent, rate: settings.speechRate, audioUrl: audio })}
              >
                🔊
              </button>
            </div>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="關閉">
            ✕
          </button>
        </div>

        {saved && (
          <p className="chip ok">
            已在單字本・{STATE_LABELS[saved.state]}
            {saved.state !== 0 && `・${formatInterval(saved.due)}後複習`}
          </p>
        )}

        {loading && <p className="muted">查詢中…</p>}
        {!loading && !senses.length && !error && (
          <p className="muted">英英字典查無此詞（片語或專有名詞常見），可自行填寫中文意思後加入。</p>
        )}
        <SenseList senses={senses} />

        {(context || saved?.context) && (
          <div className="context">
            <div className="label">原文例句</div>
            <p>{highlight(context || saved!.context, headword.split(' ')[0])}</p>
            <button
              className="link-btn"
              onClick={() => speak(context || saved!.context, { accent: settings.accent, rate: settings.speechRate })}
            >
              🔊 朗讀例句
            </button>
          </div>
        )}

        {headword && (
          <AiWordPanel
            key={headword}
            word={headword}
            context={context || saved?.context || ''}
            onApply={(e) => {
              setZh((z) => z || e.zh)
              setNote((n) => n || noteFromExplanation(e))
            }}
          />
        )}

        <div className="links">
          <span className="muted small">字典：</span>
          {dictionaryLinks(headword).map((l) => (
            <a key={l.label} href={l.url} target="_blank" rel="noreferrer">
              {l.label} ↗
            </a>
          ))}
          {pronunciationLinks(headword).map((l) => (
            <a key={l.label} href={l.url} target="_blank" rel="noreferrer">
              🗣️ {l.label} ↗
            </a>
          ))}
        </div>

        <label>
          中文意思（在這個語境下）
          <input value={zh} onChange={(e) => setZh(e.target.value)} placeholder="例：冪等的" />
        </label>
        <label>
          筆記
          <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="搭配詞、字根、記憶法…" />
        </label>
        <label>
          標籤（以逗號分隔）
          <input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="tech, AWL" />
        </label>

        {error && <p className="error">{error}</p>}

        <div className="row">
          {saved ? (
            <>
              <button className="btn primary" disabled={busy} onClick={update}>
                儲存修改
              </button>
              <button className="btn danger" disabled={busy} onClick={remove}>
                刪除
              </button>
            </>
          ) : (
            <button className="btn primary" disabled={busy || loading || !headword} onClick={add}>
              ＋ 加入單字本
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
