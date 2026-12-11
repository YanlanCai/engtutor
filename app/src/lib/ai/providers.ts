/**
 * AI 服務目錄。
 * - api：用 API 金鑰直接呼叫（多數有免費額度），結果自動帶回 App。
 * - manual：訂閱帳號（ChatGPT／Claude／Gemini 網頁或 App）。依服務條款不能由程式代為呼叫，
 *   所以改為「複製提示詞 → 開啟該服務 → 把回覆貼回來」。
 */
export type ProviderKind = 'gemini' | 'openai-compat' | 'anthropic' | 'manual'

export interface ProviderDef {
  id: string
  name: string
  kind: ProviderKind
  /** 費用說明（以官方公告為準，額度可能變動）。 */
  pricing: string
  baseUrl?: string
  defaultModel?: string
  keyUrl?: string
  keyHint?: string
  needsKey: boolean
  /** manual 類：開啟網址；`{q}` 會被替換為提示詞（服務支援時）。 */
  openUrl?: string
  note?: string
}

export const PROVIDERS: ProviderDef[] = [
  // ── 免費額度 API ─────────────────────────
  {
    id: 'gemini',
    name: 'Google Gemini（AI Studio）',
    kind: 'gemini',
    pricing: '免費額度',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    defaultModel: 'gemini-2.5-flash',
    keyUrl: 'https://aistudio.google.com/apikey',
    keyHint: 'AIza…',
    needsKey: true,
    note: '免費額度有每分鐘／每日次數限制；免費方案的資料可能被用於改進模型。',
  },
  {
    id: 'groq',
    name: 'Groq',
    kind: 'openai-compat',
    pricing: '免費額度',
    baseUrl: 'https://api.groq.com/openai/v1',
    defaultModel: 'llama-3.3-70b-versatile',
    keyUrl: 'https://console.groq.com/keys',
    keyHint: 'gsk_…',
    needsKey: true,
    note: '速度非常快，適合查單字。',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    kind: 'openai-compat',
    pricing: '有免費模型（名稱帶 :free）',
    baseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'meta-llama/llama-3.3-70b-instruct:free',
    keyUrl: 'https://openrouter.ai/keys',
    keyHint: 'sk-or-…',
    needsKey: true,
    note: '一把金鑰可用多家模型；按「載入模型清單」挑選帶 :free 的模型。',
  },
  {
    id: 'mistral',
    name: 'Mistral',
    kind: 'openai-compat',
    pricing: '免費實驗方案',
    baseUrl: 'https://api.mistral.ai/v1',
    defaultModel: 'mistral-small-latest',
    keyUrl: 'https://console.mistral.ai/api-keys',
    needsKey: true,
  },
  {
    id: 'cerebras',
    name: 'Cerebras',
    kind: 'openai-compat',
    pricing: '免費額度',
    baseUrl: 'https://api.cerebras.ai/v1',
    defaultModel: 'llama-3.3-70b',
    keyUrl: 'https://cloud.cerebras.ai',
    needsKey: true,
  },
  {
    id: 'github',
    name: 'GitHub Models',
    kind: 'openai-compat',
    pricing: '免費額度（GitHub 帳號）',
    baseUrl: 'https://models.github.ai/inference',
    defaultModel: 'openai/gpt-4.1-mini',
    keyUrl: 'https://github.com/settings/tokens',
    keyHint: 'GitHub Personal Access Token（需 models 權限）',
    needsKey: true,
  },
  {
    id: 'ollama',
    name: 'Ollama（本機模型）',
    kind: 'openai-compat',
    pricing: '完全免費（在自己電腦執行）',
    baseUrl: 'http://localhost:11434/v1',
    defaultModel: 'llama3.1',
    needsKey: false,
    note: '需先設定環境變數 OLLAMA_ORIGINS=* 允許瀏覽器呼叫；只能在同一台電腦使用。',
  },
  // ── 付費 API ───────────────────────────
  {
    id: 'anthropic',
    name: 'Anthropic Claude API',
    kind: 'anthropic',
    pricing: '按用量付費',
    defaultModel: 'claude-opus-5-5',
    keyUrl: 'https://platform.claude.com/settings/keys',
    keyHint: 'sk-ant-…',
    needsKey: true,
    note: 'Claude API（Console）與 claude.ai 訂閱是分開計費的。',
  },
  {
    id: 'openai',
    name: 'OpenAI API',
    kind: 'openai-compat',
    pricing: '按用量付費',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4.1-mini',
    keyUrl: 'https://platform.openai.com/api-keys',
    keyHint: 'sk-…',
    needsKey: true,
  },
  {
    id: 'custom',
    name: '自訂（OpenAI 相容端點）',
    kind: 'openai-compat',
    pricing: '依服務而定',
    baseUrl: '',
    defaultModel: '',
    needsKey: false,
  },
  // ── 訂閱帳號（手動模式）────────────────────
  {
    id: 'chatgpt-web',
    name: 'ChatGPT 訂閱（網頁／App）',
    kind: 'manual',
    pricing: '使用你的 ChatGPT 帳號',
    openUrl: 'https://chatgpt.com/?q={q}',
    needsKey: false,
    note: '可把開啟網址改成你的自訂 GPT 網址（https://chatgpt.com/g/…）。',
  },
  {
    id: 'claude-web',
    name: 'Claude 訂閱（網頁／App）',
    kind: 'manual',
    pricing: '使用你的 Claude 帳號',
    openUrl: 'https://claude.ai/new?q={q}',
    needsKey: false,
    note: '可把開啟網址改成你的 Project 網址（https://claude.ai/project/…）。',
  },
  {
    id: 'gemini-web',
    name: 'Gemini 訂閱（網頁／App）',
    kind: 'manual',
    pricing: '使用你的 Google 帳號',
    openUrl: 'https://gemini.google.com/app',
    needsKey: false,
    note: '提示詞會先複製到剪貼簿，開啟後貼上即可。可改成你的 Gem 網址。',
  },
]

export const providerById = (id: string) => PROVIDERS.find((p) => p.id === id) ?? PROVIDERS[0]

export interface AiConnection {
  id: string
  name: string
  providerId: string
  apiKey: string
  model: string
  baseUrl: string
  openUrl: string
  /** 每日請求上限（依該服務免費額度自行填寫；0 = 不限）。 */
  dailyLimit?: number
  /** 是否納入自動輪替（預設是）。訂閱帳號不能自動呼叫，永遠不納入。 */
  inRotation?: boolean
}
