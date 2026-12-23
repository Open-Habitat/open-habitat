import { locale } from "../../../i18n";
import { fileOfferText } from "../../fileOffer";

export default locale("zh-CN", fileOfferText, {
  kinds: {
    image: { type: (e) => `${e}图片` },
    svg: { type: () => "SVG图片" },
    video: { type: (e) => `视频（${e}）` },
    audio: { type: (e) => `音频（${e}）` },
    markdown: { type: () => "Markdown" },
    pdf: { type: () => "PDF文档" },
    docx: { type: () => "Word文档" },
    pptx: { type: () => "PowerPoint演示文稿" },
    xlsx: { type: () => "Excel电子表格" },
    csv: { type: (e) => `${e}表格` },
    code: { type: (e) => `${e}代码` },
    text: { type: (e) => `文本（${e}）` },
    zip: { type: () => "Zip压缩包" },
    file: { type: () => "未知类型" },
  },
  bytes: (n) => `${n} B`,
  kilobytes: (n) => `${n} KB`,
  megabytes: (n) => `${n} MB`,
  gigabytes: (n) => `${n} GB`,
  rows: (n) => `${n}行`,
  columns: (n) => `${n}列`,
  files: (_n, shown) => `${shown}个文件`,
  unpacked: (size) => `解压后${size}`,
  label: (title) => `智能体提供的文件：${title}`,
  cannotShow: (ext) =>
    `浏览器无法显示${ext ? `.${ext}文件` : "此文件"}。请下载后用你自己的应用打开。`,
});
