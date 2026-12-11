import type { Sense } from './types'

/** 免費英英字典：https://dictionaryapi.dev（不需金鑰）。 */
const API = 'https://api.dictionaryapi.dev/api/v2/entries/en/'

export interface LookupResult {
  word: string
  phonetic: string
  audio: string
  senses: Sense[]
}

const cache = new Map<string, LookupResult | null>()

/** 簡易詞形還原：查不到時依序嘗試去掉字尾。 */
export function candidates(raw: string): string[] {
  const w = raw.toLowerCase().replace(/[’]/g, "'").replace(/'s$/, '')
  const out = [w]
  const add = (s: string) => {
    if (s.length > 1 && !out.includes(s)) out.push(s)
  }
  if (w.includes(' ')) return out
  if (w.endsWith('ies')) add(w.slice(0, -3) + 'y')
  if (w.endsWith('ied')) add(w.slice(0, -3) + 'y')
  if (w.endsWith('es')) add(w.slice(0, -2))
  if (w.endsWith('s') && !w.endsWith('ss')) add(w.slice(0, -1))
  if (w.endsWith('ing')) {
    const stem = w.slice(0, -3)
    add(stem)
    add(stem + 'e')
    if (/(.)\1$/.test(stem)) add(stem.slice(0, -1))
  }
  if (w.endsWith('ed')) {
    const stem = w.slice(0, -2)
    add(stem)
    add(w.slice(0, -1))
    if (/(.)\1$/.test(stem)) add(stem.slice(0, -1))
  }
  if (w.endsWith('ly')) add(w.slice(0, -2))
  if (w.endsWith('er')) add(w.slice(0, -2))
  if (w.endsWith('est')) add(w.slice(0, -3))
  return out
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function parse(data: any[], accent: string): LookupResult {
  const first = data[0]
  const phonetics: any[] = data.flatMap((e) => e.phonetics ?? [])
  const phonetic = first.phonetic || phonetics.find((p) => p.text)?.text || ''
  const suffix = accent === 'en-GB' ? '-uk.mp3' : '-us.mp3'
  const audios = phonetics.map((p) => p.audio).filter(Boolean) as string[]
  const audio = audios.find((a) => a.endsWith(suffix)) ?? audios[0] ?? ''

  const byPos = new Map<string, Sense>()
  for (const entry of data) {
    for (const m of entry.meanings ?? []) {
      const sense: Sense = byPos.get(m.partOfSpeech) ?? { pos: m.partOfSpeech, definitions: [], synonyms: [] }
      for (const d of m.definitions ?? []) {
        if (sense.definitions.length < 4) sense.definitions.push({ text: d.definition, example: d.example })
      }
      for (const s of m.synonyms ?? []) {
        if (sense.synonyms!.length < 6 && !sense.synonyms!.includes(s)) sense.synonyms!.push(s)
      }
      byPos.set(m.partOfSpeech, sense)
    }
  }
  return { word: first.word, phonetic, audio, senses: [...byPos.values()] }
}

export async function lookup(raw: string, accent = 'en-US'): Promise<LookupResult | null> {
  const key = raw.toLowerCase()
  if (cache.has(key)) return cache.get(key)!
  for (const cand of candidates(raw)) {
    const res = await fetch(API + encodeURIComponent(cand))
    if (res.status === 404) continue
    if (!res.ok) throw new Error(`字典服務暫時無法使用（${res.status}）`)
    const result = parse(await res.json(), accent)
    cache.set(key, result)
    return result
  }
  cache.set(key, null)
  return null
}

const slug = (w: string) => encodeURIComponent(w.trim().toLowerCase().replace(/\s+/g, '-'))

/** 字典連結：依序 Cambridge →（查不到時）dictionary.com → Longman → Google。 */
export const dictionaryLinks = (word: string) => [
  { label: 'Cambridge 英漢', url: `https://dictionary.cambridge.org/dictionary/english-chinese-traditional/${slug(word)}` },
  { label: 'dictionary.com', url: `https://www.dictionary.com/browse/${slug(word)}` },
  { label: 'Longman', url: `https://www.ldoceonline.com/dictionary/${slug(word)}` },
  { label: 'Google', url: `https://www.google.com/search?q=${encodeURIComponent('define ' + word.trim())}` },
]

/** 發音學習：真人影片發音。 */
export const pronunciationLinks = (word: string) => [
  { label: 'YouGlish 真人發音', url: `https://youglish.com/pronounce/${encodeURIComponent(word.trim())}/english/us` },
]
