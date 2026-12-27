import { settingsIndexLocale } from "../../settingsIndex";

export default settingsIndexLocale("ja", {
  tili: {
    label: "アカウント",
    rows: {
      account: {
        label: "プロフィールとサインアウト",
        desc: "GitHubから取得した名前と画像。このブラウザからのサインアウト。",
      },
      "git-identity": {
        label: "Gitの作成者情報",
        desc: "コミットの作成者。グローバルの~/.gitconfigファイルに保存します。",
      },
      "sign-in": {
        label: "サインイン",
        desc: "パスキーの名前の変更、削除、追加。",
      },
      instructions: {
        label: "エージェントへの指示",
        desc: "エージェントが会話の開始時に毎回読むメモ。PiとClaudeは同じファイルを読みます。",
      },
    },
  },
  laitteet: {
    label: "デバイス",
    rows: {
      "device-link": {
        label: "スマートフォンでサインイン",
        desc: "コードを表示し、GitHubにもう一度サインインせずに別のデバイスでHabitatを開きます。",
      },
      sessions: {
        label: "サインイン中のデバイス",
        desc: "サインインしているブラウザとスマートフォン。デバイスごとにサインアウトできます。",
      },
    },
  },
  avaimet: {
    label: "キー",
    intro:
      "このアカウントのSSHとageの公開鍵。アクセス権やシークレットの設定で管理者が必要とします。",
    rows: {
      "account-keys": {
        label: "アカウントの公開鍵",
        desc: "SSHとageの鍵の公開部分とフィンガープリント。鍵がない場合は、このアカウント用に作成できます。",
      },
    },
  },
  vaaralliset: {
    label: "リスクのある機能",
    intro:
      "初期状態ではオフです。どの機能も、Habitatの外にあるものがエージェントの動作に影響するようになります。",
    rows: {
      "conversation-links": {
        label: "会話リンク",
        desc: "リンクを開くと、自分のワークスペースに新しい会話が作られ、用意されたメッセージがメッセージ欄に入ります。",
      },
    },
  },
  tekoaly: {
    label: "AI",
    intro:
      "エージェントが使うモデルと、それを提供するサブスクリプションやキー。",
    rows: {
      "default-model": {
        label: "既定のモデル",
        desc: "新しい会話のモデルと思考レベル。",
      },
      models: {
        label: "モデル",
        desc: "モデルのマイリストと、それぞれの既定の思考レベル。",
      },
      "agent-work": {
        label: "エージェントの作業",
        desc: "会話での思考とツールの表示の初期状態。",
      },
      chatgpt: {
        label: "ChatGPTサブスクリプション",
        group: "サブスクリプション",
        desc: "ChatGPTのサブスクリプション（Codex）でサインインすると、そのモデルを選べるようになります。",
      },
      claude: {
        label: "Claudeサブスクリプション",
        group: "サブスクリプション",
        desc: "Claudeのサブスクリプションでサインインすると、そのモデルを選べるようになります。",
      },
      "google-ai": {
        label: "Google AI Ultraプラン",
        group: "サブスクリプション",
        desc: "Google AI Ultraを接続済みの場合に、状態の確認や再サインインができます。",
      },
      "api-keys": {
        label: "APIキー",
        group: "APIキー",
        desc: "プロバイダーごとの自分のキー。利用料金はキーの所有者に請求されます。",
      },
    },
  },
  tilannekatsaus: {
    label: "要約",
    intro:
      "会話に戻ったときに、どこまで進んでいるかを短くまとめます。会話の履歴には保存されますが、エージェントの記憶には入りません。",
    rows: {
      "recap-automatic": {
        label: "自動要約",
        desc: "要約を自動で作成するか、自動要約をオフにします。",
      },
      "recap-delay": {
        label: "要約までの時間",
        desc: "会話に動きがないままこの時間が過ぎると、会話の上に要約カードが自動で表示されます。",
      },
      "recap-model": {
        label: "モデル",
        desc: "要約を作成するモデル。FableとOpusのモデルは使いません。",
      },
      "recap-level": {
        label: "要約の範囲",
        group: "範囲",
        desc: "要約のために読む量と書く量。",
      },
      "recap-messages": {
        label: "読むメッセージ",
        group: "範囲",
        desc: "自分の最近のメッセージとエージェントの返信。",
      },
      "recap-history": {
        label: "読む履歴の上限",
        group: "範囲",
        desc: "上限に達すると、古いメッセージから除外します。",
      },
      "recap-message": {
        label: "メッセージ1件あたりの上限",
        group: "範囲",
        desc: "長いメッセージは先頭部分だけを読みます。",
      },
      "recap-turns": {
        label: "最初の要約の時期",
        group: "範囲",
        desc: "質問と回答がこの回数に達してから作成します。",
      },
      "recap-words": {
        label: "要約の長さ",
        group: "範囲",
        desc: "行ったことを1文または数文でまとめます。",
      },
      "recap-next": {
        label: "「次」の行",
        group: "範囲",
        desc: "次のステップまたは妨げになっていることを1つ。",
      },
      "recap-response": {
        label: "応答の上限",
        group: "範囲",
        desc: "モデルの応答はここで打ち切られます。",
      },
    },
  },
  sanelu: {
    label: "音声入力",
    rows: {
      "speech-key": {
        label: "Sonioxのキー",
        desc: "自分または管理者のキー。音声入力で話した内容をメッセージ欄に入力するために使います。",
      },
    },
  },
  kaytto: {
    label: "使用状況",
    rows: {
      "site-api-own-use": {
        label: "サーバーのサービス",
        desc: "サーバーのサービスの自分の使用状況と、自分に適用される1日の上限。",
      },
    },
  },
  koodipalvelut: {
    label: "コードホスト",
    intro:
      "ワークスペースのクローン元で、エージェントのプッシュ先でもあるサービス。",
    rows: {
      github: {
        label: "GitHub",
        desc: "ワークスペースのクローンとエージェントのプッシュに使うサインイン。",
      },
      gitea: {
        label: "Gitea",
        desc: "Giteaサーバーのアクセストークン。",
      },
      gitlab: {
        label: "GitLab",
        desc: "GitLabサーバーのアクセストークン。",
      },
      workspaces: {
        label: "取り込んだワークスペース",
        group: "取り込んだワークスペース",
        desc: "各ワークスペースの同期に使うサービスの認証情報。",
      },
    },
  },
  tiedot: {
    label: "エージェント用データ",
    intro: "エージェントが使えるメール、カレンダー、連絡先、ファイル。",
    rows: {
      google: {
        label: "Google",
        desc: "Gmail、カレンダー、連絡先、ドライブ。",
      },
      atlassian: {
        label: "Atlassian",
        desc: "エージェントが使うJiraとConfluence。",
      },
      trello: {
        label: "Trello",
        desc: "エージェントが使うTrelloのボードとカード。",
      },
      iprally: {
        label: "IPRally",
        desc: "自分のIPRallyアカウントを使った、エージェント用の特許検索。",
      },
      microsoft: {
        label: "Microsoft 365",
        desc: "Outlook、予定表、連絡先、OneDrive、SharePoint。",
      },
      "protected-microsoft": {
        label: "保護されたMicrosoft接続",
        desc: "自分のMicrosoftアカウントでエージェントができることを決めます。",
      },
      apple: {
        label: "Apple（iCloud）",
        desc: "App用パスワードを使ったiCloudのメール、カレンダー、連絡先。",
      },
      dropbox: {
        label: "Dropbox",
        desc: "ファイルをホームディレクトリに同期します。",
      },
      imap: {
        label: "メール（IMAP）",
        desc: "ユーザー名とパスワードで接続するメールサーバー。",
      },
      caldav: {
        label: "カレンダー（CalDAV）",
        desc: "FastmailやNextcloudなど、ほかのサービスのカレンダー。",
      },
      carddav: {
        label: "連絡先（CardDAV）",
        desc: "FastmailやNextcloudなど、ほかのサービスの連絡先。",
      },
      slack: {
        label: "Slack",
        desc: "Slackのチャンネルとメッセージへの読み取り専用アクセス。",
      },
      "web-search": {
        label: "ウェブ検索（Brave）",
        desc: "ウェブ検索機能を持たないモデル用の検索キー。",
      },
    },
  },
  omatkoneet: {
    label: "自分のコンピューター",
    intro:
      "エージェントは、あなたのTailscaleネットワークを通じて、あなたのコンピューターをSSHで使えます。",
    rows: {
      "own-machines-tailscale": {
        label: "Tailscale",
        desc: "自分のTailscaleネットワークにあるHabitat専用デバイスの接続と切断。",
      },
      "own-machines": {
        label: "コンピューター",
        desc: "エージェントが接続できるコンピューターの追加、アクセス権の更新、取り外し。",
      },
    },
  },
  ulkoasu: {
    label: "外観",
    rows: {
      theme: {
        label: "テーマ",
        desc: "「システムに合わせる」ではデバイスの設定に従います。このブラウザに適用されます。",
      },
      language: {
        label: "言語",
        desc: "表示言語。自分のすべてのデバイスに適用されます。",
      },
    },
  },
  aanet: {
    label: "サウンド",
    rows: {
      "attention-sound-on": {
        label: "サウンド",
        desc: "エージェントが作業を終えたときや、対応が必要なときに短い音を鳴らします。初期状態ではオフで、自分のすべてのデバイスに適用されます。",
      },
      "attention-sound-default": {
        label: "音の種類",
        desc: "10種類の音。押すと再生され、その音が選ばれます。",
      },
      "attention-sound-length": {
        label: "音の長さ",
        desc: "短いか長いか。すべての音に共通の設定です。",
      },
      "attention-sound-in-view": {
        label: "表示中の会話",
        group: "鳴らすタイミング",
        desc: "その会話をすでに表示しているときに、鳴らさないか、それでも鳴らすか。",
      },
      "attention-sound-night": {
        label: "夜間は鳴らさない",
        group: "鳴らすタイミング",
        desc: "デバイスの時計で、指定した時間帯は鳴らしません。",
      },
      "attention-sound-workspaces": {
        label: "ワークスペースごとの音",
        group: "ワークスペースごとの音",
        desc: "ワークスペースごとに音を変えると、どれが終わったかを音で区別できます。",
      },
      "attention-sound-device": {
        label: "このデバイスのサウンド",
        group: "このデバイス",
        desc: "このブラウザだけを消音します。",
      },
      "attention-sound-volume": {
        label: "音量",
        group: "このデバイス",
        desc: "このブラウザの音量とテスト音。",
      },
    },
  },
  editori: {
    label: "エディター",
    rows: {
      editor: {
        label: "ワークスペースのエディター",
        desc: "スマートフォンでは常にCodeMirror 6を使います。",
      },
    },
  },
  tila: {
    label: "ストレージ",
    rows: {
      usage: {
        label: "使用量",
        desc: "ホームディレクトリの使用量と空き容量。",
      },
      trash: {
        label: "ゴミ箱",
        group: "ゴミ箱",
        desc: "復元できる、削除したワークスペース。",
      },
    },
  },
  kokeelliset: {
    label: "実験的機能",
    intro:
      "未完成ですが、すでに試せる機能です。選択は自分のすべてのデバイスに適用されます。",
    rows: {
      "quick-model-choice": {
        label: "モデルのすばやい選択",
        desc: "長いリストをスクロールせず、モデルと思考レベルをすばやく選びます。",
      },
      multiplayer: {
        label: "会話へのほかの人の参加",
        desc: "このサーバーのほかのユーザーを、エージェントとの会話に招待します。",
      },
      "subscription-usage": {
        label: "サブスクリプションの使用量",
        desc: "Claudeのサブスクリプションをどれだけ使ったかを確認できます。",
      },
      "conversation-handoff": {
        label: "会話の引き継ぎ",
        desc: "エージェントが、同じワークスペースの新しい会話に次の段階を準備できます。",
      },
      "microsoft-protected": {
        label: "保護されたMicrosoft接続",
        desc: "エージェントに見られずにサインインし、エージェントができることを制限します。",
      },
      "microsoft-folder-pin": {
        label: "サーバー上のMicrosoftフォルダ",
        desc: "OneDriveまたはSharePointのフォルダを1つ、サーバーに置いておきます。",
      },
      "open-question-pages": {
        label: "未回答の質問のページ",
        desc: "エージェントの説明を読み、ボタンまたは自分の言葉で回答します。",
      },
      "reply-display-hint": {
        label: "返信の末尾が表示されたことをエージェントに伝える",
        desc: "最近の返信のうち何件の末尾がこのタブに表示されたかを、メッセージと一緒にエージェントに伝えられます。",
      },
      "line-review": {
        label: "変更のレビュー",
        desc: "変更されたファイルの行にコメントします。",
      },
      "internal-sharing": {
        label: "サーバー内での共有",
        desc: "サーバーの特定のユーザーに成果物を共有します。",
      },
      "following-shares": {
        label: "新しいバージョンを反映する共有",
        desc: "選んだユーザーは、同じ共有からエージェントの新しいバージョンを見られます。",
      },
      "antigravity-conversations": {
        label: "Antigravityの会話",
        desc: "会話でAntigravityを試します。",
      },
      "site-rules": {
        label: "ルールの設定ページ",
        desc: "有効なルールとその出どころ。管理者は編集もできます。",
      },
      "site-text": {
        label: "サイトのルール",
        desc: "管理者向けに、共通のサイトルールのエディターを開きます。",
      },
      "site-api-keys": {
        label: "サイトのAPIキー",
        desc: "サーバーの管理者に、共有APIキーの設定を表示します。",
      },
      "taskfleet-owner-pi": {
        label: "自分だけのPi試用",
        desc: "自分だけが開ける別の会話でPiを試します。",
      },
      "worktree-cleanup-rule": {
        label: "ワークツリーの整理ルール",
        desc: "ワークツリーの確認日と、チェックアウトが残っている理由を確認できます。",
      },
      "explain-in-ordinary-use": {
        label: "ふだんの操作で出る説明",
        desc: "部分の名前が説明に変わり、説明をその部分に固定できます。",
      },
      "agent-show": {
        label: "エージェントに表示を頼む",
        desc: "エージェントにブラウザの表示やボタンの説明を頼めます。",
      },
      "new-shell": {
        label: "新しいシェル",
        desc: "場所の列と、待ち事項・ワークスペース・共通のアーカイブをまとめたワークスペースページ。",
      },
      "side-answer": {
        label: "補足回答",
        desc: "作業の途中で横から1つ質問します。回答はメッセージ欄の上に表示されます。",
      },
    },
  },
  palvelin: {
    label: "サーバー",
    rows: {
      "server-name": {
        label: "サーバー名",
        desc: "全員のサイドバーに表示されます。",
      },
      "server-language": {
        label: "既定の言語",
        desc: "自分で言語を選んでいないユーザーに使う言語。",
      },
      "server-version": {
        label: "バージョン",
        desc: "サーバーで現在動いているバージョン。",
      },
      "server-release": {
        label: "サーバーのアップデート",
        desc: "動作中のバージョンより新しいOpen Habitatのリリースがあるか確認します。",
      },
      "server-ai": {
        label: "このサーバーのAI",
        desc: "サーバーの所在地と、初期設定で提示するモデル。",
      },
      "server-site-api-keys": {
        label: "サイトのAPIキー",
        desc: "共有APIキーと、それを使える宛先を設定します。",
      },
    },
  },
  palvelinintegraatiot: {
    label: "外部サービス連携",
    rows: {
      "server-google": {
        label: "Google",
        desc: "このサーバーのユーザーがこのサービスを使えるかどうか。",
      },
      "server-microsoft": {
        label: "Microsoft 365",
        desc: "このサーバーのユーザーがこのサービスを使えるかどうか。",
      },
      "server-apple": {
        label: "Apple（iCloud）",
        desc: "このサーバーのユーザーがこのサービスを使えるかどうか。",
      },
      "server-imap": {
        label: "メール（IMAP）",
        desc: "このサーバーのユーザーがこのサービスを使えるかどうか。",
      },
      "server-caldav": {
        label: "カレンダー（CalDAV）",
        desc: "このサーバーのユーザーがこのサービスを使えるかどうか。",
      },
      "server-carddav": {
        label: "連絡先（CardDAV）",
        desc: "このサーバーのユーザーがこのサービスを使えるかどうか。",
      },
      "server-dropbox": {
        label: "Dropbox",
        desc: "このサーバーのユーザーがこのサービスを使えるかどうか。",
      },
      "server-brave": {
        label: "Brave（ウェブ検索）",
        desc: "ウェブ検索機能を持たないモデル用の共有検索キー。",
      },
    },
  },
  aiavain: {
    label: "AIキー",
    rows: {
      "site-key": {
        label: "サイトのAIキー",
        desc: "自分のサブスクリプションもキーも持っていないユーザー用のキー。",
      },
      "site-key-copies": {
        label: "参加済みのユーザー",
        desc: "キーの設定前に参加したユーザーと、以前のキーを受け取ったユーザー。",
      },
    },
  },
  saneluavain: {
    label: "音声入力のキー",
    rows: {
      "site-speech-key": {
        label: "共有Sonioxキー",
        desc: "自分のキーを持っていない全員が、音声入力にこのキーを使います。",
      },
    },
  },
  kayttoonotto: {
    label: "初期設定",
    rows: {
      "onboarding-route": {
        label: "初期設定の手順",
        desc: "新しいユーザーが最初のサインインで進む手順。",
      },
      "onboarding-preview": {
        label: "ユーザーから見た画面",
        desc: "新しいユーザーに表示される初期設定。",
      },
    },
  },
  kayttajat: {
    label: "ユーザーとアクセス",
    rows: {
      "access-add": {
        label: "GitHubアカウントを許可",
        desc: "サーバーにサインインできる人。",
      },
      "access-people": {
        label: "ユーザー",
        desc: "参加済み、未サインイン、削除済みのユーザー。",
      },
      "view-links-admin": {
        label: "共有リンク",
        desc: "ユーザーが共有したビューへのリンク。悪用されているものは削除できます。",
      },
    },
  },
  saannot: {
    label: "ルール",
    rows: {
      "rule-ai-routes": {
        label: "AIサービス",
        desc: "Habitatで使えるサブスクリプションとAPIキー。",
      },
      "rule-own-keys": {
        label: "個人のAPIキー",
        desc: "ユーザーが自分のキーを使えるかどうか。料金は使用量に応じて請求されます。",
      },
      "rule-microsoft": {
        label: "Microsoft 365のアクセス上限",
        desc: "Habitatで許可するMicrosoft 365の最も高いアクセスレベル。",
      },
      "rule-google": {
        label: "Googleのアクセス上限",
        desc: "Googleへのフルアクセスまたは読み取り専用を許可するか、Googleとの接続をオフにします。",
      },
      "rule-dropbox": {
        label: "Dropboxのアクセス上限",
        desc: "「読み取り専用」はDropbox全体が対象で、変更はできません。「アプリフォルダのみ」はそのフォルダの変更だけができ、ほかのフォルダにはアクセスできません。",
      },
      "rule-mail": {
        label: "メール、カレンダー、連絡先",
        desc: "iCloudを含むIMAP、CalDAV、CardDAVのアカウントをHabitatで使えるかどうか。",
      },
      "rule-server-browser": {
        label: "サーバーブラウザ",
        desc: "通常のブラウザセッションを許可するか、使い捨てのセッションを使うか、サーバーブラウザをオフにします。",
      },
      "rule-own-machines": {
        label: "自分のコンピューター",
        desc: "ユーザーがHabitatのTailscale接続で自分のコンピューターに接続できるかどうか。",
      },
      "rule-read-page": {
        label: "ページリーダー",
        desc: "ウェブページを読む専用のツールをエージェントが使えるかどうか。",
      },
      "rule-vscode": {
        label: "ワークスペースのVS Code",
        desc: "ワークスペースをサーバーのVS Codeで開けるかどうか。テキストエディターには影響しません。",
      },
      "rule-editor": {
        label: "エディターの拡張機能",
        desc: "Habitatのエディターが読み込める拡張機能。",
      },
      "rule-schedules": {
        label: "スケジュール実行",
        desc: "1人あたりの有効なスケジュールの数。",
      },
      "rule-links": {
        label: "公開リンク",
        desc: "ビューや提供ファイルへの公開リンクの最長有効期間。",
      },
      "rule-shared": {
        label: "共有の会話",
        desc: "ユーザーがほかの人を会話に招待できるか、またフルアクセスを与えられるか。",
      },
      "rule-experiments": {
        label: "実験的機能",
        desc: "ユーザーが自分でオンにできる実験的機能。",
      },
      "rule-files": {
        label: "提供ファイル",
        desc: "1回に提供できるファイルの最大合計サイズ。",
      },
    },
  },
  keskustelut: {
    label: "会話",
    rows: {
      "live-limit-memory": {
        label: "メモリ",
        desc: "サーバーのメモリと、上限まで使った場合の使用量。",
      },
      "live-limit-default": {
        label: "1人あたりの上限",
        desc: "1人が同時に作業させられる会話の数。",
      },
      "live-limit-people": {
        label: "ユーザー",
        desc: "ユーザー個別の上限。",
      },
    },
  },
  levy: {
    label: "ディスク容量",
    rows: {
      disk: {
        label: "ディスク",
        desc: "ホームディレクトリがあるディスク。",
      },
      "default-limit": {
        label: "既定の上限",
        desc: "新しいユーザーの上限。既存のユーザーの上限は変わりません。",
      },
      "user-limits": {
        label: "ユーザーごとの上限",
        desc: "各ユーザーの使用量と上限。",
      },
    },
  },
});
