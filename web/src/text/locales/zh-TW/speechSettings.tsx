import { locale } from "../../../i18n";
import { speechSettingsText } from "../../speechSettings";

export default locale("zh-TW", speechSettingsText, {
  savedEu: "金鑰已儲存。Soniox已在歐盟區域接受該金鑰。",
  savedUs: "金鑰已儲存。Soniox在美國區域接受了該金鑰，而不是預設的歐盟區域。",
  fromConsole: "從Soniox控制台",
  rejected: (link) => (
    <>
      金鑰未儲存：Soniox在歐盟和美國區域都無法識別該金鑰，因此它有誤或已被撤銷。請
      {link}獲取新金鑰。
    </>
  ),
  unavailable: "無法連線到Soniox，因此金鑰未儲存。請稍後重試。",
  limit: "已達到Soniox的使用配額，因此金鑰未儲存。請稍後重試。",
  apiKey: "Soniox API金鑰",
  notKey: "這看起來不像Soniox金鑰。",
  cancel: "取消",
  save: "儲存",
  more: "權限和儲存",
  permissions:
    "在Soniox控制台中，該金鑰只需要Temporary API keys和Speech-to-text, real-time這兩項權限。",
  reading: "正在讀取Soniox金鑰…",
  readFailed: "無法讀取Soniox金鑰。",
  reload: "重新載入",
  key: "Soniox金鑰",
  none: "沒有金鑰。聽寫需要金鑰。",
  admins: (suffix, region) => `管理員的金鑰…${suffix}（${region}）。`,
  own: (suffix, region) => `你自己的金鑰…${suffix}（${region}）。`,
  addOwn: "新增自己的金鑰",
  replace: "更換金鑰",
  remove: "移除",
  saveNote:
    "儲存時會向Soniox驗證金鑰並識別其所屬區域。已儲存的金鑰不會再次顯示。",
  uncertain: "無法確認Soniox金鑰的變更。請檢查金鑰的狀態。",
  stored: (file) => <>金鑰儲存在{file}檔案中，你的代理可以使用它。</>,
  given: {
    seeded: "人已收到金鑰",
    replaced: "人已收到替換舊金鑰的新金鑰",
    already_current: "人此前已有該金鑰",
    kept: "人使用自己的金鑰",
    not_reached: "人未能送達",
    unknown: "人的結果未確認",
  },
  siteReading: "正在讀取聽寫金鑰…",
  siteReadFailed: "無法讀取聽寫金鑰。",
  siteIntro: "沒有自己金鑰的人都會使用此金鑰進行聽寫。使用費用由你承擔。",
  siteKey: "共享的Soniox金鑰",
  siteKeyState: (suffix, region, date) =>
    `…${suffix}（${region}），於${date}啟用。`,
  siteNone: "沒有共享金鑰。",
  giving: "正在檢查金鑰，並將其提供給已加入的人…",
  missed: " 再次儲存金鑰時，未能送達的人會收到金鑰。",
  siteCopy:
    "每個人的家目錄中都會有一份金鑰副本，其代理可以使用它。只有在Soniox控制台中更換金鑰，才能使副本失效。",
  siteJoined: "已加入的人會立即收到金鑰，新使用者會在首次登入時收到。",
  siteLimit: "所有人共用此金鑰的同時聽寫數量上限。",
});
