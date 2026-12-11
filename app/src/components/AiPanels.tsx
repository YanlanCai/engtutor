import { useState } from 'react'
import { openManual } from '../lib/ai/client'
import { AUTO, inRotation, isApi, useAi } from '../lib/ai/context'
import type { RunResult } from '../lib/ai/context'
import {
  parseWordExplanation,
  parseWords,
  readPrompt,
  readPromptForManual,
  wordPromptForApi,
  wordPromptForManual,
} from '../lib/ai/tasks'
import type { ImportedWord, WordExplanation } from '../lib/ai/tasks'
import { useSession } from '../lib/session'
import { speak } from '../lib/speech'
import Markdown from './Markdown'

/** 目前使用的 AI（附切換連結）。 */
/** 就地切換 AI 帳號：不離開目前畫面。 */
export function AiSwitcher() {
  const ai = useAi()
  const pool = ai.connections.filter(inRotation)
  const ready = pool.filter((c) => ai.availability(c).ok).length
  return (
    <span className="ai-switch small">
      <span className="muted">AI：</span>
      <select value={ai.activeId} onChange={(e) => ai.setActive(e.target.value)} aria-label="切換 AI 帳號">
        <option value={AUTO}>
          ⚡ 自動輪替（{ready}/{pool.length} 可用）
        </option>
        {ai.connections.map((c) => {
          const a = ai.availability(c)
          return (
            <option key={c.id} value={c.id}>
              {c.name}
              {isApi(c) ? (a.ok ? '' : `（${a.reason}）`) : '（手動）'}
            </option>
          )
        })}
      </select>
      <ManageLink label="⚙️" />
    </span>
  )
}

/** 在新分頁開啟帳號管理，目前畫面保持不動。 */
function ManageLink({ label }: { label: string }) {
  return (
    <a href="#/ai" target="_blank" rel="noreferrer" title="在新分頁管理 AI 帳號">
      {label}
    </a>
  )
}

/** 顯示這次由哪個帳號回答，以及自動輪替時略過了哪些帳號。 */
function AnsweredBy({ r }: { r: RunResult }) {
  return (
    <p className="muted small answered">
      由 <b>{r.conn.name}</b>（{r.conn.model}）回答
      {r.inputTokens + r.outputTokens > 0 && `・${r.inputTokens + r.outputTokens} tokens`}
      {r.skipped.length > 0 && (
        <span title={r.skipped.map((s) => `${s.conn.name}：${s.error}`).join('\n')}>
          ・已略過 {r.skipped.map((s) => s.conn.name).join('、')}
        </span>
      )}
    </p>
  )
}

/** 手動模式：貼回 AI 回覆。 */
function PasteBack({ onParsed, hint }: { onParsed(text: string): void; hint: string }) {
  const [text, setText] = useState('')
  return (
    <div className="form">
      <label>
        {hint}
        <textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder="把 AI 的完整回覆貼在這裡" />
      </label>
      <button className="btn" disabled={!text.trim()} onClick={() => onParsed(text)}>
        解析回覆
      </button>
    </div>
  )
}

// ── 單字 AI 講解 ─────────────────────────────────────

export function AiWordPanel({
  word,
  context,
  onApply,
}: {
  word: string
  context: string
  onApply(e: WordExplanation): void
}) {
  const ai = useAi()
  const manual = ai.manualActive
  const { settings } = useSession()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<WordExplanation | null>(null)
  const [meta, setMeta] = useState<RunResult | null>(null)
  const [opened, setOpened] = useState(false)

  if (!ai.hasAny)
    return (
      <p className="muted small">
        🤖 想要 AI 講解（等級、發音教學、搭配）？先到 <ManageLink label="AI 帳號（新分頁）" /> 新增一個免費帳號。
      </p>
    )

  async function run() {
    setError('')
    if (manual) {
      setResult(null)
      setMeta(null)
      const { copied } = await openManual(manual, wordPromptForManual(word, context))
      setOpened(true)
      if (!copied) setError('無法自動複製到剪貼簿，請改用 API 帳號，或允許剪貼簿權限。')
      return
    }
    setBusy(true)
    try {
      const r = await ai.run({ ...wordPromptForApi(word, context), task: 'word' })
      setMeta(r)
      const parsed = parseWordExplanation(r.text)
      if (!parsed) throw new Error(`${r.conn.name} 的回覆格式無法解析，請再試一次或換一個模型。`)
      setResult(parsed)
      onApply(parsed)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  function fromPaste(text: string) {
    const parsed = parseWordExplanation(text)
    if (!parsed) {
      setError('找不到 JSON 區塊。請確認貼上的是 AI 的完整回覆。')
      return
    }
    setError('')
    setResult(parsed)
    onApply(parsed)
  }

  return (
    <div className="ai-panel">
      <div className="row wrap" style={{ justifyContent: 'space-between' }}>
        <button className="btn ai-btn" disabled={busy} onClick={run}>
          {busy ? 'AI 講解中…' : manual ? `🤖 複製提示詞並開啟 ${manual.name}` : '🤖 AI 講解（等級・發音・搭配）'}
        </button>
        <AiSwitcher />
      </div>
      {error && <p className="error small pre">{error}</p>}
      {meta && <AnsweredBy r={meta} />}
      {opened && !result && <PasteBack hint="AI 回覆後，把整段回覆貼回來：" onParsed={fromPaste} />}
      {result && (
        <div className="ai-result">
          <div className="row wrap">
            {result.level && <span className="chip">{result.level}</span>}
            {result.pos && <i className="muted">{result.pos}</i>}
            <b>{result.zh}</b>
          </div>
          {result.definition && <p className="small">{result.definition}</p>}
          {result.explanation && <p className="small">{result.explanation}</p>}

          <div className="pron">
            <div className="label">🗣️ 發音教學</div>
            <div className="row wrap small">
              {result.ipaUs && <span>🇺🇸 {result.ipaUs}</span>}
              {result.ipaUk && <span>🇬🇧 {result.ipaUk}</span>}
              <button className="link-btn" onClick={() => speak(result.word, { accent: 'en-US', rate: settings.speechRate })}>
                🔊 美式
              </button>
              <button className="link-btn" onClick={() => speak(result.word, { accent: 'en-GB', rate: settings.speechRate })}>
                🔊 英式
              </button>
              <button className="link-btn" onClick={() => speak(result.word, { accent: settings.accent, rate: 0.6 })}>
                🐢 慢速
              </button>
            </div>
            {result.pronunciation.syllables && (
              <p className="small">
                <b>音節：</b>
                {result.pronunciation.syllables}
                {result.pronunciation.stress && `（${result.pronunciation.stress}）`}
              </p>
            )}
            {result.pronunciation.tips && (
              <p className="small">
                <b>怎麼發：</b>
                {result.pronunciation.tips}
              </p>
            )}
            {result.pronunciation.mistakes && (
              <p className="small">
                <b>常見錯誤：</b>
                {result.pronunciation.mistakes}
              </p>
            )}
            {result.pronunciation.soundsLike && (
              <p className="small">
                <b>相似音：</b>
                {result.pronunciation.soundsLike}
              </p>
            )}
          </div>

          {!!result.collocations.length && (
            <div>
              <div className="label">常用搭配</div>
              <ul className="small">
                {result.collocations.map((c) => (
                  <li key={c.phrase}>
                    <b>{c.phrase}</b> {c.zh}
                    {c.example && <div className="example">“{c.example}”</div>}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {!!result.examples.length && (
            <div>
              <div className="label">例句</div>
              <ul className="small">
                {result.examples.map((e) => (
                  <li key={e}>
                    {e}{' '}
                    <button className="link-btn" onClick={() => speak(e, { accent: settings.accent, rate: settings.speechRate })}>
                      🔊
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {result.wordFamily && <p className="small"><b>詞族：</b>{result.wordFamily}</p>}
          {result.confusables && <p className="small"><b>易混淆：</b>{result.confusables}</p>}
          <p className="muted small">已自動帶入下方的中文意思與筆記，可再修改。</p>
        </div>
      )}
    </div>
  )
}

// ── 段落精讀 ─────────────────────────────────────────

export function AiReadSheet({
  text,
  title,
  onClose,
  onPickWord,
  hidden = false,
}: {
  hidden?: boolean
  text: string
  title: string
  onClose(): void
  onPickWord(w: ImportedWord): void
}) {
  const ai = useAi()
  const manual = ai.manualActive
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [answer, setAnswer] = useState('')
  const [meta, setMeta] = useState<RunResult | null>(null)
  const [opened, setOpened] = useState(false)

  async function run() {
    setError('')
    setAnswer('')
    setMeta(null)
    if (manual) {
      const { copied } = await openManual(manual, readPromptForManual(text, title))
      setOpened(true)
      if (!copied) setError('無法自動複製到剪貼簿，請允許剪貼簿權限。')
      return
    }
    setBusy(true)
    try {
      const r = await ai.run({ ...readPrompt(text, title), task: 'read' })
      setMeta(r)
      setAnswer(r.text)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  const words = answer ? parseWords(answer) : []
  const shown = answer.replace(/```json[\s\S]*?```/g, '').trim()

  return (
    <div className="sheet-backdrop" onClick={onClose} style={hidden ? { display: 'none' } : undefined}>
      <div className="sheet wide" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="段落精讀">
        <div className="sheet-head">
          <h2>🤖 段落精讀</h2>
          <button className="icon-btn" onClick={onClose} aria-label="關閉">
            ✕
          </button>
        </div>
        <blockquote className="quote">{text.length > 300 ? text.slice(0, 300) + '…' : text}</blockquote>
        <p className="muted small">內容：大意與翻譯、句子結構分析、B2–C2 文法、常用搭配、B1–C2 單字（附字典連結與發音教學）。</p>

        {!ai.hasAny ? (
          <p>
            請先到 <ManageLink label="AI 帳號（新分頁）" /> 新增一個 AI。
          </p>
        ) : (
          <div className="row wrap" style={{ justifyContent: 'space-between' }}>
            <button className={answer ? 'btn' : 'btn primary'} disabled={busy} onClick={run}>
              {busy
                ? '分析中…（約 10–40 秒）'
                : manual
                  ? `複製提示詞並開啟 ${manual.name}`
                  : answer
                    ? '🔄 用目前選的 AI 重新分析'
                    : '開始分析'}
            </button>
            <AiSwitcher />
          </div>
        )}
        {error && <p className="error pre">{error}</p>}
        {meta && <AnsweredBy r={meta} />}
        {opened && !answer && <PasteBack hint="AI 回覆後，把整段回覆貼回來，就能在這裡閱讀並把單字加入單字本：" onParsed={setAnswer} />}

        {answer && (
          <>
            {!!words.length && (
              <div className="ai-words">
                <div className="label">本段單字（點一下查看並加入單字本）</div>
                <div className="row wrap">
                  {words.map((w) => (
                    <button key={w.word} className="chip-btn" onClick={() => onPickWord(w)}>
                      {w.word}
                      {w.level && <span className="muted small"> {w.level}</span>}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <Markdown text={shown} />
          </>
        )}
      </div>
    </div>
  )
}
