import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { highlight, SenseList } from '../components/WordSheet'
import { useSession, useStore } from '../lib/session'
import { speak } from '../lib/speech'
import { buildQueue, dailyPlan, grade, GRADES, LEARN_AHEAD_MS, previewIntervals, STATE_LABELS } from '../lib/srs'
import type { Grade } from '../lib/srs'
import type { Word } from '../lib/types'

export default function Review() {
  const store = useStore()
  const { settings } = useSession()
  const [queue, setQueue] = useState<Word[] | null>(null)
  const [revealed, setRevealed] = useState(false)
  const [done, setDone] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    store
      .listWords()
      .then((words) => setQueue(buildQueue(dailyPlan(words, settings))))
      .catch((e) => setError(e.message))
    // 只在進入頁面時排一次佇列
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store])

  const current = queue?.[0]

  const say = useCallback(
    (text: string, audioUrl?: string) => speak(text, { accent: settings.accent, rate: settings.speechRate, audioUrl }),
    [settings],
  )

  const answer = useCallback(
    async (g: Grade) => {
      if (!current || busy) return
      setBusy(true)
      setError('')
      const now = new Date()
      try {
        const { srs, scheduledDays } = grade(current.srs, g, now)
        const patch = {
          srs,
          due: srs.due,
          state: srs.state,
          introducedAt: current.introducedAt ?? now.toISOString(),
        }
        await store.updateWord(current.id, patch)
        await store.addReviewLog({
          wordId: current.id,
          rating: g,
          state: current.state,
          scheduledDays,
          reviewAt: now.toISOString(),
        })
        const updated = { ...current, ...patch }
        setQueue((q) => {
          const rest = (q ?? []).slice(1)
          // 短時間內又到期的（忘記／學習中）放回佇列尾端，本次再練一次
          return new Date(srs.due).getTime() <= now.getTime() + LEARN_AHEAD_MS ? [...rest, updated] : rest
        })
        setDone((d) => d + 1)
        setRevealed(false)
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e))
      } finally {
        setBusy(false)
      }
    },
    [current, busy, store],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT') return
      if (!revealed && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault()
        setRevealed(true)
      } else if (revealed) {
        const g = GRADES.find((x) => x.key === e.key)
        if (g) answer(g.grade)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [revealed, answer])

  if (error && !queue) return <p className="error">{error}</p>
  if (!queue) return <p className="muted">載入中…</p>

  if (!current) {
    return (
      <div className="page center-col">
        <div className="big-emoji">🎉</div>
        <h1>今日複習完成</h1>
        <p className="muted">本次共作答 {done} 次。明天見！</p>
        <div className="row">
          <Link to="/" className="btn">
            回到今日
          </Link>
          <Link to="/reader" className="btn primary">
            去閱讀找新字
          </Link>
        </div>
      </div>
    )
  }

  const intervals = previewIntervals(current.srs)
  const firstWord = current.word.split(' ')[0]

  return (
    <div className="page review">
      <div className="review-top">
        <Link to="/" className="link-btn">
          ‹ 結束
        </Link>
        <span className="muted small">
          剩餘 {queue.length}・已完成 {done}
        </span>
      </div>

      <div className="card flash">
        <span className={`chip state-${current.state}`}>{STATE_LABELS[current.state]}</span>
        <h2 className="flash-word">{current.word}</h2>
        <div className="phonetic">
          {current.phonetic}
          <button className="icon-btn" onClick={() => say(current.word, current.audio)} title="發音">
            🔊
          </button>
        </div>

        {!revealed ? (
          <button className="btn primary big" onClick={() => setRevealed(true)}>
            顯示答案 <span className="kbd">空白鍵</span>
          </button>
        ) : (
          <div className="answer">
            {current.zh && <p className="zh">{current.zh}</p>}
            {current.context && (
              <div className="context">
                <p>{highlight(current.context, firstWord)}</p>
                <button className="link-btn" onClick={() => say(current.context)}>
                  🔊 朗讀例句
                </button>
                {current.source && <div className="muted small">出處：{current.source}</div>}
              </div>
            )}
            <SenseList senses={current.senses.slice(0, 2)} />
            {current.note && <p className="note">📝 {current.note}</p>}
          </div>
        )}
      </div>

      {revealed && (
        <div className="grades">
          {GRADES.map((g) => (
            <button key={g.grade} className={`grade ${g.cls}`} disabled={busy} onClick={() => answer(g.grade)}>
              <b>{g.label}</b>
              <span>{intervals[g.grade]}</span>
              <span className="kbd">{g.key}</span>
            </button>
          ))}
        </div>
      )}
      {error && <p className="error">{error}</p>}
    </div>
  )
}
