import { locale } from "../../../i18n";
import { offerCardText } from "../../offerCard";

export default locale("zh-CN", offerCardText, {
  open: (title) => `在旁边打开：${title}`,
  close: (title) => `关闭：${title}`,
  openHint: "在旁边打开",
  closeHint: "关闭面板",
  actions: (title) => `操作：${title}`,
  public: "公开",
  publicHint: (date) => `公开至${date}。点击后将仅你可见。`,
  privateHint: (length) =>
    `仅你可见。点击后将公开${length}：任何收到链接的人都可以打开。`,
  unknownHint: "目前不清楚状态。稍后会再次检查。",
  until: (date) => `至${date}`,
  untilHint: (date) => `公开至${date}。点击可更改。`,
  duration: "公开时长",
  durationHead: (date) => `当前公开至${date}。新的时长从现在开始计算。`,
  openTab: "在新标签页中打开",
  download: "下载",
  downloadZip: "下载（.zip）",
  downloadAll: "全部下载（.zip）",
  onlyYou: "仅你可见",
  publicUntil: (date) => `公开至${date}`,
  view: "视图",
  folder: (name) => `文件夹${name}/`,
  failed: "未能打开此项目。它可能已被移除，或者连接已断开。",
  removed: "已移除。此文件无法再下载。",
  unavailable: "目前无法获取文件详情。请重新加载页面。",
});
