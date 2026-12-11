export interface SrsCard {
  due: string
  stability: number
  difficulty: number
  scheduled_days: number
  learning_steps: number
  reps: number
  lapses: number
  state: number
  last_review?: string | null
}

export interface Sense {
  pos: string
  definitions: { text: string; example?: string }[]
  synonyms?: string[]
}

export interface Word {
  id: string
  word: string
  phonetic: string
  audio: string
  senses: Sense[]
  zh: string
  note: string
  context: string
  source: string
  articleId: string | null
  tags: string[]
  srs: SrsCard
  due: string
  state: number
  introducedAt: string | null
  createdAt: string
  updatedAt: string
}

export type NewWord = Omit<Word, 'id' | 'createdAt' | 'updatedAt'>

export interface ReviewLogEntry {
  id: string
  wordId: string
  rating: number
  state: number
  scheduledDays: number
  reviewAt: string
}

export type ArticleCategory = 'tech' | 'paper' | 'news' | 'life'

export const CATEGORY_LABELS: Record<ArticleCategory, string> = {
  tech: '技術文章',
  paper: '論文',
  news: '新聞',
  life: '生活',
}

export interface Article {
  id: string
  title: string
  url: string
  category: ArticleCategory
  content: string
  createdAt: string
  lastReadAt: string | null
}

export interface Settings {
  displayName: string
  dailyNew: number
  dailyReviewMax: number
  accent: 'en-US' | 'en-GB'
  speechRate: number
  readerFontSize: number
}

export const DEFAULT_SETTINGS: Settings = {
  displayName: '',
  dailyNew: 8,
  dailyReviewMax: 120,
  accent: 'en-US',
  speechRate: 0.95,
  readerFontSize: 18,
}

export interface Store {
  readonly mode: 'local' | 'cloud'
  getSettings(): Promise<Settings>
  saveSettings(s: Settings): Promise<void>

  listWords(): Promise<Word[]>
  addWord(w: NewWord): Promise<Word>
  updateWord(id: string, patch: Partial<NewWord>): Promise<void>
  deleteWord(id: string): Promise<void>

  addReviewLog(log: Omit<ReviewLogEntry, 'id'>): Promise<void>
  listReviewLogs(sinceIso: string): Promise<ReviewLogEntry[]>

  listArticles(): Promise<Article[]>
  getArticle(id: string): Promise<Article | null>
  saveArticle(a: Omit<Article, 'id' | 'createdAt' | 'lastReadAt'> & { id?: string }): Promise<Article>
  touchArticle(id: string): Promise<void>
  deleteArticle(id: string): Promise<void>
}
