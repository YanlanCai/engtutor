import Anthropic from "@anthropic-ai/sdk";
import { providerById } from "./providers";
import type { AiConnection } from "./providers";

export interface ChatRequest {
  system: string;
  user: string;
  /** 簡單任務（查單字）用較低的推理強度，回應較快。 */
  light?: boolean;
  /** 哪個功能發出的請求；自動輪替會依功能決定優先帳號。 */
  task?: AiTask;
}

export type AiTask = 'word' | 'read';

export interface ChatResult {
  text: string;
  inputTokens: number;
  outputTokens: number;
}

/**
 * 錯誤分類，供自動輪替判斷要不要換下一個帳號、要冷卻多久：
 * - rate：429 等次數／額度限制
 * - quota：每日或總額度用完
 * - server：服務端 5xx 或過載
 * - network：連不上（含 CORS）
 * - auth：金鑰無效或無權限
 * - config：模型名稱、端點等設定錯誤
 * - content：模型拒答或沒有內容
 */
export type AiErrorKind =
  "rate" | "quota" | "server" | "network" | "auth" | "config" | "content";

export class AiError extends Error {
  kind: AiErrorKind;
  status?: number;
  retryAfterSec?: number;
  constructor(
    message: string,
    kind: AiErrorKind,
    status?: number,
    retryAfterSec?: number,
  ) {
    super(message);
    this.kind = kind;
    this.status = status;
    this.retryAfterSec = retryAfterSec;
  }
}

/** 回覆被長度上限截斷時，附在結尾提醒使用者。 */
const TRUNCATED_NOTE =
  "\n\n> ⚠️ 回覆超過長度上限被截斷，結尾的單字清單可能缺漏。可以按「🔄 用目前選的 AI 重新分析」，或換一個 AI。";

const MODEL_GONE_RE =
  /model.*(not exist|not found|no longer available|decommission|deprecated|not supported)|unknown model|invalid model/i;
const QUOTA_RE =
  /quota|per.?day|daily|RPD|exceeded your|billing|credit|insufficient/i;

function classify(status: number, message: string): AiErrorKind {
  if (status === 429) return QUOTA_RE.test(message) ? "quota" : "rate";
  if (status === 402) return "quota";
  if (status === 401 || status === 403)
    return QUOTA_RE.test(message) ? "quota" : "auth";
  if (status === 408 || status === 529 || status >= 500) return "server";
  return "config";
}

function retryAfter(headers: Headers | null | undefined): number | undefined {
  const v = headers?.get("retry-after");
  if (!v) return undefined;
  const n = Number(v);
  if (Number.isFinite(n)) return n;
  const t = Date.parse(v);
  return Number.isFinite(t) ? Math.max(0, (t - Date.now()) / 1000) : undefined;
}

function networkError(err: unknown, conn: AiConnection): AiError {
  const msg = err instanceof Error ? err.message : String(err);
  return new AiError(
    `無法連線到 ${providerById(conn.providerId).name}（${msg}）。可能是網路問題、端點網址錯誤，或該服務不允許瀏覽器直接呼叫（CORS）。`,
    "network",
  );
}

async function httpError(res: Response, label: string): Promise<AiError> {
  const text = await res.text();
  let message = text || res.statusText;
  try {
    const j = JSON.parse(text);
    message = j.error?.message ?? j.message ?? text;
  } catch {
    /* 純文字錯誤 */
  }
  const hint = MODEL_GONE_RE.test(message)
    ? "\n→ 這個模型已下架或無權使用：到「AI 帳號」按 ✏️ 編輯 →「載入模型清單」換一個模型。"
    : "";
  return new AiError(
    `${label} 錯誤 ${res.status}：${message}${hint}`,
    classify(res.status, message),
    res.status,
    retryAfter(res.headers),
  );
}

async function chatGemini(
  conn: AiConnection,
  req: ChatRequest,
): Promise<ChatResult> {
  const base = conn.baseUrl || providerById("gemini").baseUrl;
  const res = await fetch(
    `${base}/models/${encodeURIComponent(conn.model)}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": conn.apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: req.system }] },
        contents: [{ role: "user", parts: [{ text: req.user }] }],
        generationConfig: { maxOutputTokens: 16384 },
      }),
    },
  );
  if (!res.ok) throw await httpError(res, "Gemini");
  const data = await res.json();
  const text =
    data.candidates?.[0]?.content?.parts
      ?.map((p: { text?: string }) => p.text ?? "")
      .join("") ?? "";
  if (!text)
    throw new AiError(
      `Gemini 沒有回傳內容（${data.candidates?.[0]?.finishReason ?? data.promptFeedback?.blockReason ?? "unknown"}）`,
      "content",
    );
  return {
    text:
      data.candidates?.[0]?.finishReason === "MAX_TOKENS"
        ? text + TRUNCATED_NOTE
        : text,
    inputTokens: data.usageMetadata?.promptTokenCount ?? 0,
    outputTokens: data.usageMetadata?.candidatesTokenCount ?? 0,
  };
}

async function chatOpenAICompat(
  conn: AiConnection,
  req: ChatRequest,
): Promise<ChatResult> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (conn.apiKey) headers.Authorization = `Bearer ${conn.apiKey}`;
  const res = await fetch(
    `${conn.baseUrl.replace(/\/$/, "")}/chat/completions`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: conn.model,
        messages: [
          { role: "system", content: req.system },
          { role: "user", content: req.user },
        ],
        max_tokens: 8192,
        // gpt-oss 是推理模型，推理也會用掉輸出額度；調低推理量，留給正式回答
        ...(/gpt-oss/i.test(conn.model) ? { reasoning_effort: "low" } : {}),
      }),
    },
  );
  if (!res.ok) throw await httpError(res, providerById(conn.providerId).name);
  const data = await res.json();
  // 有些服務在 200 回應中放錯誤（例如 OpenRouter 上游額度用完）
  if (data.error) {
    const msg = data.error.message ?? JSON.stringify(data.error);
    throw new AiError(
      msg,
      classify(Number(data.error.code) || 500, msg),
      Number(data.error.code) || undefined,
    );
  }
  const text = data.choices?.[0]?.message?.content ?? "";
  if (!text) throw new AiError("模型沒有回傳內容", "content");
  return {
    text:
      data.choices?.[0]?.finish_reason === "length"
        ? text + TRUNCATED_NOTE
        : text,
    inputTokens: data.usage?.prompt_tokens ?? 0,
    outputTokens: data.usage?.completion_tokens ?? 0,
  };
}

function anthropicClient(conn: AiConnection) {
  // 金鑰只存在使用者自己的裝置，由瀏覽器直接呼叫 API。
  // 由 App 的自動輪替負責換帳號，所以關閉 SDK 自己的重試。
  return new Anthropic({
    apiKey: conn.apiKey,
    dangerouslyAllowBrowser: true,
    maxRetries: 0,
  });
}

function anthropicError(err: unknown, conn: AiConnection): AiError {
  if (err instanceof AiError) return err;
  if (err instanceof Anthropic.AuthenticationError)
    return new AiError("Claude API 金鑰無效", "auth", 401);
  if (err instanceof Anthropic.RateLimitError)
    return new AiError(
      `Claude API 請求太頻繁：${err.message}`,
      "rate",
      429,
      retryAfter(err.headers),
    );
  if (err instanceof Anthropic.APIConnectionError)
    return networkError(err, conn);
  if (err instanceof Anthropic.APIError) {
    const status = err.status ?? 500;
    return new AiError(
      `Claude API 錯誤 ${status}：${err.message}`,
      classify(status, err.message),
      status,
      retryAfter(err.headers),
    );
  }
  return networkError(err, conn);
}

async function chatAnthropic(
  conn: AiConnection,
  req: ChatRequest,
): Promise<ChatResult> {
  try {
    const response = await anthropicClient(conn).beta.messages.create({
      model: conn.model,
      max_tokens: 16000,
      system: req.system,
      messages: [{ role: "user", content: req.user }],
      output_config: { effort: req.light ? "low" : "medium" },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
    });
    if (response.stop_reason === "refusal") {
      throw new AiError(
        `Claude 拒絕回答：${response.stop_details?.explanation ?? "（未提供原因）"}`,
        "content",
      );
    }
    const text = response.content
      .map((b) => (b.type === "text" ? b.text : ""))
      .join("");
    if (!text) throw new AiError("Claude 沒有回傳文字內容", "content");
    return {
      text:
        response.stop_reason === "max_tokens" ? text + TRUNCATED_NOTE : text,
      inputTokens: response.usage.input_tokens,
      outputTokens: response.usage.output_tokens,
    };
  } catch (err) {
    throw anthropicError(err, conn);
  }
}

/** 用指定的帳號呼叫一次。 */
export async function chat(
  conn: AiConnection,
  req: ChatRequest,
): Promise<ChatResult> {
  const kind = providerById(conn.providerId).kind;
  if (kind === "manual")
    throw new AiError(
      "訂閱帳號為手動模式，請使用「複製提示詞並開啟」。",
      "config",
    );
  try {
    if (kind === "gemini") return await chatGemini(conn, req);
    if (kind === "anthropic") return await chatAnthropic(conn, req);
    return await chatOpenAICompat(conn, req);
  } catch (err) {
    if (err instanceof AiError) throw err;
    throw networkError(err, conn);
  }
}

/** 取得該帳號可用的模型清單。 */
/** 排除語音、圖片、轉錄、嵌入、安全過濾等不能用來對話的模型。 */
const NON_CHAT_RE =
  /tts|image|whisper|transcribe|embed|guard|safeguard|lyria|orpheus|robotics|computer-use|nano-banana|veo|imagen|aqa|deep-research|moderation|audio|realtime/i;

export async function listModels(conn: AiConnection): Promise<string[]> {
  return (await listAllModels(conn)).filter((m) => !NON_CHAT_RE.test(m));
}

async function listAllModels(conn: AiConnection): Promise<string[]> {
  const kind = providerById(conn.providerId).kind;
  try {
    if (kind === "gemini") {
      const base = conn.baseUrl || providerById("gemini").baseUrl;
      const res = await fetch(`${base}/models?pageSize=200`, {
        headers: { "x-goog-api-key": conn.apiKey },
      });
      if (!res.ok) throw await httpError(res, "Gemini");
      const data = await res.json();
      return (data.models ?? [])
        .filter((m: { supportedGenerationMethods?: string[] }) =>
          m.supportedGenerationMethods?.includes("generateContent"),
        )
        .map((m: { name: string }) => m.name.replace(/^models\//, ""));
    }
    if (kind === "anthropic") {
      const ids: string[] = [];
      for await (const m of anthropicClient(conn).models.list()) ids.push(m.id);
      return ids;
    }
    if (kind === "openai-compat") {
      const headers: Record<string, string> = {};
      if (conn.apiKey) headers.Authorization = `Bearer ${conn.apiKey}`;
      const url =
        conn.providerId === "github"
          ? "https://models.github.ai/catalog/models"
          : `${conn.baseUrl.replace(/\/$/, "")}/models`;
      const res = await fetch(url, { headers });
      if (!res.ok)
        throw await httpError(res, providerById(conn.providerId).name);
      const data = await res.json();
      const list = Array.isArray(data)
        ? data
        : (data.data ?? data.models ?? []);
      return list
        .map((m: { id?: string; name?: string }) => m.id ?? m.name ?? "")
        .filter(Boolean)
        .sort();
    }
    return [];
  } catch (err) {
    if (kind === "anthropic") throw anthropicError(err, conn);
    if (err instanceof AiError) throw err;
    throw networkError(err, conn);
  }
}

/** 訂閱帳號（手動模式）：複製提示詞並開啟服務。 */
export async function openManual(
  conn: AiConnection,
  prompt: string,
): Promise<{ copied: boolean }> {
  let copied = false;
  try {
    await navigator.clipboard.writeText(prompt);
    copied = true;
  } catch {
    copied = false;
  }
  const tpl = conn.openUrl || providerById(conn.providerId).openUrl || "";
  // 網址長度有限，太長的提示詞只靠剪貼簿
  const url = tpl.includes("{q}")
    ? prompt.length < 6000
      ? tpl.replace("{q}", encodeURIComponent(prompt))
      : tpl.replace(/[?&][^?&]*\{q\}/, "")
    : tpl;
  if (url) window.open(url, "_blank", "noopener");
  return { copied };
}
