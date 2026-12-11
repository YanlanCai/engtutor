import type { SupabaseClient } from '@supabase/supabase-js'
import { DEFAULT_SETTINGS } from './types'
import type { Article, ArticleCategory, NewWord, ReviewLogEntry, Settings, Store, Word } from './types'

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>

const wordFromRow = (r: Row): Word => ({
  id: r.id,
  word: r.word,
  phonetic: r.phonetic ?? '',
  audio: r.audio ?? '',
  senses: r.senses ?? [],
  zh: r.zh ?? '',
  note: r.note ?? '',
  context: r.context ?? '',
  source: r.source ?? '',
  articleId: r.article_id ?? null,
  tags: r.tags ?? [],
  srs: r.srs,
  due: r.due,
  state: r.state,
  introducedAt: r.introduced_at ?? null,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
})

const wordToRow = (w: Partial<NewWord>): Row => {
  const map: Record<string, string> = { articleId: 'article_id', introducedAt: 'introduced_at' }
  const row: Row = {}
  for (const [k, v] of Object.entries(w)) if (v !== undefined) row[map[k] ?? k] = v
  return row
}

const articleFromRow = (r: Row): Article => ({
  id: r.id,
  title: r.title,
  url: r.url ?? '',
  category: (r.category ?? 'tech') as ArticleCategory,
  content: r.content,
  createdAt: r.created_at,
  lastReadAt: r.last_read_at ?? null,
})

/** 雲端模式：資料存在 Supabase，RLS 保證每位使用者只看得到自己的資料。 */
export class SupabaseStore implements Store {
  readonly mode = 'cloud' as const

  private sb: SupabaseClient
  private userId: string

  constructor(sb: SupabaseClient, userId: string) {
    this.sb = sb
    this.userId = userId
  }

  private check<T>(res: { data: T; error: { message: string } | null }): T {
    if (res.error) throw new Error(res.error.message)
    return res.data
  }

  async getSettings(): Promise<Settings> {
    const data = this.check(
      await this.sb.from('profiles').select('display_name, settings').eq('id', this.userId).maybeSingle(),
    )
    return { ...DEFAULT_SETTINGS, ...(data?.settings ?? {}), displayName: data?.display_name ?? '' }
  }

  async saveSettings(s: Settings) {
    const { displayName, ...settings } = s
    this.check(
      await this.sb.from('profiles').upsert({ id: this.userId, display_name: displayName, settings }),
    )
  }

  async listWords(): Promise<Word[]> {
    const pageSize = 1000
    const all: Row[] = []
    for (let from = 0; ; from += pageSize) {
      const data = this.check(
        await this.sb
          .from('words')
          .select('*')
          .order('created_at', { ascending: false })
          .range(from, from + pageSize - 1),
      ) as Row[]
      all.push(...data)
      if (data.length < pageSize) break
    }
    return all.map(wordFromRow)
  }

  async addWord(w: NewWord): Promise<Word> {
    const res = await this.sb.from('words').insert(wordToRow(w)).select().single()
    if (res.error?.code === '23505') throw new Error(`「${w.word}」已在單字本中`)
    return wordFromRow(this.check(res))
  }

  async updateWord(id: string, patch: Partial<NewWord>) {
    this.check(await this.sb.from('words').update(wordToRow(patch)).eq('id', id))
  }

  async deleteWord(id: string) {
    this.check(await this.sb.from('words').delete().eq('id', id))
  }

  async addReviewLog(log: Omit<ReviewLogEntry, 'id'>) {
    this.check(
      await this.sb.from('review_logs').insert({
        word_id: log.wordId,
        rating: log.rating,
        state: log.state,
        scheduled_days: log.scheduledDays,
        review_at: log.reviewAt,
      }),
    )
  }

  async listReviewLogs(sinceIso: string): Promise<ReviewLogEntry[]> {
    const data = this.check(
      await this.sb
        .from('review_logs')
        .select('*')
        .gte('review_at', sinceIso)
        .order('review_at', { ascending: true })
        .limit(10000),
    ) as Row[]
    return data.map((r) => ({
      id: r.id,
      wordId: r.word_id,
      rating: r.rating,
      state: r.state,
      scheduledDays: r.scheduled_days,
      reviewAt: r.review_at,
    }))
  }

  async listArticles(): Promise<Article[]> {
    const data = this.check(
      await this.sb.from('articles').select('*').order('created_at', { ascending: false }),
    ) as Row[]
    return data.map(articleFromRow)
  }

  async getArticle(id: string) {
    const data = this.check(await this.sb.from('articles').select('*').eq('id', id).maybeSingle())
    return data ? articleFromRow(data) : null
  }

  async saveArticle(a: Omit<Article, 'id' | 'createdAt' | 'lastReadAt'> & { id?: string }) {
    const row = { title: a.title, url: a.url, category: a.category, content: a.content }
    const res = a.id
      ? await this.sb.from('articles').update(row).eq('id', a.id).select().single()
      : await this.sb.from('articles').insert(row).select().single()
    return articleFromRow(this.check(res))
  }

  async touchArticle(id: string) {
    this.check(
      await this.sb.from('articles').update({ last_read_at: new Date().toISOString() }).eq('id', id),
    )
  }

  async deleteArticle(id: string) {
    this.check(await this.sb.from('articles').delete().eq('id', id))
  }
}
