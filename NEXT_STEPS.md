# EngTutor 後續待辦

> 最後更新：2026-12-11（週五，已用真實 Gemini／Groq 金鑰實測）。這份清單供週末在家接續開發使用。
> 專案說明與操作方式見 [README.md](README.md)。

---

## 在家接續開發的步驟

```powershell
git clone https://github.com/YanlanCai/engtutor.git
cd engtutor/app
npm install
npm run dev
```

用瀏覽器開 http://localhost:5173 。沒有設定 Supabase 時會進入**本機模式**，資料只存在這個瀏覽器。

公司電腦瀏覽器裡的測試資料（單字、文章、AI 帳號）**不會**跟著 Git 過來。要搬資料，先在公司電腦用「設定 → 匯出備份」，回家再用「匯入備份」。API 金鑰不在備份裡，回家後要重新輸入。

---

## 目前完成狀態

| 功能 | 狀態 |
|---|---|
| PWA 外殼（手機和電腦可用、可安裝、離線快取） | ✅ 完成，已建置 |
| 閱讀：點字查詢、選取片語、段落朗讀 | ✅ 已在瀏覽器實測 |
| 單字本、FSRS 每日複習（每日新字預設 8 個） | ✅ 已實測 |
| 字典連結：Cambridge → dictionary.com → Longman → Google，另加 YouGlish | ✅ |
| AI 單字講解：CEFR 等級、發音教學、搭配詞 | ✅ 已用真實 Groq 實測（2026-12-11） |
| AI 段落精讀：句構、B2–C2 文法、搭配、B1–C2 單字 | ✅ 已用真實 Gemini、Groq 實測 |
| AI 帳號彙整：自動輪替、冷卻、每日上限、用量統計 | ✅ 已實測：Gemini 503 時自動改由 Groq 回答 |
| 就地切換 AI（不離開畫面）、換 AI 重新分析 | ✅ 已實測 |
| 訂閱帳號手動模式（複製提示詞、開啟服務、貼回回覆） | ✅ 可用，但操作體驗不佳 |
| 雲端模式（Supabase 登入、多人隔離、同步） | ⚠️ 程式已寫好，**尚未實際連 Supabase 測試** |
| AI 老師設定檔（`ai-teacher/`） | ✅ 已依閱讀 prompt 規格更新 |

---

## 待辦（依優先順序）

### 1. 真實免費 API 實測
已完成（2026-12-11，Gemini + Groq）：
- [x] 兩家都能從瀏覽器直接呼叫（CORS 沒問題），金鑰有效
- [x] 舊預設模型已下架（404）→ 預設改為 Gemini `gemini-flash-latest`、Groq `openai/gpt-oss-120b`；模型下架時錯誤訊息會提示換模型；模型清單會濾掉語音、圖片等非對話模型
- [x] 修正 Groq 回覆被截斷（輸出上限 4096 → 8192，gpt-oss 推理量調為 low）；被截斷時會在結尾提醒
- [x] 段落精讀的文法表格可正常顯示（Markdown 新增表格與斜體）
- [x] 自動輪替：Gemini 回 503 後冷卻，自動改由 Groq 回答
- [x] 分功能輪替：單字講解預設 Groq 優先（快），段落精讀預設 Gemini 優先（準），可在「AI 帳號」頁改；已實測兩個功能各由對應帳號回答
- [x] Gemini 預設模型改為 `gemini-3.5-flash`：`gemini-flash-latest` 指向的最新模型在尖峰時段常回 503

實測觀察：
- Groq（gpt-oss-120b）：很快（單字約 8 秒、段落約 15 秒），但發音說明偶有錯誤，例如把 idempotency 的重音說錯
- Gemini（gemini-3.5-flash）：內容品質最好（Cambridge 查不到時會改用 dictionary.com），但段落精讀約 50 秒，尖峰時段偶爾 503

待辦：
- [ ] 段落精讀改成串流輸出（邊產生邊顯示），減少等待感
- [ ] 申請並實測 OpenRouter、Cerebras、Mistral、GitHub Models，確認 CORS 和預設模型
- [ ] 依實際用量填每日上限

### 2. 雲端模式（Supabase）
- [ ] 建立 Supabase 專案，在 SQL Editor 執行 `app/supabase/schema.sql`
- [ ] 在 `app/.env.local` 填入 `VITE_SUPABASE_URL`、`VITE_SUPABASE_KEY`（這個檔案不會提交）
- [ ] 用兩個帳號測試**資料隔離**：A 帳號看不到 B 帳號的單字和文章
- [ ] 測試「本機模式匯出 → 雲端帳號匯入」
- [ ] 所有人註冊完後，關閉 Allow new users to sign up，之後改用邀請

### 3. 部署與手機安裝
- [x] 已部署到 GitHub Pages：https://yanlancai.github.io/engtutor/ （推上 main 自動部署；repo 已改為公開）
- [ ] 要用雲端模式時，在 repo 的 Actions Variables 設定 `VITE_SUPABASE_URL`、`VITE_SUPABASE_KEY`，並把 Supabase 的 Site URL 改成上面的網址
- [ ] iPhone（Safari）和 Android（Chrome）各裝一次 PWA，測試離線查看單字

### 4. 改善訂閱帳號的操作體驗（擇一評估）
- [ ] **方案 B：MCP 連接器。** 讓 ChatGPT 或 Claude 直接呼叫 EngTutor，例如「把這個字存進單字本」「列出今天要複習的字」，就不用複製貼上
  - 前提：App 要先部署到雲端，並使用 Supabase
  - 要確認：免費方案能不能使用自訂連接器
- [ ] **方案 C：切回 App 時自動讀剪貼簿並解析。** 可以少一個貼上步驟（小改）
- ❌ 不做：用瀏覽器擴充功能自動操作 chatgpt.com（違反服務條款），或把 ChatGPT 嵌進 App（技術上不可行）

### 5. 第 3 期：每週寫作
- [ ] 寫作題庫：PR 描述、設計文件、Email／Slack、技術部落格、論文摘要、生活類
- [ ] 送 AI 批改：五項評分、逐句修正（含錯誤分類）、改寫版本、可重用句型
- [ ] 保存批改紀錄（新增 Supabase 資料表與 RLS）
- [ ] 個人錯誤清單（統計最常犯的錯誤類型），出題時針對弱點
- [ ] 進度儀表板：單字量曲線、複習正確率、寫作分數趨勢

### 6. 口說訓練
- [ ] 跟讀：TTS 示範 → 錄音 → 語音轉文字比對（評估瀏覽器 Web Speech API 與 Whisper 等方案）
- [ ] 情境對話：用 AI 文字對話搭配 TTS；完整語音對話先繼續用 ChatGPT 或 Gemini Live
- [ ] 回饋摘要存檔（`engtutor.speaking` JSON 格式已在 AI 老師設定檔中定義）

### 7. AI 老師設定檔
- [ ] 把更新後的 `ai-teacher/01-核心指示.md` 重新貼到 GPT、Claude Project、Gem（`/word`、`/read` 已改成新的閱讀規格）
- [ ] 填寫 `ai-teacher/03-學習者檔案範本.md`，上傳為知識檔

---

## 已知問題與技術債
- 詞形還原很簡單：例如 `retries` 會照原字查到並存成 `retries`，不會還原為 `retry`。可以考慮優先使用字典回傳的原形字（headword），或加入更完整的 lemma 規則
- 字典查詢會依序嘗試多種詞形，主控台會出現一些 404，屬正常現象，可以考慮改成靜默處理
- Anthropic SDK 讓 bundle 變大（Vite 會出現 chunk size 警告），可以改為只在選用 Claude 時才動態載入
- oxlint 有幾個 React 警告：effect 內呼叫 setState、render 中使用 `Date`、同一檔案匯出非元件，不影響功能
- AI 金鑰和用量只存在各裝置的 localStorage，換裝置要重新輸入（刻意的設計，避免金鑰上傳）
- Claude API 帳號預設模型為 `claude-opus-5-5`，費用較高，可在帳號設定中自行改模型

---

## 主要檔案位置
| 用途 | 路徑 |
|---|---|
| AI 服務目錄（預設模型、端點） | `app/src/lib/ai/providers.ts` |
| AI 呼叫與錯誤分類 | `app/src/lib/ai/client.ts` |
| 自動輪替、冷卻、用量 | `app/src/lib/ai/context.tsx` |
| AI 提示詞（閱讀規格） | `app/src/lib/ai/tasks.ts` |
| AI 面板、切換選單 | `app/src/components/AiPanels.tsx` |
| AI 帳號管理頁 | `app/src/pages/AiAccounts.tsx` |
| FSRS 排程 | `app/src/lib/srs.ts` |
| 資料存取（本機／Supabase） | `app/src/lib/localStore.ts`、`app/src/lib/supabaseStore.ts` |
| 資料庫結構與 RLS | `app/supabase/schema.sql` |
