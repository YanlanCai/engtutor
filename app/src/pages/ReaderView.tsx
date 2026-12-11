import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import WordSheet from '../components/WordSheet'
import { AiReadSheet } from '../components/AiPanels'
import { candidates } from '../lib/dictionary'
import { useSession, useStore } from '../lib/session'
import { speak } from '../lib/speech'
import { CATEGORY_LABELS } from '../lib/types'
import type { Article, Word } from '../lib/types'

const WORD_RE = /([A-Za-z]+(?:['’-][A-Za-z]+)*)/

function splitSentences(p: string): string[] {
  return p.match(/[^.!?]+(?:[.!?]+["')\]]*|$)\s*/g) ?? [p]
}

interface Selection {
  text: string
  sentence: string
  prefill?: { zh?: string; note?: string }
}

export default function ReaderView() {
  const { id } = useParams()
  const store = useStore()
  const { settings, updateSettings } = useSession()
  const navigate = useNavigate()
  const [article, setArticle] = useState<Article | null | undefined>(undefined)
  const [words, setWords] = useState<Word[]>([])
  const [sel, setSel] = useState<Selection | null>(null)
  const [phrase, setPhrase] = useState<Selection | null>(null)
  const [analyze, setAnalyze] = useState<string | null>(null)
  const bodyRef = useRef<HTMLDivElement>(null)

  const loadWords = useCallback(() => {
    store.listWords().then(setWords)
  }, [store])

  useEffect(() => {
    if (!id) return
    store.getArticle(id).then(setArticle)
    store.touchArticle(id).catch(() => {})
    loadWords()
  }, [id, store, loadWords])

  // 選取多個字時，顯示「查詢片語」按鈕
  useEffect(() => {
    const onSel = () => {
      const s = window.getSelection()
      const text = s?.toString().trim().replace(/\s+/g, ' ') ?? ''
      const node = s?.anchorNode?.parentElement
      if (!text.includes(' ') || text.length > 80 || !node || !bodyRef.current?.contains(node)) {
        setPhrase(null)
        return
      }
      setPhrase({ text, sentence: node.closest('.sent')?.textContent?.trim() ?? '' })
    }
    document.addEventListener('selectionchange', onSel)
    return () => document.removeEventListener('selectionchange', onSel)
  }, [])

  const known = useMemo(() => new Set(words.map((w) => w.word)), [words])
  const isKnown = useCallback((tok: string) => candidates(tok).some((c) => known.has(c)), [known])

  const paragraphs = useMemo(
    () =>
      (article?.content ?? '')
        .split(/\n+/)
        .map((p) => p.trim())
        .filter(Boolean)
        .map(splitSentences),
    [article],
  )

  if (article === undefined) return <p className="muted">載入中…</p>
  if (article === null) return <p>找不到這篇文章。<Link to="/reader">回列表</Link></p>

  async function remove() {
    if (!article || !confirm('確定刪除這篇文章？（已加入的單字會保留）')) return
    await store.deleteArticle(article.id)
    navigate('/reader')
  }

  const setFont = (d: number) =>
    updateSettings({ ...settings, readerFontSize: Math.min(28, Math.max(14, settings.readerFontSize + d)) })

  return (
    <div className="page reader">
      <div className="reader-bar">
        <Link to="/reader" className="link-btn">
          ‹ 文章列表
        </Link>
        <div className="row">
          <button className="icon-btn" onClick={() => setFont(-1)} title="縮小字體">
            A-
          </button>
          <button className="icon-btn" onClick={() => setFont(1)} title="放大字體">
            A+
          </button>
          <button className="icon-btn" onClick={remove} title="刪除文章">
            🗑️
          </button>
        </div>
      </div>

      <h1 className="article-title">{article.title}</h1>
      <p className="muted small">
        {CATEGORY_LABELS[article.category]}
        {article.url && (
          <>
            ・
            <a href={article.url} target="_blank" rel="noreferrer">
              原文 ↗
            </a>
          </>
        )}
        ・點單字查詢，選取多個字可查片語；🤖 精讀整段；底線為單字本已收錄
      </p>

      <div className="article-body" ref={bodyRef} style={{ fontSize: settings.readerFontSize }}>
        {paragraphs.map((sentences, pi) => (
          <p key={pi}>
            {sentences.map((s, si) => (
              <span key={si} className="sent">
                {s.split(WORD_RE).map((part, ti) =>
                  ti % 2 === 1 ? (
                    <span
                      key={ti}
                      className={isKnown(part) ? 'tok known' : 'tok'}
                      onClick={() => {
                        if (window.getSelection()?.toString().includes(' ')) return
                        setSel({ text: part, sentence: s.trim() })
                      }}
                    >
                      {part}
                    </span>
                  ) : (
                    part
                  ),
                )}
              </span>
            ))}
            <button className="icon-btn para-tts" title="AI 精讀這段" onClick={() => setAnalyze(sentences.join('').trim())}>
              🤖
            </button>
            <button
              className="icon-btn para-tts"
              title="朗讀這段"
              onClick={() => speak(sentences.join(''), { accent: settings.accent, rate: settings.speechRate })}
            >
              🔊
            </button>
          </p>
        ))}
      </div>

      {phrase && !sel && (
        <button
          className="btn primary floating"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            setSel(phrase)
            window.getSelection()?.removeAllRanges()
          }}
        >
          查詢「{phrase.text.length > 24 ? phrase.text.slice(0, 24) + '…' : phrase.text}」
        </button>
      )}

      {analyze && (
        <AiReadSheet
          hidden={!!sel}
          text={analyze}
          title={article.title}
          onClose={() => setAnalyze(null)}
          onPickWord={(w) =>
            setSel({
              text: w.word,
              sentence: w.context || '',
              prefill: { zh: w.zh, note: [w.level && `[${w.level}]`, w.note].filter(Boolean).join(' ') },
            })
          }
        />
      )}

      {sel && (
        <WordSheet
          key={sel.text}
          query={sel.text}
          context={sel.sentence}
          prefill={sel.prefill}
          source={article.title}
          articleId={article.id}
          words={words}
          onClose={() => setSel(null)}
          onChanged={loadWords}
        />
      )}
    </div>
  )
}
