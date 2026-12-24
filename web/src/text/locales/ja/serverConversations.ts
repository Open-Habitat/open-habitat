import { locale } from "../../../i18n";
import { serverConversationsText } from "../../serverConversations";

export default locale("ja", serverConversationsText, {
  lead: "上限の対象は、同時に作業している会話の数です。開いている会話の数ではありません。休止中の会話は枠を使いません。会話が枠を使うのは、ターンの途中、回答を待っている間、会話が起動したバックグラウンドプロセスの実行中です。上限に達した人には、枠を使っている会話が表示され、どれかを停止できます。",
  memory: "メモリ",
  memoryDesc: (child) => `作業中の会話1件につき、約${child}を使います。`,
  capacity: (total, free) => `合計${total} · 空き${free}`,
  memoryUnknownDesc: (child) =>
    `サーバーのメモリを確認できませんでした。作業中の会話1件につき、約${child}を使います。`,
  meter: (used, worst, total) =>
    `現在の使用量${used}、全員が上限まで使った場合${worst} / ${total}`,
  usedNow: "サーバー全体の現在の使用量",
  worst: "全員が上限まで使った場合",
  conversations: (n) => `会話${n}件`,
  over: "上限の合計がサーバーのメモリを超えています。すべての会話が同時に作業しているわけではありませんが、同時に作業するとメモリが足りなくなります。",
  perPerson: "1人あたりの上限",
  perPersonDesc: "個別の上限がないユーザーに適用されます。",
  overHostDefault: (n) =>
    `サーバー自体の既定値${n}件を超えています。メモリが足りることを確認してください。`,
  unit: "件",
  people: "ユーザー",
  person: "ユーザー",
  limit: "上限",
  usesDefault: "既定",
  ownLimit: "個別の上限",
  personLimit: (name) => `上限：${name}`,
  toDefault: (limit) => `既定に戻す（${limit}）`,
  toDefaultFor: (name, limit) => `既定に戻す（${limit}）：${name}`,
  saving: "保存しています…",
  unavailable: "上限を読み込めませんでした。",
  refused: "上限は変更されませんでした。",
  uncertain:
    "変更できたか確認できませんでした。ページを再読み込みして、現在の上限を確認してください。",
});
