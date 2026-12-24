import { locale } from "../../../i18n";
import { siteKeyText } from "../../siteKey";

/** Where a key is invalidated. The component passes the service's name with a
 * space before it, or nothing when it does not know the service. */
const at = (name: string) => name.trim() || "サービス";

export default locale("ja", siteKeyText, {
  ruleConflict: {
    site_key:
      "ここに保存したキーのサービスは、サイトのルールで許可されていません。キーは誰にも渡されず、すでに渡したコピーは一時停止中です。キーを変更または削除するか、ルールを変更してください。",
    offer:
      "初期設定で提示するサービスは、サイトのルールで許可されていません。新しいユーザーには、代わりに許可されているすべてのサービスを提示します。提示するサービスかルールを変更してください。",
    rules_unavailable:
      "サイトのルールを読み込めないため、AIサービスは一時停止中で、キーは誰にも渡されません。",
  },
  and: "、",
  github: (id) => `GitHub ${id}`,
  apiKey: (name, replacing) =>
    replacing ? `${name}の新しいAPIキー` : `${name}のAPIキー`,
  replace: "キーを変更…",
  remove: "キーを削除…",
  provider: "キーのサービス",
  replaceKey: "キーを変更",
  useKey: "キーを使い始める",
  cancel: "キャンセル",
  notKey: (name, prefix) => `${name}のキーではないようです（${prefix}）。`,
  sentOnce: "キーの送信は1回だけで、もう一度表示されることはありません。",
  removeQuestion: "サイトのキーを削除しますか？",
  removeEffect:
    "新しいユーザーは、また自分でAIアカウントを選ぶようになります。",
  copiesStay: (name) =>
    `すでに渡したコピーは残ります。使えないようにするには、${at(name)}側でキーを無効にするしかありません。`,
  holders: (n, people, name) =>
    `サイトはこのキーを${n}人に渡しています：${people}。コピーはその人の手元に残ります。使えないようにするには、${at(name)}側でキーを無効にするしかありません。次のキーを設定すると、コピーは新しいキーに置き換わります。`,
  noHolders: "参加済みのユーザーには、キーを渡していません。",
  removeKey: "キーを削除",
  terms:
    "自分の認証情報を持っていない新しいユーザーには、キーのコピーが本人の認証情報として渡され、AIの手順は表示されません。利用料金は、キーのアカウントに請求されます。参加済みのユーザーには、下で渡します。キーを変更すると、サイトが渡したコピーは新しいキーに置き換わります。渡したコピーは取り消せません。",
  check: {
    absent: {
      label: (name) => `${name}の認証情報なし`,
      effect: "キーを渡します",
    },
    earlier: {
      label: () => "サイトの以前のキー",
      effect: "新しいキーに置き換え",
    },
    current: { label: () => "すでにこのキー", effect: "変更なし" },
    own: {
      label: (name) => `本人の${name}の認証情報`,
      effect: "置き換えの対象外",
    },
    unknown: { label: () => "応答なし", effect: "未確認" },
  },
  outcome: {
    seeded: "キーを書き込みました",
    replaced: "コピーを新しいキーに置き換えました",
    already_current: "すでにこのキーでした",
    kept: "本人の認証情報のため、変更していません",
    not_reached: "接続できず、書き込んでいません",
    unknown: "応答がなく、結果を確認できません",
  },
  joined: "参加済みのユーザー",
  person: "ユーザー",
  copy: "キー",
  joinedDesc:
    "キーの設定前に参加したユーザーと、以前のキーを受け取ったユーザー。一覧に表示するのは、サイトが渡したキーです。各ユーザーのPiに現在あるキーは、渡すときにだけ確認します。",
  giveAll: "参加済みのユーザーにキーを渡す…",
  given: (day) => `${day}に渡しました`,
  earlierKey: (suffix) => `（以前のキー …${suffix}）`,
  notGiven: "渡していません",
  waiting: (n) =>
    `許可済みの${n}人はまだサインインしていません。最初のサインインのときにキーを受け取ります。`,
  removedNotListed: "削除済みのユーザーは含まれません。",
  setFirst: "先にキーを設定してください。",
  giveOne: (who) => `${who}にサイトのAIキーを渡す`,
  giveMany: "参加済みのユーザーにサイトのAIキーを渡す",
  checking: "Piに現在あるキーを、本人のサービスに確認しています…",
  done: "完了しました。",
  checked:
    "たった今、本人のサービスに確認しました。書き込むときに、もう一度確認します。",
  writing: "書き込んでいます…",
  checkingShort: "確認しています…",
  writesOwn: (one, name) =>
    `ほかの人の認証情報に書き込みます。キーは${one ? "その人" : "それぞれの人"}のPiに入り、その人のエージェントが使います。料金は${name}からサイトのアカウントに請求されます。`,
  copyTheirs: (one, name) =>
    `コピーは${one ? "その人" : "それぞれの人"}のものになり、本人とそのエージェントがキーを読み取れます。ここからコピーを取り消すことはできません。使えないようにするには、${name}側でキーを無効にするしかありません。`,
  neverReplaced:
    "本人のキーやサブスクリプションが置き換わることはありません。サイトが以前に渡したコピーは、新しいキーに置き換わります。",
  theySee: (one) =>
    `${one ? "その人" : "それぞれの人"}の「設定 › AI」には、キーが管理者から渡されたものであることが表示されます。自分のキーに変更することもできます。`,
  close: "閉じる",
  writeOne: (who) => `${who}の認証情報にキーを書き込む`,
  writeMany: (n) => `${n}人分のキーを書き込む`,
  rotated: "キーを変更しました。",
  replacedFor: (n, people) =>
    `サイトの以前のコピーを、${n}人分、新しいキーに置き換えました：${people}。`,
  missed: (people) =>
    `接続できなかったユーザー：${people}。今回は何も書き込んでいません。本人のサービスが応答するようになったら、新しいキーを渡してください。`,
  unconfirmed: (people) =>
    `結果を確認できなかったユーザー：${people}。コピーが置き換わった可能性があります。もう一度キーを渡して確認してください。`,
  taken: "キーを使い始めました。",
  newGet: "新しいユーザーにはコピーが渡されます。",
  joinedDontGet: (n) =>
    `参加済みの${n}人には自動では渡されません。下で渡してください。`,
  readFailed: "AIキーを読み込めませんでした。",
  reload: "再読み込み",
  loading: "AIキーを読み込んでいます…",
  giveNew: "新しいキーを渡す…",
  removed:
    "キーを削除しました。新しいユーザーは自分でAIアカウントを選びます。渡したコピーは残っています。",
  uncertain: "変更できたか確認できませんでした。",
  oldCopies: (n, people) =>
    `${n}人がサイトの以前のキーのコピーを持っています：${people}。`,
  joinedFailed: "参加済みのユーザーを読み込めませんでした。",
});
