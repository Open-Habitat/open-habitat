import { locale } from "../../../i18n";
import { fileOfferText } from "../../fileOffer";

export default locale("ja", fileOfferText, {
  kinds: {
    image: { type: (e) => `${e}画像` },
    svg: { type: () => "SVG画像" },
    video: { type: (e) => `動画（${e}）` },
    audio: { type: (e) => `音声（${e}）` },
    markdown: { type: () => "Markdown" },
    pdf: { type: () => "PDF文書" },
    docx: { type: () => "Word文書" },
    pptx: { type: () => "PowerPointプレゼンテーション" },
    xlsx: { type: () => "Excelスプレッドシート" },
    csv: { type: (e) => `${e}の表` },
    code: { type: (e) => `${e}コード` },
    text: { type: (e) => `テキスト（${e}）` },
    zip: { type: () => "Zipアーカイブ" },
    file: { type: () => "不明な種類" },
  },
  bytes: (n) => `${n} B`,
  kilobytes: (n) => `${n} KB`,
  megabytes: (n) => `${n} MB`,
  gigabytes: (n) => `${n} GB`,
  rows: (n) => `${n}行`,
  columns: (n) => `${n}列`,
  files: (_n, shown) => `ファイル${shown}個`,
  unpacked: (size) => `展開後 ${size}`,
  label: (title) => `エージェントの提供ファイル：${title}`,
  cannotShow: (ext) =>
    `${ext ? `.${ext}ファイル` : "このファイル"}はブラウザで表示できません。ダウンロードして、手元のアプリで開いてください。`,
});
