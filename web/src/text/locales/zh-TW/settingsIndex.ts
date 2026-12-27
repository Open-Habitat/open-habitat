import { settingsIndexLocale } from "../../settingsIndex";

export default settingsIndexLocale("zh-TW", {
  tili: {
    label: "帳號",
    rows: {
      account: {
        label: "個人檔案與登出",
        desc: "來自GitHub的名稱和大頭貼。登出此瀏覽器。",
      },
      "git-identity": {
        label: "Git身分",
        desc: "提交的作者。儲存在全域的~/.gitconfig檔案。",
      },
      "sign-in": {
        label: "登入",
        desc: "重新命名或移除通行金鑰，或新增一組。",
      },
      instructions: {
        label: "代理指示",
        desc: "代理在每次對話開始時都會讀取的筆記。Pi和Claude讀取同一個檔案。",
      },
    },
  },
  laitteet: {
    label: "裝置",
    rows: {
      "device-link": {
        label: "在手機上登入",
        desc: "顯示登入碼，在另一台裝置上開啟Habitat，不必再次登入GitHub。",
      },
      sessions: {
        label: "已登入的裝置",
        desc: "你已登入的瀏覽器和手機。你可以登出其中任何一台裝置。",
      },
    },
  },
  avaimet: {
    label: "金鑰",
    intro: "此帳號的SSH和age公鑰，管理員設定存取權或機密資料時會用到。",
    rows: {
      "account-keys": {
        label: "帳號公鑰",
        desc: "SSH和age金鑰的公開部分與指紋。如果缺少金鑰，可以為此帳號建立。",
      },
    },
  },
  vaaralliset: {
    label: "有風險的功能",
    intro: "預設關閉。每一項都會讓Habitat以外的內容影響代理的行為。",
    rows: {
      "conversation-links": {
        label: "對話連結",
        desc: "連結會在你的工作區開啟新對話，並在輸入框填入預先準備好的訊息。",
      },
    },
  },
  tekoaly: {
    label: "AI",
    intro: "代理使用的模型，以及提供這些模型的訂閱或金鑰。",
    rows: {
      "default-model": {
        label: "預設模型",
        desc: "新對話的模型和推理強度。",
      },
      models: {
        label: "模型",
        desc: "你的模型清單及其預設推理強度。",
      },
      "agent-work": {
        label: "代理的工作過程",
        desc: "對話中預設如何顯示思考過程和工具。",
      },
      chatgpt: {
        label: "ChatGPT訂閱",
        group: "訂閱",
        desc: "使用ChatGPT訂閱（Codex）登入，將其模型加入模型選單。",
      },
      claude: {
        label: "Claude訂閱",
        group: "訂閱",
        desc: "使用Claude訂閱登入，將其模型加入模型選單。",
      },
      "google-ai": {
        label: "Google AI Ultra方案",
        group: "訂閱",
        desc: "如果已連接Google AI Ultra，可以檢查狀態或重新登入。",
      },
      "api-keys": {
        label: "API金鑰",
        group: "API金鑰",
        desc: "你自己的模型供應商金鑰。費用會向金鑰擁有者收取。",
      },
    },
  },
  tilannekatsaus: {
    label: "進展摘要",
    intro:
      "回到對話時，簡短說明目前進展到哪裡。摘要會儲存在對話的歷史記錄中，但不會進入代理的記憶。",
    rows: {
      "recap-automatic": {
        label: "自動進展摘要",
        desc: "自動產生進展摘要，或關閉自動摘要。",
      },
      "recap-delay": {
        label: "產生摘要前的閒置時間",
        desc: "對話閒置這麼久之後，摘要卡片會自動出現在對話上方。",
      },
      "recap-model": {
        label: "模型",
        desc: "產生進展摘要的模型。絕不使用Fable或Opus模型。",
      },
      "recap-level": {
        label: "摘要範圍",
        group: "範圍",
        desc: "進展摘要要讀取和寫出多少內容。",
      },
      "recap-messages": {
        label: "讀取的訊息",
        group: "範圍",
        desc: "你最近的訊息和代理的回覆。",
      },
      "recap-history": {
        label: "最多讀取的歷史記錄",
        group: "範圍",
        desc: "達到上限時，會略過最舊的訊息。",
      },
      "recap-message": {
        label: "單則訊息最多讀取",
        group: "範圍",
        desc: "訊息較長時，只讀取開頭。",
      },
      "recap-turns": {
        label: "最早何時產生第一次摘要",
        group: "範圍",
        desc: "對話累積到這麼多次問答時。",
      },
      "recap-words": {
        label: "摘要長度",
        group: "範圍",
        desc: "用一兩句或幾句話說明做了什麼。",
      },
      "recap-next": {
        label: "「下一步」列",
        group: "範圍",
        desc: "一個下一步或障礙。",
      },
      "recap-response": {
        label: "回覆上限",
        group: "範圍",
        desc: "模型的回覆到此長度就會截斷。",
      },
    },
  },
  sanelu: {
    label: "聽寫",
    rows: {
      "speech-key": {
        label: "Soniox金鑰",
        desc: "你自己或管理員的金鑰，聽寫會用它把你說的話寫進訊息輸入框。",
      },
    },
  },
  kaytto: {
    label: "用量",
    rows: {
      "site-api-own-use": {
        label: "伺服器服務",
        desc: "你自己使用伺服器服務的用量，以及適用於你的每日上限。",
      },
    },
  },
  koodipalvelut: {
    label: "程式碼託管服務",
    intro: "工作區從這些服務複製而來，代理也會推送到這些服務。",
    rows: {
      github: {
        label: "GitHub",
        desc: "複製工作區以及代理推送時使用的登入。",
      },
      gitea: { label: "Gitea", desc: "你的Gitea伺服器的存取權杖。" },
      gitlab: { label: "GitLab", desc: "GitLab伺服器的存取權杖。" },
      workspaces: {
        label: "已匯入的工作區",
        group: "已匯入的工作區",
        desc: "每個工作區使用哪項服務的憑證同步。",
      },
    },
  },
  tiedot: {
    label: "代理可用的資料",
    intro: "代理可以使用的電子郵件、日曆、聯絡人和檔案。",
    rows: {
      google: { label: "Google", desc: "Gmail、日曆、聯絡人和雲端硬碟。" },
      atlassian: {
        label: "Atlassian",
        desc: "供代理使用的Jira和Confluence。",
      },
      trello: {
        label: "Trello",
        desc: "供代理使用的Trello看板和卡片。",
      },
      iprally: {
        label: "IPRally",
        desc: "讓代理用你自己的IPRally帳號搜尋專利。",
      },
      microsoft: {
        label: "Microsoft 365",
        desc: "Outlook、日曆、聯絡人、OneDrive和SharePoint。",
      },
      "protected-microsoft": {
        label: "受保護的Microsoft連線",
        desc: "決定代理可以在你的Microsoft帳號中做什麼。",
      },
      apple: {
        label: "Apple（iCloud）",
        desc: "使用App專用密碼存取iCloud郵件、日曆和聯絡人。",
      },
      dropbox: {
        label: "Dropbox",
        desc: "檔案會同步到你的家目錄。",
      },
      imap: {
        label: "電子郵件（IMAP）",
        desc: "以使用者名稱和密碼登入的郵件伺服器。",
      },
      caldav: {
        label: "日曆（CalDAV）",
        desc: "其他服務的日曆，例如Fastmail或Nextcloud。",
      },
      carddav: {
        label: "聯絡人（CardDAV）",
        desc: "其他服務的聯絡人，例如Fastmail或Nextcloud。",
      },
      slack: {
        label: "Slack",
        desc: "Slack頻道和訊息的唯讀存取權。",
      },
      "web-search": {
        label: "網頁搜尋（Brave）",
        desc: "供本身沒有網頁搜尋功能的模型使用的搜尋金鑰。",
      },
    },
  },
  omatkoneet: {
    label: "自己的電腦",
    intro: "代理可以透過你自己的Tailscale網路，以SSH使用你自己的電腦。",
    rows: {
      "own-machines-tailscale": {
        label: "Tailscale",
        desc: "Habitat在你的Tailscale網路中專屬的裝置：連線或中斷連線。",
      },
      "own-machines": {
        label: "電腦",
        desc: "代理可以連到的電腦：新增、更新存取權或移除。",
      },
    },
  },
  ulkoasu: {
    label: "外觀",
    rows: {
      theme: {
        label: "佈景主題",
        desc: "「跟隨系統」會採用裝置的設定。只套用於此瀏覽器。",
      },
      language: {
        label: "語言",
        desc: "介面語言。套用於你的所有裝置。",
      },
    },
  },
  aanet: {
    label: "聲音",
    rows: {
      "attention-sound-on": {
        label: "聲音",
        desc: "代理完成工作或需要你注意時，播放簡短的提示音。預設關閉；套用於你的所有裝置。",
      },
      "attention-sound-default": {
        label: "提示音",
        desc: "共有十種提示音；點選就會播放並選用。",
      },
      "attention-sound-length": {
        label: "提示音長度",
        desc: "短或長，所有提示音共用同一個選擇。",
      },
      "attention-sound-in-view": {
        label: "正在檢視的對話",
        group: "何時播放",
        desc: "對話已在你眼前時保持安靜，或照樣播放。",
      },
      "attention-sound-night": {
        label: "夜間靜音",
        group: "何時播放",
        desc: "依裝置的當地時間，在你選擇的時段內保持安靜。",
      },
      "attention-sound-workspaces": {
        label: "工作區提示音",
        group: "工作區提示音",
        desc: "每個工作區使用不同的提示音，一聽就知道是哪個完成了。",
      },
      "attention-sound-device": {
        label: "此裝置上的聲音",
        group: "在此裝置上",
        desc: "只將此瀏覽器靜音。",
      },
      "attention-sound-volume": {
        label: "音量",
        group: "在此裝置上",
        desc: "此瀏覽器的音量和試聽。",
      },
    },
  },
  editori: {
    label: "編輯器",
    rows: {
      editor: {
        label: "工作區編輯器",
        desc: "在手機上一律使用CodeMirror 6。",
      },
    },
  },
  tila: {
    label: "儲存空間",
    rows: {
      usage: {
        label: "使用狀況",
        desc: "你的家目錄用了多少空間，還剩多少空間。",
      },
      trash: {
        label: "垃圾桶",
        group: "垃圾桶",
        desc: "已刪除但可以還原的工作區。",
      },
    },
  },
  kokeelliset: {
    label: "實驗功能",
    intro: "尚未完成，但已經可以試用的功能。這些選擇套用於你的所有裝置。",
    rows: {
      "quick-model-choice": {
        label: "快速選擇模型",
        desc: "無須捲動長清單，快速選擇模型及其推理強度。",
      },
      multiplayer: {
        label: "讓其他人加入對話",
        desc: "邀請此伺服器上的其他人加入你與代理的對話。",
      },
      "subscription-usage": {
        label: "訂閱用量",
        desc: "查看你的Claude訂閱已使用多少。",
      },
      "conversation-handoff": {
        label: "對話交接",
        desc: "代理可以在同一工作區的新對話中準備下一階段的工作。",
      },
      "microsoft-protected": {
        label: "受保護的Microsoft連線",
        desc: "登入時不讓代理看到登入資訊，並限制代理可以做什麼。",
      },
      "microsoft-folder-pin": {
        label: "伺服器上的Microsoft資料夾",
        desc: "將一個OneDrive或SharePoint資料夾保留在伺服器上。",
      },
      "open-question-pages": {
        label: "待答問題頁面",
        desc: "閱讀代理的說明，按下按鈕或用自己的話回答。",
      },
      "reply-display-hint": {
        label: "告訴代理哪些回覆的結尾已顯示",
        desc: "你的訊息可以告訴代理，最近有幾則回覆的結尾曾在此分頁中顯示。",
      },
      "line-review": {
        label: "審查變更",
        desc: "針對已變更檔案中的各行留言。",
      },
      "internal-sharing": {
        label: "伺服器內共用",
        desc: "與伺服器上選定的人共用產出。",
      },
      "following-shares": {
        label: "跟隨新版本的分享",
        desc: "選定的人可以從同一個分享看到代理的新版本。",
      },
      "antigravity-conversations": {
        label: "Antigravity對話",
        desc: "在對話中試用Antigravity。",
      },
      "site-rules": {
        label: "規則設定頁面",
        desc: "目前生效的規則及其來源，管理員可以編輯。",
      },
      "site-text": {
        label: "網站規則",
        desc: "為管理員開啟共用的網站規則編輯器。",
      },
      "site-api-keys": {
        label: "網站API金鑰",
        desc: "向伺服器管理員顯示共用的API金鑰設定。",
      },
      "taskfleet-owner-pi": {
        label: "私人Pi試用",
        desc: "在只有你能開啟的獨立對話中試用Pi。",
      },
      "worktree-cleanup-rule": {
        label: "工作樹清理規則",
        desc: "查看工作樹的檢查日期，以及工作副本為何保留。",
      },
      "explain-in-ordinary-use": {
        label: "日常使用中的說明",
        desc: "部分的名稱會擴展為說明，也可以把說明固定在原處。",
      },
      "agent-show": {
        label: "請代理程式顯示介面",
        desc: "請代理程式顯示瀏覽器或說明某個按鈕。",
      },
      "new-shell": {
        label: "新外殼",
        desc: "窄位置列，以及彙整等待事項、工作區和共用封存的工作區頁面。",
      },
      "side-answer": {
        label: "旁路回答",
        desc: "在工作進行時從旁邊問一個問題；回答顯示在訊息輸入框上方。",
      },
    },
  },
  palvelin: {
    label: "伺服器",
    rows: {
      "server-name": {
        label: "伺服器名稱",
        desc: "在側邊欄顯示給所有人看。",
      },
      "server-language": {
        label: "預設語言",
        desc: "尚未自行選擇語言的人所使用的語言。",
      },
      "server-version": {
        label: "版本",
        desc: "伺服器目前執行的版本。",
      },
      "server-release": {
        label: "伺服器更新",
        desc: "檢查Open Habitat是否有比目前執行中更新的版本。",
      },
      "server-ai": {
        label: "此伺服器上的AI",
        desc: "伺服器所在地，以及初始設定時提供的模型。",
      },
      "server-site-api-keys": {
        label: "網站API金鑰",
        desc: "設定共用的API金鑰，以及可以使用金鑰的位址。",
      },
    },
  },
  palvelinintegraatiot: {
    label: "整合",
    rows: {
      "server-google": {
        label: "Google",
        desc: "使用者能否在此伺服器上使用這項服務。",
      },
      "server-microsoft": {
        label: "Microsoft 365",
        desc: "使用者能否在此伺服器上使用這項服務。",
      },
      "server-apple": {
        label: "Apple（iCloud）",
        desc: "使用者能否在此伺服器上使用這項服務。",
      },
      "server-imap": {
        label: "電子郵件（IMAP）",
        desc: "使用者能否在此伺服器上使用這項服務。",
      },
      "server-caldav": {
        label: "日曆（CalDAV）",
        desc: "使用者能否在此伺服器上使用這項服務。",
      },
      "server-carddav": {
        label: "聯絡人（CardDAV）",
        desc: "使用者能否在此伺服器上使用這項服務。",
      },
      "server-dropbox": {
        label: "Dropbox",
        desc: "使用者能否在此伺服器上使用這項服務。",
      },
      "server-brave": {
        label: "Brave（網頁搜尋）",
        desc: "供本身沒有網頁搜尋功能的模型使用的共用搜尋金鑰。",
      },
    },
  },
  aiavain: {
    label: "AI金鑰",
    rows: {
      "site-key": {
        label: "網站AI金鑰",
        desc: "供沒有自己的訂閱或金鑰的使用者使用。",
      },
      "site-key-copies": {
        label: "已加入的使用者",
        desc: "在設定金鑰之前就加入，或收到舊金鑰的使用者。",
      },
    },
  },
  saneluavain: {
    label: "聽寫金鑰",
    rows: {
      "site-speech-key": {
        label: "共用的Soniox金鑰",
        desc: "沒有自己金鑰的使用者都用這組金鑰聽寫。",
      },
    },
  },
  kayttoonotto: {
    label: "初始設定",
    rows: {
      "onboarding-route": {
        label: "初始設定步驟",
        desc: "新使用者第一次登入時會經過的步驟。",
      },
      "onboarding-preview": {
        label: "使用者看到的畫面",
        desc: "新使用者看到的初始設定。",
      },
    },
  },
  kayttajat: {
    label: "使用者與存取權",
    rows: {
      "access-add": {
        label: "允許GitHub帳號",
        desc: "誰可以登入此伺服器。",
      },
      "access-people": {
        label: "使用者",
        desc: "已加入、尚未登入和已移除的使用者。",
      },
      "view-links-admin": {
        label: "已分享的連結",
        desc: "使用者分享的檢視畫面連結；可移除遭濫用的連結。",
      },
    },
  },
  keskustelut: {
    label: "對話",
    rows: {
      "live-limit-memory": {
        label: "記憶體",
        desc: "伺服器的記憶體，以及依上限計算可能用掉多少。",
      },
      "live-limit-default": {
        label: "每人上限",
        desc: "每個人可以同時有多少個對話在工作。",
      },
      "live-limit-people": {
        label: "使用者",
        desc: "為個別使用者設定專屬的上限。",
      },
    },
  },
  levy: {
    label: "磁碟空間",
    rows: {
      disk: { label: "磁碟", desc: "家目錄所在的磁碟。" },
      "default-limit": {
        label: "預設儲存配額",
        desc: "新使用者的儲存配額。不會變更現有使用者的配額。",
      },
      "user-limits": {
        label: "使用者儲存配額",
        desc: "每位使用者的儲存用量和配額。",
      },
    },
  },
  saannot: {
    label: "規則",
    rows: {
      "rule-ai-routes": {
        label: "AI服務",
        desc: "Habitat中可以使用哪些訂閱和API金鑰。",
      },
      "rule-own-keys": {
        label: "個人API金鑰",
        desc: "使用者是否可以使用自己依用量計費的金鑰。",
      },
      "rule-microsoft": {
        label: "Microsoft 365 存取上限",
        desc: "Habitat 允許的最高 Microsoft 365 存取等級。",
      },
      "rule-google": {
        label: "Google存取限制",
        desc: "允許完整或唯讀存取Google，也可以停用Google連線。",
      },
      "rule-dropbox": {
        label: "Dropbox存取限制",
        desc: "唯讀可檢視整個Dropbox，但不能修改。只限應用程式資料夾則可修改該資料夾的內容，但無法存取其他資料夾。",
      },
      "rule-mail": {
        label: "郵件、行事曆和聯絡人",
        desc: "Habitat中是否可以使用IMAP、CalDAV和CardDAV帳號（包括iCloud）。",
      },
      "rule-server-browser": {
        label: "伺服器瀏覽器",
        desc: "允許一般瀏覽器工作階段、使用不儲存的工作階段，或停用伺服器瀏覽器。",
      },
      "rule-own-machines": {
        label: "自己的電腦",
        desc: "是否允許透過 Habitat 的 Tailscale 連線存取自己的電腦。",
      },
      "rule-read-page": {
        label: "網頁閱讀器",
        desc: "代理是否能使用獨立的網頁閱讀工具。",
      },
      "rule-vscode": {
        label: "工作區VS Code",
        desc: "是否能透過伺服器上的VS Code開啟工作區。這不影響文字編輯器。",
      },
      "rule-editor": {
        label: "編輯器擴充功能",
        desc: "Habitat編輯器可以載入哪些擴充功能。",
      },
      "rule-schedules": {
        label: "排程執行",
        desc: "每位使用者可以啟用的排程數量。",
      },
      "rule-links": {
        label: "公開連結",
        desc: "檢視畫面和代理所提供檔案的公開連結，最多可以保持有效多久。",
      },
      "rule-shared": {
        label: "共用對話",
        desc: "是否可以邀請他人加入對話，以及是否可以授予對方完整存取權。",
      },
      "rule-experiments": {
        label: "實驗功能",
        desc: "使用者可以為自己開啟哪些實驗功能。",
      },
      "rule-files": {
        label: "代理提供的檔案",
        desc: "代理一次提供的檔案總大小上限。",
      },
    },
  },
});
