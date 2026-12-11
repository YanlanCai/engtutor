import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSession, useStore } from '../lib/session'
import { dailyPlan, isToday, startOfToday, streakDays } from '../lib/srs'
import type { Article, Word } from '../lib/types'
import { CATEGORY_LABELS } from '../lib/types'

const SCHEDULE = [
  { day: '週一、三、五', task: '技術文章或論文段落（15 分）' },
  { day: '週二、四', task: '新聞一篇＋1 分鐘口說摘要（15 分）' },
  { day: '每天', task: '單字複習＋新字（10 分）、語音對話一個情境（5 分）' },
  { day: '週末', task: '寫作一篇 200–300 字，交給 AI 老師批改（45 分）' },
]

export default function Today() {
  const store = useStore()
  const { settings } = useSession()
  const [words, setWords] = useState<Word[] | null>(null)
  const [articles, setArticles] = useState<Article[]>([])
  const [streak, setStreak] = useState(0)
  const [reviewedToday, setReviewedToday] = useState(0)
  const [error, setError] = useState('')

  useEffect(() => {
    const since = new Date()
    since.setDate(since.getDate() - 400)
    Promise.all([store.listWords(), store.listArticles(), store.listReviewLogs(since.toISOString())])
      .then(([w, a, logs]) => {
        setWords(w)
        setArticles(a)
        setStreak(streakDays(logs.map((l) => l.reviewAt)))
        const today = startOfToday().toISOString()
        setReviewedToday(logs.filter((l) => l.reviewAt >= today).length)
      })
      .catch((e) => setError(String(e.message ?? e)))
  }, [store])

  if (error) return <p className="error">{error}</p>
  if (!words) return <p className="muted">載入中…</p>

  const plan = dailyPlan(words, settings)
  const todo = plan.due.length + plan.fresh.length
  const addedToday = words.filter((w) => isToday(w.createdAt)).length
  const lastArticle = articles.find((a) => a.lastReadAt) ?? articles[0]
  const greeting = settings.displayName ? `Hi, ${settings.displayName}` : 'Hi there'

  return (
    <div className="page">
      <h1>{greeting} 👋</h1>
      <p className="muted">
        {new Date().toLocaleDateString('zh-TW', { month: 'long', day: 'numeric', weekday: 'long' })}
      </p>

      <section className="stats">
        <div className="stat">
          <b>{streak}</b>
          <span>連續天數</span>
        </div>
        <div className="stat">
          <b>{reviewedToday}</b>
          <span>今日已複習</span>
        </div>
        <div className="stat">
          <b>{words.length}</b>
          <span>單字總數</span>
        </div>
        <div className="stat">
          <b>{addedToday}</b>
          <span>今日新增</span>
        </div>
      </section>

      <section className="card hero">
        <h2>每日單字</h2>
        {todo > 0 ? (
          <>
            <p>
              待複習 <b>{plan.due.length}</b> 個，今日新字 <b>{plan.fresh.length}</b> 個
            </p>
            <Link to="/review" className="btn primary big">
              開始複習
            </Link>
          </>
        ) : words.length === 0 ? (
          <p>
            單字本還是空的。到 <Link to="/reader">閱讀</Link> 貼一篇文章，點不熟的字加入單字本吧。
          </p>
        ) : (
          <p>🎉 今天的單字都完成了！{plan.newRemaining > 0 && '可以從閱讀中再加入一些新字。'}</p>
        )}
      </section>

      <section className="card">
        <h2>閱讀</h2>
        {lastArticle ? (
          <p>
            繼續閱讀：
            <Link to={`/reader/${lastArticle.id}`}>{lastArticle.title}</Link>
            <span className="chip">{CATEGORY_LABELS[lastArticle.category]}</span>
          </p>
        ) : (
          <p className="muted">還沒有文章。</p>
        )}
        <Link to="/reader" className="btn">
          前往閱讀
        </Link>
      </section>

      <section className="card">
        <h2>建議學習節奏（每天約 30 分鐘）</h2>
        <ul className="schedule">
          {SCHEDULE.map((s) => (
            <li key={s.day}>
              <b>{s.day}</b>
              <span>{s.task}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
