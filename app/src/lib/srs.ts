import { createEmptyCard, fsrs, Rating } from 'ts-fsrs'
import type { Card, Grade } from 'ts-fsrs'
import type { Settings, SrsCard, Word } from './types'

export { Rating }
export type { Grade }

const scheduler = fsrs({ enable_fuzz: true, request_retention: 0.9 })

export const STATE_LABELS = ['新字', '學習中', '複習', '重新學習']

function toCard(s: SrsCard): Card {
  return {
    ...s,
    due: new Date(s.due),
    last_review: s.last_review ? new Date(s.last_review) : undefined,
  } as Card
}

function fromCard(c: Card): SrsCard {
  return {
    due: c.due.toISOString(),
    stability: c.stability,
    difficulty: c.difficulty,
    scheduled_days: c.scheduled_days,
    learning_steps: c.learning_steps,
    reps: c.reps,
    lapses: c.lapses,
    state: c.state,
    last_review: c.last_review ? c.last_review.toISOString() : null,
  }
}

export function newSrs(now = new Date()): SrsCard {
  return fromCard(createEmptyCard(now))
}

export const GRADES: { grade: Grade; label: string; key: string; cls: string }[] = [
  { grade: Rating.Again, label: '忘記', key: '1', cls: 'again' },
  { grade: Rating.Hard, label: '困難', key: '2', cls: 'hard' },
  { grade: Rating.Good, label: '記得', key: '3', cls: 'good' },
  { grade: Rating.Easy, label: '簡單', key: '4', cls: 'easy' },
]

export function grade(s: SrsCard, g: Grade, now = new Date()) {
  const { card, log } = scheduler.next(toCard(s), now, g)
  return { srs: fromCard(card), scheduledDays: log.scheduled_days }
}

/** 每個評分按鈕下方顯示的「下次複習」間隔。 */
export function previewIntervals(s: SrsCard, now = new Date()): Record<number, string> {
  const out: Record<number, string> = {}
  for (const { grade: g } of GRADES) {
    out[g] = formatInterval(scheduler.next(toCard(s), now, g).card.due, now)
  }
  return out
}

export function formatInterval(due: Date | string, now = new Date()): string {
  const ms = new Date(due).getTime() - now.getTime()
  const min = Math.max(1, Math.round(ms / 60000))
  if (min < 60) return `${min} 分`
  const hr = Math.round(min / 60)
  if (hr < 24) return `${hr} 小時`
  const day = Math.round(hr / 24)
  if (day < 31) return `${day} 天`
  const mon = Math.round(day / 30)
  if (mon < 12) return `${mon} 個月`
  return `${(day / 365).toFixed(1)} 年`
}

export function startOfToday(now = new Date()) {
  const d = new Date(now)
  d.setHours(0, 0, 0, 0)
  return d
}

export function isToday(iso: string | null | undefined, now = new Date()) {
  return !!iso && new Date(iso) >= startOfToday(now)
}

/** 學習中的卡片若在這段時間內到期，本次練習中就繼續出現。 */
export const LEARN_AHEAD_MS = 20 * 60 * 1000

export interface DailyPlan {
  due: Word[]
  fresh: Word[]
  introducedToday: number
  newRemaining: number
}

export function dailyPlan(words: Word[], settings: Settings, now = new Date()): DailyPlan {
  const horizon = now.getTime() + LEARN_AHEAD_MS
  const due = words
    .filter((w) => w.state !== 0 && new Date(w.due).getTime() <= horizon)
    .sort((a, b) => a.due.localeCompare(b.due))
    .slice(0, settings.dailyReviewMax)
  const introducedToday = words.filter((w) => isToday(w.introducedAt, now)).length
  const newRemaining = Math.max(0, settings.dailyNew - introducedToday)
  const fresh = words
    .filter((w) => w.state === 0)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .slice(0, newRemaining)
  return { due, fresh, introducedToday, newRemaining }
}

/** 複習與新字交錯：每 4 張複習穿插 1 張新字。 */
export function buildQueue(plan: DailyPlan): Word[] {
  const q: Word[] = []
  const due = [...plan.due]
  const fresh = [...plan.fresh]
  while (due.length || fresh.length) {
    q.push(...due.splice(0, 4))
    if (fresh.length) q.push(fresh.shift()!)
  }
  return q
}

/** 連續學習天數（依複習紀錄的日期計算）。 */
export function streakDays(reviewDates: string[], now = new Date()): number {
  const days = new Set(reviewDates.map((d) => startOfToday(new Date(d)).getTime()))
  let streak = 0
  const cursor = startOfToday(now)
  if (!days.has(cursor.getTime())) cursor.setDate(cursor.getDate() - 1)
  while (days.has(cursor.getTime())) {
    streak++
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak
}
