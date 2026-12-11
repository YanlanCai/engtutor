# EngTutor 英文學習助理

這是給程式開發者用的英文學習 PWA，同一套網頁在手機和電腦上都能用，也能安裝到手機主畫面。

| 資料夾 | 內容 |
|---|---|
| [app/](app/) | PWA 本體（React + Vite + TypeScript），第 1 期：閱讀點字查詢、單字本、FSRS 每日複習、多人帳號隔離 |
| [app/supabase/schema.sql](app/supabase/schema.sql) | 雲端資料庫結構，含 Row Level Security 多人隔離 |
| [ai-teacher/](ai-teacher/) | ChatGPT GPT、Claude Project、Gemini Gem 的「英文老師」設定檔 |

---

## 1. 本機試用（不需任何帳號）

```powershell
cd app
npm install
npm run dev
```

用瀏覽器開 http://localhost:5173 。沒有設定 Supabase 時會自動進入**本機模式**，資料只存在這個瀏覽器。

第一次使用：到「閱讀」頁按「載入範例文章」，點單字查詢並加入單字本，再回「今日」開始複習。

---

## 2. 雲端模式：多人帳號、資料隔離、跨裝置同步

1. 到 https://supabase.com 建立免費專案。
2. 打開 **SQL Editor**，貼上 [app/supabase/schema.sql](app/supabase/schema.sql) 的全部內容，按 Run。
3. 到 **Project Settings → API** 複製 Project URL 和 publishable（或 anon）key。
4. 在 `app/` 底下建立 `.env.local`：
   ```
   VITE_SUPABASE_URL=https://你的專案.supabase.co
   VITE_SUPABASE_KEY=sb_publishable_xxx
   ```
5. 重新執行 `npm run dev`，就會出現登入畫面。

**多人隔離怎麼做到的**
- 每張表都啟用 RLS，政策是 `user_id = auth.uid()`。就算前端程式被改，資料庫也只會回傳登入者自己的資料。
- 前端金鑰（publishable／anon key）本來就是公開的，安全性由 RLS 負責。**絕對不要**把 `service_role` 金鑰放進前端。

**限制誰可以註冊**（建議）
- 家人或同事都註冊完之後，到 **Authentication → Sign In / Providers** 關閉「Allow new users to sign up」。之後要加人，改用 **Authentication → Users → Invite user**。
- **Authentication → Emails** 可以設定是否需要點信箱確認連結。

---

## 3. 部署（讓手機隨時可用）

目前部署在 **GitHub Pages**：https://yanlancai.github.io/engtutor/

- 推上 `main` 分支就會自動建置和部署（`.github/workflows/deploy.yml`），約 1–2 分鐘。進度可在 repo 的 **Actions** 分頁查看。
- 沒有設定 Supabase 時是**本機模式**：每個人的資料都只存在自己的瀏覽器。
- 要改成雲端模式（多人帳號、跨裝置同步）：
  1. 到 repo 的 Settings → Secrets and variables → Actions → **Variables**，新增 `VITE_SUPABASE_URL` 和 `VITE_SUPABASE_KEY`。
  2. 重新執行部署。
  3. 在 Supabase 的 Authentication → URL Configuration，把 Site URL 設成上面的網址。

也可以改部署到 Vercel 或 Cloudflare Pages：Root 填 `app`，Build 填 `npm run build`，Output 填 `dist`。

---

## 4. 安裝到手機和電腦

| 裝置 | 安裝方式 |
|---|---|
| iPhone／iPad | 用 Safari 開網址 → 分享 → 「加入主畫面」 |
| Android | 用 Chrome 開網址 → 選單 → 「安裝應用程式」 |
| Windows／Mac | 用 Chrome 或 Edge 開網址 → 網址列右側的「安裝」圖示 |

安裝後會以獨立視窗開啟。查過的字典結果和發音會快取，離線時仍可查看。

---

## 5. 功能與操作

- **今日**：連續天數、今日待複習和新字數量、建議學習節奏。
- **閱讀**：貼上文章，**點一下單字**查詢；**選取多個字**會出現「查詢片語」按鈕。已收錄的字會顯示虛線底線，每段文字旁的 🔊 可以朗讀整段，🤖 可以 **AI 精讀**：段落大意與翻譯、句子結構分析、B2–C2 文法、常用搭配、B1–C2 單字（附字典連結和發音教學）、理解檢核。精讀列出的單字點一下就能加入單字本。
- **單字卡**：顯示英英釋義、音標、真人發音，並自動附上原文例句。字典連結依序為 Cambridge 英漢 → dictionary.com → Longman → Google，另有 YouGlish 真人發音。按「🤖 AI 講解」可取得 CEFR 等級、語境中文意思、**發音教學**（美式與英式 IPA、音節重音、發音方法、台灣人常見錯誤）、常用搭配和例句，並自動帶入中文和筆記欄。
- **複習**：使用 FSRS 演算法（目標記憶保留率 90%），複習字和新字交錯出現。
  - 電腦快捷鍵：空白鍵顯示答案；按 1／2／3／4 評分（忘記／困難／記得／簡單）。
  - 評「忘記」或還在學習中的字，會在同一次練習中再出現一次。
- **AI 帳號**：彙整多家 AI 的免費額度，可以用自動輪替或指定單一帳號（詳見下一節）。
- **單字本 → 匯入 AI 結果**：貼上 AI 回覆中的 `engtutor.words` JSON，一次建立多張單字卡。
- **設定**：每日新字數（預設 8 個）、每日複習上限、美式或英式發音、朗讀速度；JSON 備份的匯出與匯入（也可用來把本機資料搬到雲端帳號）。

---

## 6. AI 帳號彙整（自動輪替免費額度）

目的：把各家 AI 的免費額度彙整起來，所有功能都在同一個 App 裡用，不必在不同 AI 之間切換。

在「🤖 AI 帳號」頁新增多個帳號，然後選擇使用模式：

- **⚡ 自動輪替（建議）**：每次 AI 請求依清單順序，使用第一個可用的 API 帳號。遇到下列情況會冷卻該帳號，並自動改用下一個：

  | 情況 | 冷卻時間 |
  |---|---|
  | 限流（429） | 約 1 分鐘，或依服務指示的時間 |
  | 每日額度用完 | 到午夜 |
  | 服務異常（5xx） | 2 分鐘 |
  | 連不上 | 5 分鐘 |
  | 金鑰或模型設定錯誤 | 30 分鐘 |

- **指定單一帳號**：所有功能都固定用這個帳號。訂閱帳號也是用這種方式選。

- **依功能優先**（自動輪替卡片內）：單字講解和段落精讀可以各自指定優先帳號，其餘帳號照清單順序當備援。預設「建議」是單字講解先用速度快的（Groq、Cerebras），段落精讀先用品質好的（Gemini、Claude、OpenAI）。

每次 AI 回答下方會顯示「由哪個帳號回答」，以及略過了哪些帳號和原因。

| 類型 | 服務 | 自動輪替 |
|---|---|---|
| 免費額度 API | Google Gemini（AI Studio）、Groq、OpenRouter（`:free` 模型）、Mistral、Cerebras、GitHub Models、Ollama（本機） | ✅ |
| 付費 API | Anthropic Claude API、OpenAI API、自訂 OpenAI 相容端點 | ✅（可取消勾選「納入自動輪替」） |
| 訂閱帳號 | ChatGPT、Claude、Gemini 的網頁或 App（含免費版） | ❌ 依服務條款不能由程式代為呼叫。改用手動模式：App 複製提示詞並開啟該服務，你再把回覆貼回 App |

使用建議：
- **順序**：用 ▲▼ 調整。例如速度最快的 Groq 排第一、額度較多的 Gemini 排第二，其他放在後面當備援。
- **每日上限**：照各家免費額度的每日請求數填寫。到達上限後當天就不再使用該帳號。額度數字會變動，請以官方公告為準。
- **用量**：每個帳號會顯示今日的請求次數、tokens、錯誤次數和目前狀態。🔄 可以手動解除冷卻。
- **規則提醒**：同一家服務請只用一個帳號。用多個帳號規避免費額度，通常違反服務條款，可能被停權。彙整**不同家**的免費額度沒有這個問題。
- **金鑰保存**：API 金鑰和用量只存在**這台裝置**，並依登入者分開保存，不會上傳到 Supabase。換裝置時要重新輸入。
- **連線失敗**：有些服務不允許瀏覽器直接呼叫（CORS），「測試連線」會出現連線錯誤；遇到這種情況就改用其他服務。

---

## 7. 後續分期

- **第 3 期**：每週寫作題庫、批改紀錄、個人錯誤清單、進度儀表板。
- **之後**：每日單字複習的 AI 例句與小測驗、口說練習紀錄。
