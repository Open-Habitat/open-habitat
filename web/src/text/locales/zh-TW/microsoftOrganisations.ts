import { locale } from "../../../i18n";
import { microsoftOrganisationsText } from "../../microsoftOrganisations";

export default locale("zh-TW", microsoftOrganisationsText, {
  orgsButton: "組織",
  orgsName: (n, names) => `組織，${n}個：${names}`,
  levelsName: (set, missing) =>
    missing ? `級別，${set}。請設定缺少的級別。` : `級別，${set}`,
  dialogTitle: "Microsoft 365：組織",
  own: "自己的組織",
  ownUnnamed: "你的組織",
  stateOwn: "你建立應用時已核准",
  stateUnknown: "伺服器無法檢視核准狀態",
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
    "這些組織的成員可以連線Microsoft 365。組織名稱對此伺服器上的所有人可見。",
    "此列表並非安全邊界：應用是共享的，個人的代理也可以繞過Habitat登入。客戶資料的存取範圍由客戶自己的Entra限制（Assignment required、撤銷核准或移除來賓帳號）。",
  ],
  noShared:
    "只有設定了多組織應用（「級別 › 多個組織」）後，其他組織的成員才能連線。",
  listInvalid:
    "伺服器的組織列表無效，因此共享應用目前不為任何組織提供服務。只能在伺服器上修復此問題。",
  setupOff: "伺服器設定已禁止通過瀏覽器變更組織。",
  addTitle: "新增組織",
  labelField: "名稱",
  labelHint: "對此伺服器的使用者可見。",
  tenantField: "租戶 ID",
  errLabel: "請輸入名稱。",
  errTenant: "請輸入Tenant ID（GUID）。",
  errDuplicate: (label) => `已在列表中：${label}。`,
  limitShort: "限制客戶資料存取的是客戶自己的Entra，而不是此列表。",
  moreAdd: [
    "可在客戶的Entra admin center中找到Tenant ID：Overview › Tenant ID。",
    "此列表僅控制通過Habitat的存取途徑。這些應用由所有組織共享，個人的代理或指令列可以繞過Habitat使用其登入資訊。",
  ],
  addSave: "新增",
  added: (label) => `已新增${label}。`,
  consentTitle: (label) => `核准：${label}`,
  consentLead: "將此訊息傳送給客戶的管理員。",
  consentOwn: "你建立應用時，自己的組織已核准這些應用。",
  consentNone: "此組織還沒有應用，因此沒有需要核准的內容。",
  publisherUnknown: "<你的組織名稱>",
  messageLabel: "給客戶管理員的訊息",
  messageCopy: "複製訊息",
  teamsBox: "同時請求讀取Teams訊息的權限",
  teamsBoxHint:
    "如果不選，連結中將不包含Teams訊息權限：郵件和檔案可用，Teams不可用。",
  linksTitle: "僅連結",
  linkCopy: (level) => `複製「${level}」級別的連結`,
  copied: "已複製。",
  moreConsent: [
    "伺服器無法檢視組織是否已核准，首次登入時才能知道；如果尚未核准，登入者會看到一則訊息和核准連結。",
    "可以不核准其中的某些級別。",
    "當應用新增權限（例如Teams訊息）時，每個組織都必須重新核准，包括你自己的組織。在此之前，連線會繼續以原有權限工作。",
  ],
  message: (p) =>
    [
      "您好：",
      "",
      `我們希望${p.org}核准一款應用。我們的成員使用該應用，讓自己的AI代理存取共享給他們的Microsoft 365資料。`,
      "",
      `釋出者為${p.publisher}；Microsoft可能會將其顯示為未驗證。所請求的權限均為委託權限：應用只能看到登入者本人能看到的內容。`,
      "",
      ...(p.teams
        ? [
            "每個級別都包含讀取Teams訊息的權限（Chat.Read和ChannelMessage.Read.All，均為委託權限）。代理會讀取登入者所參與的聊天和頻道中的訊息，包括其他人發給登入者的訊息。Microsoft將委託權限ChannelMessage.Read.All顯示為「Read user channel messages」；「Read all channel messages」是應用程式權限的名稱，本應用不會請求該權限。在「完全」級別，代理還可以用登入者的名義傳送Teams訊息（ChatMessage.Send和ChannelMessage.Send），每次傳送前都會先徵得登入者許可。與郵件一樣，訊息內容會傳送給登入者的代理所使用的語言模型。如果您不希望代理讀取Teams訊息，請告知我們，我們會傳送不含這些權限的連結。",
            "",
          ]
        : [
            "這些連結不包含Teams訊息權限，因此代理無法存取Teams聊天或頻道。",
            "",
          ]),
      "請核准一個或多個級別：",
      ...p.links.map((l) => `${l.level}：${l.url}`),
      "",
      "核准需要Cloud Application Administrator角色。完成後，Microsoft會顯示空白頁面。您可以在Enterprise applications中限制該應用（Assignment required）或將其移除。",
      "",
      "此致",
      p.publisher,
    ].join("\n"),
  removeTitle: (label) => `移除${label}？`,
  removeBody:
    "該組織的Microsoft連線將在此伺服器上停止工作。不會在Microsoft端撤銷任何內容。",
  removeOwn: "你自己組織成員的連線也會停止。",
  moreRemove: [
    "成員的連線卡片會說明原因。檔案會保留在他們的家目錄中。重新新增該組織後，無需登入即可恢復連線。",
    "只有該組織自己的管理員才能徹底切斷存取。",
  ],
  removeConfirm: "移除",
  removed: (label) => `已移除${label}。`,
  waiting: "正在等待伺服器…",
  uncertain:
    "伺服器沒有回應，因此無法確認變更是否已生效。請先重新讀取資訊，再重試。",
  reread: "重新讀取",
});
