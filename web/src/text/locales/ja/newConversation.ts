import { locale } from "../../../i18n";
import { newConversationText } from "../../newConversation";

export default locale("ja", newConversationText, {
  plus: "新しい会話",
  unsent: "未完成",
  unsentAria: "新しい会話、メッセージが未完成です",
  addWorkspace: "追加…",
  resume: "このメッセージは途中で終わりました。",
  startBlank: "空から始める",
  kept: "このワークスペースには別の未完成のメッセージがありました。",
  restoreKept: "元に戻す",
  lead: "新しい会話のワークスペース",
  writeTo: (name) => `${name}のエージェントへのメッセージ…`,
  back: (name) => `戻る：${name}`,
  here: "さっきここにいました",
  home: "既定のワークスペース",
  usual: "いちばんよく使います",
  changed: (name) => `変更しました。前は${name}`,
  undo: "元に戻す",
  keys: (key) => `変更：${key}または#`,
  places: "ワークスペースを変更",
  more: (n) => `その他${n}…`,
  moreNew: "新規…",
  defaultClosed: (name) =>
    `既定は${name}（開いているワークスペースがないとき）`,
  byUse: "ボタンは使用頻度順",
  edit: "編集",
  loading: "ワークスペースを読み込み中…",
  unavailable: "ワークスペースを読み込めませんでした。",
  saveFailed: "保存できませんでした。もう一度お試しください。",
  offer: (name) =>
    `${name}がよく使われるようになりました。ボタンに追加しますか？`,
  add: "追加",
  no: "いいえ",
  full: "5つのボタンはすべて使われています。",
  choices: "ワークスペース",
  editTitle: "自分のボタン",
  editIntroUse:
    "今は使用頻度順です。変更すると、これが自分のリストになります。",
  editIntroOwn: "1つ目が、開いているワークスペースがないときの既定になります。",
  done: "完了",
  makeDefault: "既定にする",
  removeNamed: (name) => `${name}を外す`,
  addNamed: "追加…",
  restoreUsed: "よく使うものに戻す",
  defaultBadge: "既定",
  drag: (name, pos, count) =>
    `${name}を移動、位置${pos}/${count}。上下の矢印でも移動できます。`,
  dragTip: "ドラッグまたは矢印で移動",
  noRoom: "ボタンに入りません。その他の先頭にあります",
  hidden: "非表示",
  trash: "ごみで破棄済み",
  missing: "フォルダが見つかりません",
  notFound: "この名前のワークスペースはありません。",
  hashTip: (term): string =>
    term ? "Enterで選び、Escで文字のまま残します" : "名前の最初を入力",
  selectedNow: "現在選択中",
  lastUsed: (last) =>
    last === undefined
      ? "未使用"
      : last === 0
        ? "今日"
        : last === 1
          ? "昨日"
          : last < 14
            ? `${last}日前`
            : last < 30
              ? `${Math.round(last / 7)}週間前`
              : `${Math.round(last / 30)}か月前`,
  usedDays: (n) => `4週間のうち${n}日使用`,
  moved: (name, pos, total) => `${name}、位置${pos}/${total}。`,
  defaultChanged: (name) => `${name}が既定になりました。`,
  added: (name) => `${name}を追加しました。`,
  removed: (name) => `${name}を外しました。`,
  resetDone: "ボタンがまた使用頻度順になりました。",
  undone: "元に戻しました。",
  addHeading: "どのワークスペースをボタンに追加しますか？",
  searchLabel: "ワークスペースを検索",
  close: "閉じる",
  rowsLabel: "ワークスペース",
  offerAdd: (name) => `${name}をボタンに追加`,
  offerNo: (name) => `${name}を追加しない`,
});
