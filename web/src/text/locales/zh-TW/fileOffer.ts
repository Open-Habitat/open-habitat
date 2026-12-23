import { locale } from "../../../i18n";
import { fileOfferText } from "../../fileOffer";

export default locale("zh-TW", fileOfferText, {
  kinds: {
    image: { type: (e) => `${e}圖片` },
    svg: { type: () => "SVG圖片" },
    video: { type: (e) => `影片（${e}）` },
    audio: { type: (e) => `音訊（${e}）` },
    markdown: { type: () => "Markdown" },
    pdf: { type: () => "PDF文件" },
    docx: { type: () => "Word文件" },
    pptx: { type: () => "PowerPoint簡報" },
    xlsx: { type: () => "Excel試算表" },
    csv: { type: (e) => `${e}表格` },
    code: { type: (e) => `${e}程式碼` },
    text: { type: (e) => `文字（${e}）` },
    zip: { type: () => "Zip壓縮檔" },
    file: { type: () => "類型不明" },
  },
  bytes: (n) => `${n} B`,
  kilobytes: (n) => `${n} KB`,
  megabytes: (n) => `${n} MB`,
  gigabytes: (n) => `${n} GB`,
  rows: (n) => `${n}列`,
  columns: (n) => `${n}欄`,
  files: (_n, shown) => `${shown}個檔案`,
  unpacked: (size) => `解壓縮後${size}`,
  label: (title) => `代理提供的檔案：${title}`,
  cannotShow: (ext) =>
    `瀏覽器無法顯示${ext ? `.${ext}檔案` : "這個檔案"}。請下載後用你自己的應用程式開啟。`,
});
