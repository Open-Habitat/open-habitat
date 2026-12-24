import { locale } from "../../../i18n";
import { serverAIText } from "../../serverAI";

export default locale("ja", serverAIText, {
  title: "このサーバーのAI",
  region: "サーバーの所在地",
  world: "モデルの系統",
  regions: { global: "中国本土以外", mainland_china: "中国本土" },
  worlds: { cn: "中国のモデル", west: "欧米のモデル", both: "両方" },
  endpoints: {
    world: "グローバル",
    "mainland-china": "中国本土",
    singapore: "シンガポール",
    beijing: "北京",
  },
  accountRegion: "アカウントの地域",
  regionAndPlan: "アカウントの地域とプラン",
  lead: "新しいユーザーに提示するAIアカウントを、この選択で絞り込みます。すでに使っているモデルの接続を解除したり、使えなくしたりはしません。",
  china: "中国本土のサーバーでは、初期設定で中国のモデルだけを提示します。",
  save: "保存",
  saved: "保存しました。",
  loading: "AIの設定を読み込んでいます…",
  unavailable:
    "AIの設定を取得できません。変更する前に、もう一度読み込んでください。",
  saveUnknown:
    "AIの設定を保存できたか確認できません。現在の設定を読み込んで確認してください。",
  retry: "再読み込み",
  refused: "サーバーが変更を受け付けませんでした。",
  conflict:
    "先に、初期設定で提示するモデルを変更するか、サイトのキーを削除してください。現在の選択は、このモデルの系統に含まれません。",
  open: "サーバーの設定で変更",
  summary: (region, world) => `${region} · ${world}`,
  plan: "サブスクリプションのキー",
  providerLink: "プロバイダーのサイトを開く",
  billedBy: (name) => `サブスクリプションの料金は${name}から請求されます。`,
  subscriptionNote:
    "SuperGrokでのサインインは、利用規約がHabitatでの利用を明確に認めていないため、提供していません。Google AI Proには、この用途に合うサインイン方法がありません。",
});
