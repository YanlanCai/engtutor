import { DEFAULT_SETTINGS } from './types'
import type { Article, NewWord, ReviewLogEntry, Settings, Store, Word } from './types'

/** 本機模式：資料只存在這台裝置的 localStorage（未設定 Supabase 時使用）。 */
export class LocalStore implements Store {
  readonly mode = 'local' as const
  private prefix: string

  constructor(profile = 'default') {
    this.prefix = `engtutor:${profile}:`
  }

  private read<T>(key: string, fallback: T): T {
    try {
      const raw = localStorage.getItem(this.prefix + key)
      return raw ? (JSON.parse(raw) as T) : fallback
    } catch {
      return fallback
    }
  }

  private write(key: string, value: unknown) {
    localStorage.setItem(this.prefix + key, JSON.stringify(value))
  }

  async getSettings(): Promise<Settings> {
    return { ...DEFAULT_SETTINGS, ...this.read<Partial<Settings>>('settings', {}) }
  }

  async saveSettings(s: Settings) {
    this.write('settings', s)
  }

  async listWords(): Promise<Word[]> {
    return this.read<Word[]>('words', []).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }

  async addWord(w: NewWord): Promise<Word> {
    const words = this.read<Word[]>('words', [])
    if (words.some((x) => x.word === w.word)) throw new Error(`「${w.word}」已在單字本中`)
    const now = new Date().toISOString()
    const word: Word = { ...w, id: crypto.randomUUID(), createdAt: now, updatedAt: now }
    words.push(word)
    this.write('words', words)
    return word
  }

  async updateWord(id: string, patch: Partial<NewWord>) {
    const words = this.read<Word[]>('words', [])
    const i = words.findIndex((x) => x.id === id)
    if (i < 0) return
    words[i] = { ...words[i], ...patch, updatedAt: new Date().toISOString() }
    this.write('words', words)
  }

  async deleteWord(id: string) {
    this.write('words', this.read<Word[]>('words', []).filter((x) => x.id !== id))
    this.write('logs', this.read<ReviewLogEntry[]>('logs', []).filter((x) => x.wordId !== id))
  }

  async addReviewLog(log: Omit<ReviewLogEntry, 'id'>) {
    const logs = this.read<ReviewLogEntry[]>('logs', [])
    logs.push({ ...log, id: crypto.randomUUID() })
    this.write('logs', logs)
  }

  async listReviewLogs(sinceIso: string) {
    return this.read<ReviewLogEntry[]>('logs', []).filter((l) => l.reviewAt >= sinceIso)
  }

  async listArticles(): Promise<Article[]> {
    return this.read<Article[]>('articles', []).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }

  async getArticle(id: string) {
    return this.read<Article[]>('articles', []).find((a) => a.id === id) ?? null
  }

  async saveArticle(a: Omit<Article, 'id' | 'createdAt' | 'lastReadAt'> & { id?: string }) {
    const list = this.read<Article[]>('articles', [])
    const i = a.id ? list.findIndex((x) => x.id === a.id) : -1
    let saved: Article
    if (i >= 0) {
      saved = { ...list[i], ...a, id: list[i].id }
      list[i] = saved
    } else {
      saved = { ...a, id: crypto.randomUUID(), createdAt: new Date().toISOString(), lastReadAt: null }
      list.push(saved)
    }
    this.write('articles', list)
    return saved
  }

  async touchArticle(id: string) {
    const list = this.read<Article[]>('articles', [])
    const a = list.find((x) => x.id === id)
    if (a) {
      a.lastReadAt = new Date().toISOString()
      this.write('articles', list)
    }
  }

  async deleteArticle(id: string) {
    this.write('articles', this.read<Article[]>('articles', []).filter((x) => x.id !== id))
  }
}
