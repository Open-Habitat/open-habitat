import { locale } from "../../../i18n";
import { speechSettingsText } from "../../speechSettings";

export default locale("zh-TW", speechSettingsText, {
  savedEu: "金鑰已儲存。Soniox在歐盟區域接受了這組金鑰。",
  savedUs: "金鑰已儲存。Soniox在美國區域接受了這組金鑰，而不是預設的歐盟區域。",
  fromConsole: "從Soniox主控台",
  rejected: (link) => (
    <>
      金鑰未儲存：Soniox在歐盟和美國區域都找不到這組金鑰，表示金鑰錯誤或已撤銷。請
      {link}取得新的金鑰。
    </>
  ),
  unavailable: "無法連線到Soniox，因此金鑰未儲存。請稍後再試。",
  limit: "已達Soniox的用量上限，因此金鑰未儲存。請稍後再試。",
  apiKey: "Soniox API金鑰",
  notKey: "這看起來不像Soniox金鑰。",
  cancel: "取消",
  save: "儲存",
  more: "權限和儲存方式",
  permissions:
    "在Soniox主控台中，金鑰只需要Temporary API keys和Speech-to-text, real-time這兩項權限。",
  reading: "正在讀取Soniox金鑰…",
  readFailed: "無法讀取Soniox金鑰。",
  reload: "重新載入",
  key: "Soniox金鑰",
  none: "沒有金鑰。聽寫需要金鑰才能使用。",
  admins: (suffix, region) => `管理員的金鑰…${suffix}（${region}）。`,
  own: (suffix, region) => `你自己的金鑰…${suffix}（${region}）。`,
  addOwn: "新增自己的金鑰",
  replace: "更換金鑰",
  remove: "移除",
  saveNote:
    "儲存時會向Soniox檢查金鑰，並找出金鑰所屬的區域。儲存後不會再次顯示金鑰。",
  uncertain: "尚未確認Soniox金鑰的變更。請檢查金鑰的狀態。",
  stored: (file) => <>金鑰會儲存在檔案{file}中，你的代理可以使用。</>,
  given: {
    seeded: "人已收到金鑰",
    replaced: "人已收到新金鑰，取代先前的金鑰",
    already_current: "人原本就有這組金鑰",
    kept: "人使用自己的金鑰",
    not_reached: "人未能收到",
    unknown: "人的結果無法確認",
  },
  siteReading: "正在讀取聽寫金鑰…",
  siteReadFailed: "無法讀取聽寫金鑰。",
  siteIntro: "沒有自己金鑰的人，都會用這組金鑰聽寫。費用會向你收取。",
  siteKey: "共用的Soniox金鑰",
  siteKeyState: (suffix, region, date) =>
    `…${suffix}（${region}），${date}開始使用。`,
  siteNone: "沒有共用的金鑰。",
  giving: "正在檢查金鑰，並提供給已加入的人…",
  missed: " 再次儲存金鑰時，未能收到的人就會收到。",
  siteCopy:
    "每個人的家目錄都會有一份金鑰副本，他們的代理可以使用。除非在Soniox主控台更換金鑰，否則無法撤銷副本。",
  siteJoined: "已加入的人會立即收到金鑰，新加入的人會在第一次登入時收到。",
  siteLimit: "所有人共用這組金鑰的同時聽寫數量上限。",
});
