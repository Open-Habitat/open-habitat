import { locale } from "../../../i18n";
import { recapSettingsText } from "../../recapSettings";

export default locale("zh-CN", recapSettingsText, {
  automatic: "自动生成进展摘要",
  on: "开启",
  levels: {
    short: "简短",
    standard: "标准",
    thorough: "详尽",
    custom: "自定义",
    off: "关闭",
  },
  levelNotes: {
    short: "根据最近的消息写几句话。",
    standard: "当前的进展摘要。",
    thorough: "读取更多历史记录，生成更长的进展摘要。",
    custom: "你自己设定的数值。更改任一数值后，将不再使用预设级别。",
    off: "已关闭自动生成进展摘要。首页上的对话描述来自进展摘要，因此不会再更新。你仍可从已有进展摘要的卡片上刷新它。",
  },
  rows: {
    messages: {
      label: "读取的消息",
      note: "你最近的消息和智能体的回复。不读取工具输出。",
      unit: "条消息",
    },
    history_tokens: {
      label: "历史记录读取上限",
      note: "达到上限时，会省略最早的消息。",
      unit: "个token",
    },
    message_tokens: {
      label: "单条消息读取上限",
      note: "对于较长的消息，读取其开头部分。",
      unit: "个token",
    },
    first_after_turns: {
      label: "首次生成的最早时机",
      note: "当对话达到这个数量的问答时。你主动要求的进展摘要会立即生成。",
      unit: "轮",
    },
    words: {
      label: "摘要长度",
      note: "用一句或几句话说明已完成的工作。",
      unit: "个词",
    },
    next_words: {
      label: "“下一步”行",
      note: "一个后续步骤或障碍。",
      unit: "个词",
    },
    response_tokens: {
      label: "回复上限",
      note: "模型的回复会在此处截断。",
      unit: "个token",
    },
  },
  sample:
    "影子长度的计算现已支持夏令时和冬令时：太阳高度根据当地时间经UTC换算得出，因此切换时区不再使影子偏移一小时。全部18项测试均已通过，README中也添加了赫尔辛基冬至的示例。此外，还在三个纬度上检查了计算精度，结果与表中数值的误差不到百分之一。更新变更日志并提升版本号后，下一步就是发布。",
  sampleNext:
    "发布1.4版，更新变更日志，并告知用户夏令时处理方式的变化和新增示例。",
  intro:
    "回到对话时，用简短的摘要说明目前的进展。摘要保存在对话的历史记录中，但不会进入智能体的记忆。",
  preview: "预览",
  delay: "生成摘要前的静默时间",
  delayDesc: "对话静默达到此时长后，摘要卡片会自动显示在对话上方。",
  scope: "范围",
  level: "摘要范围",
  reads: "读取",
  readsMessages: (n) => <>最近{n}条消息</>,
  readsTokens: (history, message) => (
    <>
      约{history}个token，单条消息最多{message}个
    </>
  ),
  readsAfter: (turns) => <>最早在第{turns}轮之后</>,
  turn: (n) => `${n}`,
  writes: "写入",
  writesWords: (n) => <>进展摘要最多{n}个词</>,
  writesNext: (n) => <>“下一步”最多{n}个词</>,
  writesTokens: (n) => <>回复最多{n}个token</>,
  failed: "更改未保存。请重试。",
  saving: "正在保存…",
  loading: "正在加载设置…",
  readFailed: "无法读取进展摘要设置。请重新加载页面。",
  model: "模型",
  modelDesc: "Fable和Opus不用于后台工作。",
  conversationModel: "对话自身的模型",
  less: (label) => `${label}：减少`,
  more: (label) => `${label}：增加`,
  responseTooLow: (floor) =>
    `此上限可能会截断进展摘要。请将其提高到至少${floor}个token。`,
});
