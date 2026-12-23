import { locale } from "../../../i18n";
import { microsoftOrganisationsText } from "../../microsoftOrganisations";

export default locale("zh-TW", microsoftOrganisationsText, {
  orgsButton: "組織",
  orgsName: (n, names) => `組織，${n}個：${names}`,
  levelsName: (set, missing) =>
    missing ? `等級，${set}。請設定缺少的等級。` : `等級，${set}`,
  dialogTitle: "Microsoft 365：組織",
  own: "自己的組織",
  ownUnnamed: "你的組織",
  stateOwn: "你建立應用程式時已核准",
  stateUnknown: "伺服器看不到是否已核准",
  consentOpen: "核准",
  consentOf: (label) => `核准：${label}`,
  removeOf: (label) => `移除${label}`,
  addOrg: "新增組織",
  done: "完成",
  back: "返回",
  cancel: "取消",
  more: "更多資訊",
  lessMore: "隱藏更多資訊",
  moreList: [
    "這些組織的人可以連接Microsoft 365。此伺服器上的所有人都看得到組織名稱。",
    "這份清單不是安全邊界：應用程式是共用的，使用者自己的代理可以繞過Habitat登入。客戶的資料由客戶自己的Entra限制（Assignment required、移除核准或來賓帳號）。",
  ],
  noShared:
    "必須先設定多組織應用程式（「等級 › 多個組織」），其他組織的人才能連接。",
  listInvalid:
    "伺服器的組織清單無效，因此共用的應用程式目前不服務任何組織。只能在伺服器上修正。",
  setupOff: "伺服器設定已關閉從瀏覽器變更組織的功能。",
  addTitle: "新增組織",
  labelField: "名稱",
  labelHint: "此伺服器的使用者看得到。",
  tenantField: "租用戶ID（Tenant ID）",
  errLabel: "請輸入名稱。",
  errTenant: "請輸入租用戶ID（GUID）。",
  errDuplicate: (label) => `已在清單中：${label}。`,
  limitShort: "限制客戶資料存取的是客戶自己的Entra，不是這份清單。",
  moreAdd: [
    "租用戶ID在客戶的Entra admin center中：Overview › Tenant ID。",
    "這份清單只管控Habitat本身的途徑。應用程式由所有組織共用，使用者自己的代理或命令列可以繞過Habitat使用其登入。",
  ],
  addSave: "新增",
  added: (label) => `已新增${label}。`,
  consentTitle: (label) => `核准：${label}`,
  consentLead: "請將這則訊息傳給客戶的管理員。",
  consentOwn: "你建立應用程式時，自己的組織就已經核准。",
  consentNone: "這個組織還沒有應用程式，因此沒有需要核准的項目。",
  publisherUnknown: "<你的組織名稱>",
  messageLabel: "給客戶管理員的訊息",
  messageCopy: "複製訊息",
  teamsBox: "同時要求讀取Teams訊息",
  teamsBoxHint:
    "不勾選的話，連結就不包含Teams訊息權限：郵件和檔案可以使用，Teams則不行。",
  linksTitle: "只有連結",
  linkCopy: (level) => `複製「${level}」等級的連結`,
  copied: "已複製。",
  moreConsent: [
    "伺服器看不到組織是否已核准。第一次登入時才會知道；如果尚未核准，登入的人會收到訊息和連結。",
    "可以保留某些等級不核准。",
    "應用程式新增權限時（例如Teams訊息），每個組織都必須重新核准，包括你自己的組織。在那之前，連線會繼續以先前的權限運作。",
  ],
  message: (p) =>
    [
      "你好：",
      "",
      `我們想請你為${p.org}核准一個應用程式。我們的人員會用它讓自己的AI代理存取共用給他們的Microsoft 365資料。`,
      "",
      `發行者是${p.publisher}；Microsoft可能會將它顯示為未驗證。權限都是委派權限：應用程式只看得到登入者本人看得到的內容。`,
      "",
      ...(p.teams
        ? [
            "每個等級都包含讀取Teams訊息（Chat.Read和ChannelMessage.Read.All，均為委派權限）。代理會讀取登入者所屬聊天和頻道中的訊息，包括其他人寫給登入者的訊息。Microsoft將委派的ChannelMessage.Read.All顯示為「Read user channel messages」；「Read all channel messages」則是應用程式權限的名稱，此應用程式並未要求。在「完整」等級，代理還能以登入者的名義傳送Teams訊息（ChatMessage.Send和ChannelMessage.Send），每次傳送前都會先詢問登入者。訊息內容和郵件一樣，會傳給登入者的代理所使用的語言模型。如果你不希望代理讀取Teams訊息，請告訴我們，我們會提供不含這些權限的連結。",
            "",
          ]
        : [
            "這些連結不包含Teams訊息權限，因此代理無法存取Teams聊天或頻道。",
            "",
          ]),
      "請核准一個或多個等級：",
      ...p.links.map((l) => `${l.level}：${l.url}`),
      "",
      "核准需要Cloud Application Administrator角色。完成後，Microsoft會顯示空白頁面。你可以在Enterprise applications中限制應用程式（Assignment required）或將它移除。",
      "",
      "謝謝。",
      p.publisher,
    ].join("\n"),
  removeTitle: (label) => `要移除${label}嗎？`,
  removeBody:
    "這個組織的Microsoft連線會在此伺服器上停止。Microsoft那邊不會撤銷任何授權。",
  removeOwn: "你自己組織的人員連線也會停止。",
  moreRemove: [
    "使用者的卡片會說明原因。檔案會留在他們的家目錄。重新加入這個組織後，連線就會恢復，不必登入。",
    "只有該組織自己的管理員才能完全切斷存取。",
  ],
  removeConfirm: "移除",
  removed: (label) => `已移除${label}。`,
  waiting: "正在等待伺服器…",
  uncertain:
    "伺服器沒有回應，因此無法確定變更是否完成。請先重新讀取資訊，再重試。",
  reread: "重新讀取",
});
