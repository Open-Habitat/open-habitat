import { locale } from "../../../i18n";
import { viewOpenPageText } from "../../viewOpenPage";

export default locale("zh-CN", viewOpenPageText, {
  failed:
    "无法打开该视图。它可能已被移除，或者你已退出登录。请从Habitat重新打开。",
  opening: "正在打开视图…",
  signIn: "请登录以打开该视图。",
  signInAction: "使用GitHub登录",
  unavailable: "此视图不可用。",
});
