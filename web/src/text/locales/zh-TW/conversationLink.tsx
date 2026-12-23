import { formatNumber, locale } from "../../../i18n";
import { conversationLinkText } from "../../conversationLink";

export default locale("zh-TW", conversationLinkText, {
  mark: "來自連結的訊息。尚未傳送任何內容。",
  markGroup: "來自連結的訊息",
  remove: "移除連結的訊息",
  cardHead: "來自連結的訊息。輸入框中有你還沒寫完的訊息，因此沒有取代。",
  append: "加在你的訊息後面",
  replace: "取代",
  dismiss: "捨棄",
  offTitle: "連結的訊息沒有放入輸入框",
  offBody: (workspace) => (
    <>
      目前不允許對話連結，因此連結只在工作區{workspace}
      開啟了新對話。如果你在「設定」中允許，關閉「設定」後，訊息就會放入輸入框。
    </>
  ),
  openSetting: "開啟這項設定",
  hiddenTitle: "工作區已隱藏",
  hiddenBody: (workspace) => (
    <>
      連結指向已隱藏的工作區{workspace}
      。你仍然可以開始對話；除非你重新顯示，否則工作區會保持隱藏。
    </>
  ),
  restore: "重新顯示工作區",
  droppedTitle: "已略過連結的訊息",
  droppedLong: (length, limit) =>
    `訊息有${formatNumber(length)}個字元，而連結的訊息最多只能有${formatNumber(limit)}個字元。訊息完全不會顯示，因為只看到部分指示，意思可能與完整指示不同。`,
  droppedCut:
    "連結在傳送途中遭到截斷，因此訊息不完整。訊息完全不會顯示，因為只看到部分指示，意思可能與完整指示不同。",
  missingTitle: "找不到工作區",
  missingBody: (workspace, kept) => (
    <>
      連結會在工作區{workspace}開啟新對話，但你沒有這個名稱的工作區。
      {kept ? "連結的訊息保留在下方。" : null}
    </>
  ),
  copy: "複製訊息",
  copied: "已複製訊息",
  notCopied: "無法複製訊息",
  otherWithMessage: "在其他工作區用這則訊息開始",
  other: "在其他工作區開始新對話",
  noOther: "你沒有其他工作區。",
  opening: "正在開啟連結…",
  signInTitle: "登入後會繼續前往連結的目的地",
  signInBody: (workspace) => (
    <>
      工作區{workspace}
      中的新對話。登入期間，連結的訊息會留在這個瀏覽器中，不會經過登入服務。
    </>
  ),
});
