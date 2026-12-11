/** 各 AI 功能的提示詞與結果解析（依使用者的閱讀學習規格設計）。 */
import { dictionaryLinks } from '../dictionary'

const LEARNER =
  'The learner is a Taiwanese software developer (native Mandarin) improving English READING: technical articles, papers and news. ' +
  'Explain in Traditional Chinese (繁體中文, Taiwan usage); keep all English examples in English.'

// ── 單字講解 ──────────────────────────────────────────

export interface WordExplanation {
  word: string
  level: string
  pos: string
  ipaUs: string
  ipaUk: string
  zh: string
  definition: string
  explanation: string
  pronunciation: { syllables: string; stress: string; tips: string; mistakes: string; soundsLike: string }
  collocations: { phrase: string; zh: string; example: string }[]
  examples: string[]
  wordFamily: string
  confusables: string
  note: string
}

const WORD_SCHEMA = `{
  "word": "headword (lemma)",
  "level": "CEFR level: A1|A2|B1|B2|C1|C2",
  "pos": "part of speech in this context",
  "ipaUs": "/US IPA/",
  "ipaUk": "/UK IPA/",
  "zh": "中文意思（在這個語境下，精簡）",
  "definition": "one simple English definition for this sense",
  "explanation": "中文說明：在這句裡的用法、語氣/語域（正式/中性/口語），1-3 句",
  "pronunciation": {
    "syllables": "音節切分，如 i·dem·PO·tent（重音音節大寫）",
    "stress": "重音位置說明",
    "tips": "逐步發音教學：每個關鍵音怎麼發（嘴型、舌位、長短音），給中文母語者",
    "mistakes": "台灣人常見的錯誤唸法與如何修正",
    "soundsLike": "易混淆或押韻的字，幫助記憶發音"
  },
  "collocations": [{ "phrase": "常用搭配", "zh": "中文", "example": "English example" }],
  "examples": ["natural example (tech/work)", "natural example (daily life/news)"],
  "wordFamily": "字根字首與詞族，如 idem(相同)+potent；idempotency (n.)",
  "confusables": "易混淆字與差別（沒有就空字串）",
  "note": "給單字卡的一行記憶筆記"
}`

export function wordPromptForApi(word: string, context: string) {
  return {
    system: `You are an expert English reading tutor and lexicographer. ${LEARNER}
Reply with ONE JSON object only (no markdown fence, no extra text) that matches this shape:
${WORD_SCHEMA}
Give 2-4 collocations. Be accurate; if unsure about a pronunciation detail, say so in "tips".`,
    user: `Word or phrase: ${word}\nSentence where I met it: ${context || '(none)'}`,
    light: true,
  }
}

export function wordPromptForManual(word: string, context: string) {
  const links = dictionaryLinks(word)
    .map((l) => `- ${l.label}: ${l.url}`)
    .join('\n')
  return `請當我的英文閱讀老師，講解這個單字／片語。${LEARNER}

單字：${word}
原句：${context || '（無）'}

請依序提供：
1. 這個語境下的中文意思、詞性、CEFR 等級（B1/B2/C1/C2）、英文簡明定義
2. 發音教學：美式與英式 IPA、音節切分與重音、每個關鍵音怎麼發（嘴型、舌位、長短音）、台灣人常見錯誤唸法與修正、易混淆或押韻的字
3. 常用搭配（2–4 組，附中文與例句）
4. 兩個自然例句（一個技術／工作情境，一個新聞或生活情境）
5. 字根字首與詞族、易混淆字
6. 字典連結：優先 Cambridge；若 Cambridge 查不到，改用 dictionary.com、Longman，最後用 Google：
${links}

最後請附上這段 JSON（放在 \`\`\`json 程式碼區塊中，方便我匯入單字卡）：
{"type":"engtutor.words","words":[${WORD_SCHEMA.replace(/\s+/g, ' ')}]}`
}

// ── 段落精讀（閱讀能力提升）────────────────────────────

const READ_SPEC = `請幫我精讀這段英文，目標是提升英文閱讀能力。${LEARNER}

請依以下結構回答（使用 Markdown 標題與條列，不要使用表格）：

## 1. 段落大意
3 行以內的中文摘要，以及全段的通順中文翻譯。

## 2. 句子結構分析
挑出結構最複雜的 2–4 句，逐句：
- 原句
- 主幹（主詞＋動詞＋受詞／補語）
- 修飾成分與子句（關係子句、分詞構句、同位語、插入語…），說明各自修飾誰
- 連接詞與邏輯關係（因果、讓步、對比…）
- 直譯 → 意譯

## 3. 文法講解（B2／C1／C2）
挑出段落中屬於 B2、C1、C2 程度的文法點，每點標示等級，說明規則、在原句中的作用，再給一個自己的例句。

## 4. 常用搭配
列出段落中值得學的搭配（動詞＋名詞、形容詞＋名詞、介系詞片語、片語動詞等），附中文與一個新例句。

## 5. 單字講解（B1–C2）
跳過 A1–A2 基礎字。每個字提供：
- 單字、CEFR 等級、詞性、美式 IPA
- 在本文中的中文意思、英文簡明定義、一個新例句
- 字典連結：優先 Cambridge（https://dictionary.cambridge.org/dictionary/english-chinese-traditional/單字）；若 Cambridge 查不到，依序改用 dictionary.com（https://www.dictionary.com/browse/單字）、Longman（https://www.ldoceonline.com/dictionary/單字）、Google（https://www.google.com/search?q=define+單字）
- 發音教學：音節切分與重音（重音音節大寫）、關鍵音的發音方法、台灣人常見錯誤唸法與修正

## 6. 理解檢核
3 題理解問題（答案放在最後，標題為「參考答案」）。

最後附上本段所有講解過的單字，放在 \`\`\`json 程式碼區塊中，格式為：
{"type":"engtutor.words","words":[{"word":"","level":"","pos":"","ipaUs":"","zh":"","definition":"","context":"原句","note":""}]}`

export function readPrompt(text: string, title: string) {
  return {
    system: `You are an expert English reading tutor. Follow the user's requested structure exactly. Use Markdown headings and bullet lists only (no tables).`,
    user: `${READ_SPEC}\n\n文章：${title}\n\n段落：\n"""\n${text}\n"""`,
  }
}

export function readPromptForManual(text: string, title: string) {
  return `${READ_SPEC}\n\n文章：${title}\n\n段落：\n"""\n${text}\n"""`
}

// ── 結果解析 ─────────────────────────────────────────

/** 從 AI 回覆中取出 JSON（支援 ```json 區塊或純 JSON）。 */
export function extractJson(text: string): unknown[] {
  const out: unknown[] = []
  const blocks = [...text.matchAll(/```(?:json)?\s*([\s\S]*?)```/g)].map((m) => m[1])
  if (!blocks.length) blocks.push(text)
  for (const b of blocks) {
    const start = b.indexOf('{')
    const end = b.lastIndexOf('}')
    if (start < 0 || end <= start) continue
    try {
      out.push(JSON.parse(b.slice(start, end + 1)))
    } catch {
      /* 非 JSON 區塊 */
    }
  }
  return out
}

export interface ImportedWord {
  word: string
  level?: string
  pos?: string
  ipaUs?: string
  phonetic?: string
  zh?: string
  definition?: string
  context?: string
  note?: string
  examples?: string[]
  collocations?: (string | { phrase: string; zh?: string })[]
  tags?: string[]
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export function parseWords(text: string): ImportedWord[] {
  const words: ImportedWord[] = []
  for (const j of extractJson(text) as any[]) {
    if (Array.isArray(j?.words)) words.push(...j.words)
    else if (j?.word) words.push(j)
  }
  return words.filter((w) => typeof w.word === 'string' && w.word.trim())
}

export function parseWordExplanation(text: string): WordExplanation | null {
  const j = extractJson(text)[0] as any
  const w = Array.isArray(j?.words) ? j.words[0] : j
  if (!w?.word) return null
  return {
    word: w.word,
    level: w.level ?? '',
    pos: w.pos ?? '',
    ipaUs: w.ipaUs ?? w.phonetic ?? '',
    ipaUk: w.ipaUk ?? '',
    zh: w.zh ?? '',
    definition: w.definition ?? '',
    explanation: w.explanation ?? '',
    pronunciation: {
      syllables: w.pronunciation?.syllables ?? '',
      stress: w.pronunciation?.stress ?? '',
      tips: w.pronunciation?.tips ?? '',
      mistakes: w.pronunciation?.mistakes ?? '',
      soundsLike: w.pronunciation?.soundsLike ?? '',
    },
    collocations: (w.collocations ?? []).map((c: any) =>
      typeof c === 'string' ? { phrase: c, zh: '', example: '' } : { phrase: c.phrase ?? '', zh: c.zh ?? '', example: c.example ?? '' },
    ),
    examples: w.examples ?? [],
    wordFamily: w.wordFamily ?? '',
    confusables: w.confusables ?? '',
    note: w.note ?? '',
  }
}

/** 組成單字卡的筆記欄。 */
export function noteFromExplanation(e: WordExplanation): string {
  const parts = [
    e.level && `[${e.level}]`,
    e.note,
    e.pronunciation.syllables && `發音：${e.pronunciation.syllables}`,
    e.collocations.length && `搭配：${e.collocations.map((c) => c.phrase).join('; ')}`,
  ].filter(Boolean)
  return parts.join('\n')
}
