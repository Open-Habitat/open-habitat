import { locale } from "../../../i18n";
import { capacityRefusalText } from "../../capacityRefusal";

export default locale("ja", capacityRefusalText, {
  installation: (limit, n) =>
    `管理者が設定した、同時に作業できる会話の上限は${limit}件です。すでに${n}件が作業中です。`,
  own: (limit, n) =>
    `管理者があなたに設定した上限では、同時に作業できる会話は${limit}件までです。すでに${n}件が作業中です。`,
  server: (limit, n) =>
    `このサーバーで同時に作業できる会話の上限は${limit}件です。すでに${n}件が作業中です。`,
  scope:
    "上限の対象は同時に作業している会話の数で、開いている会話の数ではありません。休止中の会話は枠を使いません。",
  stillFull: "再試行しましたが、まだ空きがありません。",
  who: "枠を使っている会話",
  changeLimitAdmin: "上限を変更（管理者）",
  changeLimit: "上限を変更",
  room: "枠が空きました",
  roomText: (n, limit) =>
    `${n}件の会話が作業中で、上限は${limit}件です。メッセージは残っています。`,
  start: "会話を開始",
  windowTitle: (n, limit) => `現在作業中 · ${n}/${limit}`,
  windowLabel: "現在作業中",
  windowDesc:
    "会話が枠を使うのは、ターンの進行中、回答を待っている間、または会話が起動したバックグラウンドプロセスの実行中です。停止した会話は、次のメッセージを送ると再開します。",
  thisWorkspace: (name, n) => `${name}（このワークスペース） · ${n}`,
  workspace: (name, n) => `${name} · ${n}`,
  otherPlace: "その他の場所",
  inWorkspace: (name, n) => `${name}：${n}`,
  unknown: "状態不明",
  stopTurn: "ターンを停止",
  stopProcess: "プロセスを停止",
  stop: "停止",
  stopping: "停止しています…",
  stopped: "停止しました · 枠が空きました",
  stopFailed: "停止できたか確認できませんでした。",
  done: "完了",
});
