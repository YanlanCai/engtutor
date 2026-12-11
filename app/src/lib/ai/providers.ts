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
  /** 取得金鑰的步驟（顯示在畫面上）。 */
  steps?: string[]
  /** 是否需要信用卡、資料使用等提醒。 */
  cardNote?: string
}

export const PROVIDERS: ProviderDef[] = [
  // ── 免費額度 API ─────────────────────────
  {
    id: 'gemini',
    name: 'Google Gemini（AI Studio）',
    kind: 'gemini',
    pricing: '免費額度',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    defaultModel: 'gemini-3.5-flash',
    keyUrl: 'https://aistudio.google.com/apikey',
    keyHint: 'AIza…',
    needsKey: true,
    note: '免費額度有每分鐘／每日次數限制；免費方案的資料可能被用於改進模型。最新的模型尖峰時段常回 503（繁忙），預設用較穩定的 gemini-3.5-flash；日後下架時按「載入模型清單」換新的。',
    steps: [
      '開啟 aistudio.google.com/apikey，用 Google 帳號登入。',
      '第一次進入會要求同意服務條款，勾選後繼續。',
      '按「Create API key」。若要求選擇 Google Cloud 專案，選預設的或讓它自動建立即可。',
      '複製產生的金鑰（開頭是 AIza），貼到下方「API 金鑰」欄。',
    ],
    cardNote: '不需信用卡。免費方案的輸入內容可能被 Google 用於改進模型，請勿貼機密資料。',
  },
  {
    id: 'groq',
    name: 'Groq',
    kind: 'openai-compat',
    pricing: '免費額度',
    baseUrl: 'https://api.groq.com/openai/v1',
    defaultModel: 'openai/gpt-oss-120b',
    keyUrl: 'https://console.groq.com/keys',
    keyHint: 'gsk_…',
    needsKey: true,
    note: '速度非常快，適合查單字。模型會更新，建議按「載入模型清單」確認。',
    steps: [
      '開啟 console.groq.com，用 Google、GitHub 或 Email 登入。',
      '左側選單點「API Keys」，按「Create API Key」，名稱可填 EngTutor。',
      '複製金鑰（開頭是 gsk_）。這把金鑰只會顯示一次，關掉視窗前先貼到 App。',
    ],
    cardNote: '不需信用卡。',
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
    steps: [
      '開啟 openrouter.ai，按右上角「Sign in」登入（可用 Google 或 GitHub）。',
      '點右上角頭像 →「Keys」，按「Create Key」，名稱可填 EngTutor，額度上限可留空。',
      '複製金鑰（開頭是 sk-or-），金鑰只會顯示一次。',
      '回到 App 按「載入模型清單」，挑名稱結尾是 :free 的模型。',
    ],
    cardNote: '免費模型不需信用卡，但每日次數較少；帳號儲值少量點數後，免費模型的每日上限會提高（以官方公告為準）。',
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
    steps: [
      '開啟 console.mistral.ai，註冊並登入。',
      '第一次會要你選方案，選免費的「Experiment」方案（可能需要手機簡訊驗證）。',
      '左側選單點「API Keys」，按「Create new key」。',
      '複製金鑰貼到 App。新金鑰有時要等幾分鐘才生效。',
    ],
    cardNote: '免費方案不需信用卡；資料可能被用於改進模型。',
  },
  {
    id: 'cerebras',
    name: 'Cerebras',
    kind: 'openai-compat',
    pricing: '免費額度',
    baseUrl: 'https://api.cerebras.ai/v1',
    defaultModel: 'llama-3.3-70b',
    keyUrl: 'https://cloud.cerebras.ai',
    keyHint: 'csk-…',
    needsKey: true,
    steps: [
      '開啟 cloud.cerebras.ai，用 Google、GitHub 或 Email 登入。',
      '左側選單點「API Keys」，複製預設的金鑰，或按「Generate API Key」建立新的。',
      '金鑰開頭是 csk-，貼到 App。',
    ],
    cardNote: '不需信用卡。',
  },
  {
    id: 'github',
    name: 'GitHub Models',
    kind: 'openai-compat',
    pricing: '免費額度（GitHub 帳號）',
    baseUrl: 'https://models.github.ai/inference',
    defaultModel: 'openai/gpt-4.1-mini',
    keyUrl: 'https://github.com/settings/personal-access-tokens/new',
    keyHint: 'github_pat_…（Models 權限 Read-only）',
    needsKey: true,
    steps: [
      '登入 GitHub，開啟 github.com/settings/personal-access-tokens/new（Fine-grained token）。',
      'Token name 填 EngTutor，Expiration 自選（例如 90 天）。',
      '在「Permissions」→「Account permissions」找到「Models」，設成「Read-only」。其他權限都不用給。',
      '按「Generate token」，複製金鑰（開頭是 github_pat_），只會顯示一次。',
    ],
    cardNote: '免費，只需要 GitHub 帳號。每日次數依模型而定，較大的模型次數較少。',
  },
  {
    id: 'ollama',
    name: 'Ollama（本機模型）',
    kind: 'openai-compat',
    pricing: '完全免費（在自己電腦執行）',
    baseUrl: 'http://localhost:11434/v1',
    keyUrl: 'https://ollama.com/download',
    defaultModel: 'llama3.1',
    needsKey: false,
    note: '需先設定環境變數 OLLAMA_ORIGINS=* 允許瀏覽器呼叫；只能在同一台電腦使用。',
    steps: [
      '到 ollama.com 下載並安裝 Ollama。',
      '開 PowerShell 執行：ollama pull llama3.1（下載模型，約 5 GB）。',
      '允許瀏覽器呼叫：執行 setx OLLAMA_ORIGINS "*"，然後從系統匣結束 Ollama 再重新開啟。',
      '不需要金鑰，在 App 按「載入模型清單」確認看得到模型即可。',
    ],
    cardNote: '完全免費，但只能在安裝 Ollama 的這台電腦使用，速度取決於你的顯示卡。',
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
    steps: [
      '開啟 platform.claude.com 登入（這是 Claude API 的 Console，和 claude.ai 訂閱是分開的帳號系統）。',
      '到「Billing」儲值（API 按用量付費）。',
      '到「API Keys」按「Create Key」，複製金鑰（開頭是 sk-ant-）。',
    ],
    cardNote: '需付費，claude.ai 的 Pro／Max 訂閱不包含 API 用量。建議在 Console 設定每月花費上限。',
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
    steps: [
      '開啟 platform.openai.com 登入（和 ChatGPT 訂閱分開計費）。',
      '到「Settings」→「Billing」儲值。',
      '到「API keys」按「Create new secret key」，複製金鑰（開頭是 sk-）。',
    ],
    cardNote: '需付費，ChatGPT Plus 訂閱不包含 API 用量。建議設定用量上限。',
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
