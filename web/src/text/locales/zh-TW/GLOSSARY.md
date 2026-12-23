# 繁體中文（台灣）介面用語 / Traditional Chinese (Taiwan) interface glossary

Translate meaning from US English with Finnish beside it, for someone using an AI tool in Taiwan. This is not zh-CN in other characters: vocabulary, sentence rhythm and quotation marks differ, and mainland wording left in Traditional characters is a defect. Prefer familiar terms, short actionable sentences and clear consequences. Use `你`, not `您`; omit the subject when it is clear. Do not make a warning sound more certain or more reassuring than the original. Use a verb for a button, a noun for a section, and a complete sentence for instructions and feedback.

**Agent is 代理.** Google's Taiwanese AI products write AI 代理, and OpenAI's Traditional Chinese help uses 代理 beside 智慧體. Microsoft and Oracle write 代理程式, which is also the old word for any background software agent and is long in labels; 智慧體 follows the mainland 智能体, and 代理人 suggests a legal representative. Write `AI代理` where a bare 代理 could be read as the verb or as a network proxy. A network proxy is 代理伺服器, never 代理 alone; the SSH agent stays `SSH agent`.

| Concept | Preferred wording | Distinction |
|---|---|---|
| Agent / assistant | 代理 / 助理 | See above. Not 智能體, 智慧體, 機器人. |
| Worker / named helper | 工作代理 / 協助代理 | Parent agent: 主代理. |
| Workspace / project / folder | 工作區 / 專案 / 資料夾 | Directory in a technical context: 目錄. 項目 is a list item, never a project. |
| Conversation / message / reply | 對話 / 訊息 / 回覆 | Sign-in session: 登入工作階段. Session of an external tool: 工作階段. |
| New conversation / composer / draft | 新對話 / 訊息輸入框 / 草稿 | 新增對話 where a verb is needed; 撰寫訊息 for the action or prompt. |
| Turn / your turn / agent running | 回合 / 輪到你 / 執行中 | A complete turn of work: 這一回合 or 本回合. An agent works: 工作中; a process or command runs: 執行. |
| Quiet / Outputs / agent instructions | 閒置 / 產出 / 代理指示 | Use these exact section names when pointing someone to them. 指令 is a command, 指示 is instruction text. |
| Waiting for you / question / answer | 等待你回應 / 問題 / 回答 | Distinguish an answer from approving an action. |
| Thinking / reasoning / response | 思考中 / 推理 / 回覆 | Reasoning effort: 推理強度. |
| Tool / tool call / skill / extension | 工具 / 工具呼叫 / 技能 / 擴充功能 | MCP server: MCP伺服器. Plug-in: 外掛程式. |
| Model / provider / context window | 模型 / 模型供應商 / 上下文視窗 | Token counts: token (`120個token`); auth token: 權杖. |
| Queue / outbox / to send / sent | 佇列 / 寄件匣 / 待傳送 / 已傳送 | 排隊 for the action; uncertain delivery: 無法確認是否已傳送. |
| Send / retry / stop / cancel | 傳送 / 重試 / 停止 / 取消 | Mail is 寄出. Do not say 暫停 when stopping an agent. |
| Attach / upload / download / paste | 加入附件 / 上傳 / 下載 / 貼上 | Attachment: 附件. Clipboard: 剪貼簿. |
| Sidebar / pane / tab / menu / window | 側邊欄 / 窗格 / 分頁 / 選單 / 視窗 | Label chip: 標籤. |
| Settings / appearance / interface language | 設定 / 外觀 / 介面語言 | System (a preference choice): 跟隨系統; default: 預設; configuration: 設定 or 組態, not 配置. |
| Light / dark theme / contrast | 淺色 / 深色 / 對比 | Theme: 佈景主題. |
| Sign in / sign out / account / identity | 登入 / 登出 / 帳號 / 身分 | Username: 使用者名稱; account name: 帳號名稱; user: 使用者. |
| Host / server / connection / device | 主機 / 伺服器 / 連線 / 裝置 | Connect to a service or network: 連線, 連接 for attaching an account or service to Habitat. |
| Storage quota / numeric limit / disk | 儲存配額 / 上限 / 磁碟 | Storage space: 儲存空間. Memory: 記憶體. Cache: 快取. |
| Browser / server browser / terminal / editor | 瀏覽器 / 伺服器瀏覽器 / 終端機 / 編輯器 | Shell: Shell; command line: 命令列; command: 指令. |
| Link (noun) / invite / share | 連結 / 邀請 / 分享 | Shared access between people: 共用. Link an account: 連結帳號. |
| Owner / participant / administrator | 擁有者 / 參與者 / 管理員 | Read-only: 唯讀. |
| Operator / passphrase / QR code | 維運人員 / 通關密語 / QR Code | The operator runs the server machine; an administrator (管理員) has the role inside Habitat. Files on the server are 伺服器上的, never 本機, in the browser. |
| Allow / deny / permission / full access | 允許 / 拒絕 / 權限 / 完整存取權 | Approval: 核准; confirmation: 確認. Preserve who can act and under whose account. |
| Create / add / save / rename | 建立 / 新增 / 儲存 / 重新命名 | 新增 adds to a list; 建立 makes a new thing. |
| Remove / delete / archive / restore | 移除 / 刪除 / 封存 / 還原 | Trash: 垃圾桶; empty it: 清空垃圾桶. Removing from a list or device does not delete data. State if irreversible. |
| Undo / open / view / search | 復原 / 開啟 / 檢視 / 搜尋 | A saved view an agent makes: 檢視畫面. Service recovers: 恢復. |
| Model fallback / language fallback | 備用模型 / 備用語言 | Switching to it: 改用備用模型. |
| Repository / clone / branch / commit | 程式碼儲存庫 / 複製 / 分支 / 提交 | 儲存庫 after the first mention or in a label. If copying is ambiguous: 複製（clone）. Pull request stays `pull request` (PR), merge request `merge request`: Taiwanese developers use the English. Merge: 合併; worktree: 工作樹; push/pull/fetch: 推送/拉取/擷取. |
| Profile / run / task / schedule | 設定檔 / 執行 / 工作 / 排程 | Personal profile: 個人檔案. A run as a record: 執行記錄. An assignment given to an agent: 任務. |
| Explain mode / example / onboarding | 說明模式 / 範例 / 初始設定 | A sign-in or setup prompt says what to do next. |
| Steer / follow-up / compact | 引導 / 後續訊息 / 壓縮 | Message modes in the composer. Conversation handoff: 對話交接. System prompt: 系統提示詞. |
| Issue / diff / vendor console | 議題 / 差異 / 主控台 | `daemon` stays in English where an administrator reads it. |
| Beta / experimental | Beta / 實驗功能 | Keep the badge `Beta`. |
| Voice input / dictation / recording | 語音輸入 / 聽寫 / 錄音 | Transcription: 轉錄. |
| Offline / reconnect / refresh / reload | 離線 / 重新連線 / 重新整理 / 重新載入 | Not connected and not signed in are different states. |
| File / document / size / time | 檔案 / 文件 / 大小 / 時間 | 文件 means a document only; every computer file is 檔案. Durations: 秒、分鐘、小時、天. |
| Data / information / log / history | 資料 / 資訊 / 記錄檔 / 歷史記錄 | Write 記錄, not 紀錄, throughout. |
| Process / program / code / software | 處理程序 / 程式 / 程式碼 / 軟體 | 程序 alone means a procedure. |
| Credential / certificate / key / secret | 憑證 / TLS憑證 / 金鑰 / 密鑰 | API key: API金鑰. OAuth client secret: 用戶端密鑰. Client: 用戶端. |
| Email / inbox / network / domain / port | 電子郵件 / 收件匣 / 網路 / 網域 / 連接埠 | Email address: 電子郵件地址. |
| Support / through / current / real time | 支援 / 透過 / 目前 / 即時 | 支持 is moral support; 通過 is passing a check. |

- Preserve Open Habitat, Pi, GitHub, Git, model and vendor names, MCP, OAuth, SSH, API, literal command names, filenames, keyboard legends, route slugs, paths, flags and identifiers exactly. Translate the sentence around them. Keep code markup and placeholders. When a sentence names a button of another vendor's console, keep the label the source keeps.
- Use `，。！？：；（）` and `「」` (nested `『』`) in prose, never `“”`; `、` for a short enumeration and `…` for a progress label or intentional truncation. No space after Chinese punctuation. The browser spaces adjacent Han and Latin where supported, so do not type those spaces; keep whitespace that belongs to an identifier, key sequence or layout. Keep Western punctuation inside literal syntax. Short labels carry no final punctuation.
- Write 裡 (inside), 台灣, 身分, 帳號, 佈景, 匯入/匯出, 啟用/停用, 這個/此, 點選 or 按一下. Prefer natural Taiwanese phrasing (「無法…」, 「請…」, 「已…」) over translated noun chains; `進行` plus a verb is usually padding.
- Keep the TypeScript function signature, branch behavior, JSX slots, value formatting and return type; translate only the wording. Chinese does not inflect plural nouns, but keep branches that distinguish states. Add a measure word when natural (個、則、份、台、項); messages are counted with 則, files with 個.
- Keep the tone consistent: `無法…` for a limitation, `未能…` or `…失敗` when an attempt failed, `正在…` or `…中` for ongoing work, `還沒有…` for an empty state. A destructive prompt names the affected object and scope. A permission prompt states what access is granted, to whom, and whether it applies to the agent, browser or system account.
- Section and setting names are the labels in `settingsIndex.ts`; a sentence that points to one uses that exact label, in `「」`.
- A bare `返回` is the Back button: it leaves a view and changes nothing. An action that moves the conversation or its files to an earlier point is `回到這裡`, also in its confirmation, its errors and any combined button.
- A button that stops, removes or restores something names it, even where the English leaves it out: `停止背景工作並重新載入`.
- A name of a setting or a section must not read as a command or a sentence: `代理提供的檔案`, `跟隨新版本的分享`.
- `有效` means valid (a link, a sign-in, a key). Something merely present or in force now, such as an active notice, is `目前`.
- What a conversion from zh-CN typically leaves behind, and the wording to use:

| Left behind | Write |
|---|---|
| 智能體, 會話, 發送, 命令, 菜單, 站點, 套餐 | 代理, 工作階段, 傳送, 指令, 選單, 網站, 方案 |
| 通過（by means of）, 當前, 僅, 無需, 始終 | 透過, 目前, 只, 不必 or 不需要, 一律 or 一直 |
| 生成, 恢復（an item）, 共享, 應用（a setting）, 審批/批准 | 產生, 還原, 共用 or 分享, 套用, 核准 |
| 後臺/後台, 主目錄, 地址（of a server or page）, 通訊錄, 頭像 | 背景, 家目錄, 位址 or 網址, 聯絡人, 大頭貼 |
| 不可用, 情況, 滾動, 導航, 站點, 出錯, 稍後重試 | 無法使用, 狀況, 捲動, 導覽, 網站, 發生錯誤, 請稍後再試 |
| 一條訊息, 一臺, 時長, 打開, 復選框, 下拉列表, 回車鍵 | 一則訊息, 一台, 時間長度, 開啟, 核取方塊, 下拉式選單, Enter鍵 |
| 令牌, 端口, 域名, 用戶, 創建, 刷新, 加載, 配置 | 權杖, 連接埠, 網域, 使用者, 建立, 重新整理, 載入, 設定 or 組態 |
