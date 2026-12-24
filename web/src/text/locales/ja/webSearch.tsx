import { locale } from "../../../i18n";
import { webSearchText } from "../../webSearch";

const list = (names: string[]) => names.join("、");

export default locale("ja", webSearchText, {
  search: "ウェブ検索",
  offered: "提供中",
  notOffered: "提供なし",
  notInUse: "未使用",
  inUse: "使用中",
  notAnswering: "応答なし",
  setKey: "キーを設定…",
  addKeyDots: "キーを追加…",
  keyMenu: "キー",
  keyMenuOf: (service) => `検索キー：${service}`,
  changeKeyDots: "キーを変更…",
  removeKey: "キーを削除",
  siteRow: (suffix, date) => `共有キー …${suffix} · ${date}`,
  siteRowNone: "ウェブ検索。共有キーはありません。",
  serviceOther: (service) =>
    `${service}を使用中です。ここにキーを設定すると置き換わります。`,
  replacesSite: (other) =>
    `検索で使えるサービスは一度に1つだけのため、保存すると${other}の共有キーが置き換わります。配布済みの${other}キーも、キーを変更したときと同じように置き換わります。`,
  replacesOwn: (other) =>
    `検索で使えるサービスは一度に1つだけのため、保存すると自分の${other}キーが置き換わります。`,
  siteDialog: (service) => `${service}の共有キー`,
  personDialog: (service) => `${service}のキー`,
  siteKeyState: (service, suffix, date) =>
    `${service} …${suffix}、${date}に使用開始。`,
  siteIntro:
    "自分の検索キーを持っていないユーザー全員が、このキーでウェブを検索します。利用料金は、このキーを設定した管理者に請求されます。",
  siteSaveNote:
    "保存すると、キーで1回検索して確認し、そのあと参加済みのユーザーに配布します。保存したキーは二度と表示されません。",
  giving: "キーを確認し、参加済みのユーザーに配布しています…",
  siteRemoved: "共有キーを削除しました。",
  siteNative:
    "ChatGPTやClaudeのサブスクリプションなど、ウェブ検索機能を持つモデルは自分で検索し、このキーを使いません。",
  siteCopy: "全員のエージェントが、このキーで検索できます。",
  siteJoined:
    "参加済みのユーザーにはすぐに、新しいユーザーには最初のサインイン時に配布されます。",
  siteLimit:
    "キーの1か月の利用枠は全員で共有します。利用枠を超えた検索の料金は、このキーを設定した管理者に請求されます。請求の設定がない場合は、検索できなくなります。",
  siteReadFailed: "共有の検索キーを読み取れませんでした。",
  given: {
    seeded: "人にキーを配布",
    replaced: "人は以前のキーを新しいキーに置き換え",
    already_current: "人は配布済み",
    kept: "人は自分のキーを使用",
    not_reached: "人には配布できず",
    unknown: "人は結果を確認できず",
  },
  missed:
    "配布できなかったユーザーには、キーをもう一度保存すると配布されます。",
  notGiven:
    "キーは保存しましたが、参加済みのユーザーには配布できませんでした。キーをもう一度保存すると配布されます。",
  admins: (suffix) => `管理者のキー …${suffix}`,
  own: (suffix) => `自分のキー …${suffix}`,
  addOwn: "自分のキーを追加",
  replace: "キーを変更",
  remove: "削除",
  refused: (service, day) =>
    `${day}の前回の検索で${service}がキーを拒否したため、エージェントはこのキーで検索できません。キーが取り消されたか、利用枠を使い切った可能性があります。`,
  users: (needers, natives) =>
    (needers.length
      ? `${list(needers)}のモデルは、このキーで検索します。`
      : "現在、このキーが必要なモデルはありません。") +
    (natives.length ? `${list(natives)}は自分の検索機能を使います。` : ""),
  usersUnknown: "ウェブ検索機能を持たないモデルが、このキーで検索します。",
  tileNeed: (names) =>
    `${list(names)}のモデルは、キーがないとウェブを検索できません。`,
  tileCovered: (names) =>
    `${list(names)}は自分の検索機能を使うため、現在、キーは必要ありません。`,
  tileReplaces: (other) => `設定すると、自分の${other}キーが置き換わります。`,
  tilePlain: "検索機能を持たないモデルのためのウェブ検索。",
  usedFor:
    "キーを使うのは、ウェブ検索機能を持たないモデルだけです。ChatGPTやClaudeのサブスクリプションは自分で検索します。",
  goesTo: "エージェントの検索語は、選んだ検索サービスに送信されます。",
  stored:
    "自分のエージェントは、このキーで検索できます。キーは二度と表示されません。",
  readFailed: "検索キーを読み取れませんでした。",
  reload: "再読み込み",
  apiKey: (service) => `${service}のAPIキー`,
  getKey: (service) => `${service}でキーを取得`,
  notKey: "検索キーの形式ではないようです。",
  saveNote:
    "保存すると、キーで1回検索して確認します。保存したキーは二度と表示されません。",
  checking: (service) => `${service}でキーを確認しています…`,
  rejected: (service) =>
    `キーは保存していません。確認の検索で${service}が受け付けなかったため、キーの入力に誤りがあるか、取り消されています。`,
  unavailable: (service) =>
    `${service}に接続できなかったため、キーは保存していません。しばらくしてからもう一度お試しください。`,
  limit: (service) =>
    `${service}の利用上限に達したため、キーは保存していません。しばらくしてからもう一度お試しください。`,
  uncertain:
    "検索キーの変更を確認できませんでした。キーの状態を確認してください。",
  cancel: "キャンセル",
  save: "保存",
  more: "使用と保管",
});
