import { locale } from "../../../i18n";
import { helperArchiveText } from "../../helperArchive";

export default locale("ja", helperArchiveText, {
  incomplete:
    "一部のヘルパーの状態を読み取れなかったため、この一覧に出ていないものがあるかもしれません。",
  loading: "ヘルパーの状態を読み取っています…",
  close: "閉じる",
  branch: "ブランチを開く",
  branchTitle: "ヘルパーのブランチ",
  branchUnavailable: "ブランチの詳細は取得できません。",
  restored: "アーカイブから復元 · ヘルパーは起動せずに戻りました",
  working: (n) => `ラウンド${n}は未完了 · ブランチに残ります`,
  unlanded: (n) => `ラウンド${n}は報告済み · 作業はブランチにあり、未マージ`,
  unconfirmed: "マージを確認できていません",
  landed: "報告済みのラウンドはマージ済み",
  source: "元のブランチ",
  worktree: "ワークツリー",
});
