import { formatNumber, locale } from "../../../i18n";
import { conversationLinkText } from "../../conversationLink";

export default locale("zh-TW", conversationLinkText, {
  mark: "來自連結的訊息。尚未傳送任何內容。",
  markGroup: "來自連結的訊息",
  remove: "移除連結中的訊息",
  cardHead: "來自連結的訊息。輸入框中有你未寫完的訊息，因此未將其替換。",
  append: "新增到你的訊息之後",
  replace: "替換",
  dismiss: "捨棄",
  offTitle: "連結中的訊息未填入輸入框",
  offBody: (workspace) => (
    <>
      未允許使用對話連結，因此該連結只在工作區{workspace}
      中開啟了新對話。如果你在設定中允許，關閉設定後，訊息就會填入輸入框。
    </>
  ),
  openSetting: "開啟該設定",
  hiddenTitle: "工作區已隱藏",
  hiddenBody: (workspace) => (
    <>
      該連結指向已隱藏的工作區{workspace}
      。你仍可開始對話；除非你恢復顯示，否則工作區會保持隱藏。
    </>
  ),
  restore: "重新顯示工作區",
  droppedTitle: "已略去連結中的訊息",
  droppedLong: (length, limit) =>
    `訊息有${formatNumber(length)}個字元，而連結中的訊息最多為${formatNumber(limit)}個字元。由於不完整的指令可能與完整指令含義不同，因此不顯示其中任何部分。`,
  droppedCut:
    "連結在傳遞過程中被截斷，因此訊息不完整。由於不完整的指令可能與完整指令含義不同，因此不顯示其中任何部分。",
  missingTitle: "找不到工作區",
  missingBody: (workspace, kept) => (
    <>
      該連結會在工作區{workspace}中開啟新對話，但你沒有這個名稱的工作區。
      {kept ? "連結中的訊息保留在下方。" : null}
    </>
  ),
  copy: "複製訊息",
  copied: "已複製訊息",
  notCopied: "無法複製訊息",
  otherWithMessage: "在其他工作區中用此訊息開始對話",
  other: "在其他工作區中新對話",
  noOther: "你沒有其他工作區。",
  opening: "正在開啟連結…",
  signInTitle: "登入後將繼續前往連結目標",
  signInBody: (workspace) => (
    <>
      在工作區{workspace}
      中新對話。登入期間，連結中的訊息會保留在此瀏覽器中，不會經過登入服務。
    </>
  ),
});
