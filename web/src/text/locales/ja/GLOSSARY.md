# 日本語インターフェース用語集 / Japanese interface glossary

Translate the meaning of the US English, with the Finnish beside it, for someone using an AI tool in Japan. Know where the text stands (button, label, sentence, tooltip) before writing it, and rewrite the sentence rather than follow its English order. Never translate from the Chinese catalogs: words that share their characters differ in meaning. Do not make a warning sound more certain, softer or more reassuring than the original.

The product's words were checked against the Japanese texts of VS Code, GitLab, Claude Code and GitHub. Where those agree the glossary follows them; where they differ, the reason is given below the table.

| Concept | Preferred wording | Distinction |
|---|---|---|
| Agent / assistant | エージェント / アシスタント | Not AI助手, ボット. The SSH agent stays `SSHエージェント`. |
| Worker / named helper / parent agent | ワーカー / ヘルパー / 親エージェント | A worker is an agent another agent started. |
| Workspace / project / folder | ワークスペース / プロジェクト / フォルダ | Directory in a technical context: ディレクトリ. Home directory: ホームディレクトリ. |
| Conversation / message / reply | 会話 / メッセージ / 返信 | Not チャット, except the mode "chat only": チャットのみ. A session of a tool: セッション. An expired sign-in: サインインの有効期限. |
| New conversation / message field / draft | 新しい会話 / メッセージ欄 / 下書き | Any other text field: 入力欄. |
| Turn (one exchange) | ターン | "The turn ended": ターンが終了しました. |
| Your turn / Running / Quiet | あなたの番 / 実行中 / 休止中 | The sidebar's sections. In a sentence: 「あなたの番」に移す. |
| Agent working / waiting for you / done | 作業中 / 返答待ち / 完了 | An agent works (作業中); a command or process runs (実行中). Waiting for permission: 許可待ち. |
| Outputs / data for agents | 成果物 / エージェント用データ | Terminal output is 出力, never 成果物. |
| Agent instructions / guidance / note | エージェントへの指示 / 案内 / メモ | A command is コマンド, never 指示 or 命令. |
| Question / answer / approve | 質問 / 回答 / 承認 | Answering a question does not approve an action. |
| Thinking / thinking level / reply | 思考 / 思考レベル / 返信 | In progress: 考えています…. |
| Tool / tool call / skill / extension | ツール / ツール呼び出し / スキル / 拡張機能 | MCP server: MCPサーバー. |
| Model / provider / context window | モデル / プロバイダー / コンテキストウィンドウ | Default model: 既定のモデル. Fallback model: 代替モデル. |
| Token (model) / token (access) | トークン / アクセストークン | |
| Queue / outbox / to send / sent | キュー / 送信待ち / 送信予定 / 送信済み | Uncertain delivery: 送信できたか確認できません. |
| Send / try again / stop / cancel | 送信 / 再試行 / 停止 / キャンセル | 停止 ends the work; 一時停止 is only for something that is paused and can resume. |
| Steer / follow-up | 途中で指示 / 完了後に送信 | The two ways to send while the agent works. |
| Compact / handoff / recap | 圧縮 / 引き継ぎ / 要約 | Compaction shortens the agent's context; a recap is a short text for the person. |
| Go back here / earlier continuation | ここに戻る / 以前の続き | Not 戻る alone, which is the Back button. |
| Attach / upload / download / paste | 添付 / アップロード / ダウンロード / 貼り付け | Attachment: 添付ファイル. Clipboard: クリップボード. |
| Sidebar / pane / tab / menu / window | サイドバー / パネル / タブ / メニュー / ウィンドウ | |
| Settings / appearance / interface language | 設定 / 外観 / 表示言語 | System (a choice): システムに合わせる. Default: 既定. |
| Light / dark / contrast / theme | ライト / ダーク / コントラスト / テーマ | |
| Sign in / sign out / account / identity | サインイン / サインアウト / アカウント / ID情報 | Git identity: Gitの作成者情報. Username: ユーザー名. Passkey: パスキー. |
| Server / host / connection / device | サーバー / ホスト / 接続 / デバイス | Connect a service: 連携する or 接続する; a disconnected line: 切断. This device: このデバイス. |
| Own machine | 自分のコンピューター | The person's own computer reached over SSH, never the server. |
| Storage / quota / limit / disk | ストレージ / 割り当て / 上限 / ディスク | A provider's usage allowance: 使用枠. Memory: メモリ. Cache: キャッシュ. Free space (noun): 空き容量. |
| Browser / server browser / terminal / editor | ブラウザ / サーバーブラウザ / ターミナル / エディター | Shell: シェル. The server browser runs on the server and the agent can use it. |
| Link / invite / share | リンク / 招待 / 共有 | Public link: 公開リンク. A share as a thing: 共有. |
| Owner / participant / guest / administrator | 所有者 / 参加者 / ゲスト / 管理者 | Server operator: サーバーの運用担当者. User or person: ユーザー. |
| Allow / don't allow / permission / full rights | 許可 / 許可しない / 権限 / フルアクセス | Ask for permission: 許可を求める. A right someone holds: 権限. Confirmation: 確認. |
| Create / add / save / rename | 作成 / 追加 / 保存 / 名前を変更 | |
| Remove / delete / archive / restore | 外す / 削除 / アーカイブ / 復元 | 外す or 解除 where the thing itself stays (from a list, an account); 削除 where data goes. Revoke: 取り消す. State if irreversible: 元に戻せません. |
| Trash / empty the trash | ゴミ箱 / ゴミ箱を空にする | |
| Undo / open / show / search | 元に戻す / 開く / 表示 / 検索 | Discard changes: 変更を破棄. |
| View (made by an agent) | ビュー | A place in the interface: 画面. |
| Repository / clone / branch / commit | リポジトリ / クローン / ブランチ / コミット | Uncommitted: 未コミットの. Pull request: プルリクエスト. Merge: マージ. Push: プッシュ. Fetch: フェッチ. Pull: プル. |
| Worktree / diff / issue | ワークツリー / 差分 / イシュー | A file Git does not track: 未追跡のファイル. Code host: コードホスト. |
| Schedule / run / task / profile | スケジュール / 実行 / タスク / プロフィール | A run as a record: 実行履歴. An executable profile: プロファイル. |
| Explain mode / example / onboarding | 説明モード / 例 / 初期設定 | |
| File offer / share / following share | 提供ファイル / 共有 / 新しいバージョンを反映する共有 | A file offer is a file the agent hands to the person. |
| Site / site rules / site key | サイト / サイトのルール / サイトのキー | The installation as a whole, set by its administrator. |
| Integration / connection to a service | 外部サービス連携 / 接続 | |
| Experimental features / rules / Beta | 実験的機能 / ルール / Beta | Keep the badge `Beta`. |
| Dictation / recording / speech recognition | 音声入力 / 録音 / 音声認識 | |
| Offline / reconnect / refresh / reload | オフライン / 再接続 / 更新 / 再読み込み | An update of the software: アップデート. |
| File / document / size / time | ファイル / 文書 / サイズ / 時刻 | Duration: 時間. |
| Information / log / history | 情報 / ログ / 履歴 | |
| Process / background work | プロセス / バックグラウンド処理 | |
| Key / public key / credentials / secrets | キー / 公開鍵 / 認証情報 / シークレット | API key: APIキー. Private key: 秘密鍵. Passphrase: パスフレーズ. |
| Email / inbox / calendar / contacts | メール / 受信トレイ / カレンダー / 連絡先 | Email address: メールアドレス. |
| Notice / warning / error | お知らせ / 警告 / エラー | Browser notification: 通知. |

- **サインイン, not ログイン.** GitHub, GitLab, Microsoft and Apple write サインイン, and people sign in here with GitHub.
- **The long vowel stays on words from -er, -or, -ar** (サーバー, ユーザー, エディター, プロバイダー, コンピューター), as in VS Code and the 1991 cabinet notice. **ブラウザ and フォルダ are the exceptions**: Apple, Google and Claude write them without it, and they stand in narrow labels.
- **会話, not チャット or セッション.** The conversation is where the work is done and is kept; チャット sounds like small talk, and セッション is a tool's technical word.
- **休止中 for Quiet.** 待機中 would read as waiting for something, 停止中 as stopped and アーカイブ as put away. A quiet conversation simply has nothing going on.
- **途中で指示 for steer.** ステアリング and 誘導 say nothing to a reader; 割り込み suggests that the work stops, which it does not.
- **The sidebar's places are 予定, 接続先 and 自分の|ブラウザ** (`|` is a zero-width space). Five tiles share its width, and a tile breaks only between words: スケジュール and エージェントの接続先, as the pages themselves are called, push the last tile out of the rail.
- **成果物 for outputs.** It is the established word for what a build or an agent produces.

## Style

- Sentences are です・ます and end in 。, also in descriptions of a setting. Address the reader without あなた: leave the subject out, or write 自分の for what is theirs. 自分 points to the subject of its sentence, so where the agent, Habitat, an administrator or another person is the subject, the reader is あなた: エージェントは、あなたのユーザーとして動きます (自分の would be the agent's own). A cost says あなたに請求されます. あなたの番 is a fixed name.
- Buttons, menu items, headings and labels are short noun or verb forms without 。: 送信, 名前を変更, ゴミ箱を空にする. Not してください or する where the noun is enough (保存, not 保存する). A button that stops, deletes or restores something names it: ワークスペースを削除.
- A question before an action asks plainly: 「…を削除しますか？」. Requests are …してください. Avoid …していただく, …させていただきます and ございます. お…ください only in the set phrases もう一度お試しください and お待ちください.
- `…できません` for a limitation, `…できませんでした` when an attempt failed, `…しています…` or `…中` for ongoing work, `…はありません` or `まだ…ありません` for an empty state. Prefer the active する/します to されます when the agent or the person is the one who acts, and say who: エージェントが, 所有者が, このサーバーのユーザー全員が.
- Who can see, who can act, under whose account and what cannot be undone is said exactly as in the original. 削除 is not 非表示, 外す is not 削除, and できなくなります is not できない場合があります.
- Keep names of settings and sections exactly as in `settingsIndex.ts` and quote them in 「」 inside a sentence. A path in the interface: 「設定 › 外観」.
- A name of a setting must not read as a command: エージェントが提供するファイル, not ファイルを提供.
- Avoid chains of の and of katakana nouns: add a particle or a verb. Katakana compounds are written together without ・ or a space (サーバーブラウザ, コンテキストウィンドウ); in a narrow label prefer the shorter word.
- 〜的な, 〜において, 〜することができます, 〜を行います and 〜に関して usually shorten: 〜で, 〜できます, 〜します, 〜の.
- Counts: 件 for messages, conversations, notices, results, workers and processes; 個 for files, workspaces, worktrees and skills; 人 for people; 台 for devices and machines; 回 for times; 日, 時間, 分, 秒 for durations.
- Common words in kana: ください, すべて, できる, ため, とき, こと, もの, まで, ほか, さらに, すでに, まだ, もう一度, および, または. In kanji: 後で → あとで, 出来る → できる, 無い → ない, 下さい → ください, 全て → すべて, 既に → すでに, 我々 is not used.

## Characters and punctuation

- Full width: 、 。 「」 『』 （） ： ？ and katakana. Half width: Latin letters, digits, `%`, `/`, `+` and everything inside a path, command, key name or address. Never half-width katakana, full-width digits, `，`, `．` or “”.
- ！ is not used. ？ only ends a real question. … is one character (U+2026).
- No typed space between Japanese and Latin letters or digits: the browser sets the gap (`text-autospace`). `Pi を再読み込み` is wrong, `Piを再読み込み` is right. Keep a space that belongs to a name, a key sequence or the layout, and between two Latin words. No space after full-width punctuation. Parentheses are （） also around Latin text in a Japanese sentence.
- A list inside a sentence takes 、; the separator ` · ` stays where the source has it, with its spaces.
- Dates and numbers that the source formats with `formatDate` or `formatNumber` stay so. Durations: 3分前, 2時間5分, 14秒.
- Preserve Open Habitat, Habitat, Pi, GitHub, Git, model and vendor names, MCP, OAuth, SSH, API, commands, file names, keyboard legends (Enter, Esc), route slugs, paths, flags and identifiers. When a sentence names a button of another vendor's console, keep the label the source keeps.

## Code

- Keep the TypeScript function signature, branches, JSX slots, formatting calls and return type; translate only the wording. Japanese does not inflect for number: write one form with a counter, but keep branches that distinguish states. When a branch joins a prefix and a sentence, write whole natural sentences for each branch.
- Japanese puts the verb last, so an argument often moves to the front: `${name}を削除しますか？`. Quote a name inside a sentence in 「」 when it could be read as part of the sentence. No を or は after a value that may be a whole sentence.
- An English fallback such as `label.toLowerCase()` has no meaning here: use the label as it is.
