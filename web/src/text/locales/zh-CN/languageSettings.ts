import { locale } from "../../../i18n";
import { languageSettingsText } from "../../languageSettings";

export default locale("zh-CN", languageSettingsText, {
  label: "语言",
  desc: "界面语言。适用于你的所有设备。“跟随系统”会优先使用服务器的默认语言，其次使用浏览器的语言。",
  system: "跟随系统",
  systemNote: "先使用服务器默认语言，再使用浏览器语言。",
  serverSystemNote: "跟随每个浏览器的语言。",
  notes: {
    fi: "芬兰语界面。",
    "en-US": "美式英语拼写和数字格式。",
    "en-GB": "英式英语拼写和数字格式。",
    "zh-CN": "简体中文。",
    "zh-TW": "繁体中文，台湾用语。",
    ja: "日语界面。",
  },
  beta: (note) => `${note}Beta：由AI起草，母语者审校尚未完成。`,
  error: "无法确认语言选择。请先重新读取已保存的选择，再重试。",
  reload: "读取已保存的选择",
  serverLabel: "默认语言",
  serverDesc:
    "用于尚未选择语言的用户和登录页面。“跟随系统”会使用每个浏览器的语言。",
  serverError: "未能保存默认语言。请重试。",
});
