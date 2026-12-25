// The page native-review.mjs writes. It is one file that a person opens on
// a phone or a computer: no network, no fonts, nothing sent anywhere. What
// they write stays in their browser until they send or copy it. The website
// publishes these pages, so a reader may be a stranger who has never seen
// the product.

export const mailAddress = "jari.mustonen@iki.fi";
// A mailto body is percent-encoded, so a Chinese or Japanese character takes
// nine characters. Mail programs cut longer links; above this the body asks
// the reader to paste what is already on the clipboard.
export const mailLinkLimit = 1900;

export const releaseLine = (tag, version) =>
  `Open Habitat ${tag}${version ? ` (${version})` : ""}`;

/** The full text the clipboard gets: the release and every correction. */
export function correctionsText({ tag, version, entries }) {
  return [
    releaseLine(tag, version),
    ...entries.map((entry) =>
      [
        entry.key,
        `  English: ${entry.en.join(" / ")}`,
        `  Now: ${entry.own.join(" / ")}`,
        `  Correction: ${entry.correction}`,
      ].join("\n"),
    ),
  ].join("\n\n");
}

/** The mail link and the full text. `truncated` means the link's body asks
 * for a paste because carrying the corrections would pass `limit`. */
export function mailtoLink({
  tag,
  autonym,
  version,
  subject,
  paste,
  entries,
  address = mailAddress,
  limit = mailLinkLimit,
}) {
  const full = correctionsText({ tag, version, entries });
  const subjectText = subject
    .replace("{language}", autonym)
    .replace("{version}", version)
    .replace(/\s?\(\s*\)|（\s*）/g, "")
    .trim();
  const link = (body) =>
    `mailto:${address}?subject=${encodeURIComponent(subjectText)}&body=${encodeURIComponent(body)}`;
  const complete = link(full);
  if (complete.length < limit)
    return { href: complete, full, truncated: false };
  const body = `${releaseLine(tag, version)}\n\n${paste}`;
  return { href: link(body), full, truncated: true };
}

const english = {
  intro:
    "Open Habitat gives each person on a team their own AI agent on a shared server, used in the browser. AI drafted this translation and it is marked Beta until native readers have checked it. You need neither an account on a Habitat nor programming skills.",
  lead: "Please read the translation the way a person using the product would. Where something is wrong, unclear or unnatural, write how you would say it. Leave the field empty where the text is fine. You need not read everything: the first parts matter most, and ten minutes help.",
  samples:
    "Names, numbers and dates are made up. When a text has several versions, each is shown. ‹…› stands for another text that Habitat fills in.",
  saved:
    "Your corrections stay in this browser. When you are done, press Send by email to copy them and open a message to jari.mustonen@iki.fi, or press Copy corrections and send it yourself.",
  count: "Corrections:",
  send: "Send by email",
  copy: "Copy corrections",
  copied: "Copied to the clipboard.",
  manual: "Copy this text yourself:",
  none: "No corrections yet.",
  field: "Your correction",
  paste:
    "The corrections are too long for an email link. Paste them here from your clipboard.",
  subject: "Open Habitat translation corrections: {language} ({version})",
  groups: {},
};
const chrome = {
  "zh-CN": {
    intro:
      "Open Habitat让团队中的每个人在一台共用的服务器上拥有自己的AI智能体，通过浏览器使用。这份译文由AI起草，在母语读者检查之前标为Beta。你不需要Habitat账号，也不需要会编程。",
    lead: "请像普通用户一样阅读译文。如果有错误、不清楚或不自然的地方，请写下你会怎么说。没有问题就留空。不必全部读完：前面的部分最重要，花十分钟就很有帮助。",
    samples:
      "人名、数字和日期都是虚构的。同一条文字有几种写法时，会逐一列出。‹…›表示由Habitat填入的其他文字。",
    saved:
      "你写的修改只保存在这个浏览器中。完成后请按“用邮件发送”，页面会复制修改并打开写给 jari.mustonen@iki.fi 的邮件；也可以按“复制修改”自行发送。",
    count: "修改：",
    send: "用邮件发送",
    copy: "复制修改",
    copied: "已复制到剪贴板。",
    manual: "请自行复制以下文字：",
    none: "还没有修改。",
    field: "你的修改",
    paste: "修改内容太长，无法放进邮件链接。修改已复制到剪贴板，请粘贴在这里。",
    subject: "Open Habitat 翻译修改：{language}（{version}）",
    groups: {
      words: "通用词语",
      start: "登录和入门设置",
      work: "侧栏、对话和消息输入框",
      decisions: "权限、共享和删除",
      names: "设置名称和说明模式",
      others: "其他公司的菜单和服务",
      rest: "其余内容",
    },
  },
  "zh-TW": {
    intro:
      "Open Habitat讓團隊中的每個人在一台共用的伺服器上擁有自己的AI代理，透過瀏覽器使用。這份譯文由AI起草，在母語讀者檢查之前標示為Beta。你不需要Habitat帳號，也不需要會寫程式。",
    lead: "請像一般使用者一樣閱讀譯文。如果有錯誤、不清楚或不自然的地方，請寫下你會怎麼說。沒有問題就留空。不必全部讀完：前面的部分最重要，花十分鐘就很有幫助。",
    samples:
      "人名、數字和日期都是虛構的。同一則文字有幾種寫法時，會逐一列出。‹…›表示由Habitat填入的其他文字。",
    saved:
      "你寫的修改只儲存在這個瀏覽器中。完成後請按「用電子郵件寄送」，頁面會複製修改並開啟寫給 jari.mustonen@iki.fi 的郵件；也可以按「複製修改」自行寄送。",
    count: "修改：",
    send: "用電子郵件寄送",
    copy: "複製修改",
    copied: "已複製到剪貼簿。",
    manual: "請自行複製以下文字：",
    none: "還沒有修改。",
    field: "你的修改",
    paste: "修改內容太長，無法放進郵件連結。修改已複製到剪貼簿，請貼在這裡。",
    subject: "Open Habitat 譯文修改：{language}（{version}）",
    groups: {
      words: "通用詞語",
      start: "登入和初始設定",
      work: "側欄、對話和訊息輸入框",
      decisions: "權限、分享和刪除",
      names: "設定名稱和說明模式",
      others: "其他公司的選單和服務",
      rest: "其餘內容",
    },
  },
  ja: {
    intro:
      "Open Habitatは、チームの一人ひとりが共用サーバー上に自分のAIエージェントを持ち、ブラウザから使うためのソフトウェアです。この翻訳はAIが下書きしたもので、日本語を母語とする方が確認するまでBetaと表示しています。Habitatのアカウントもプログラミングの知識も必要ありません。",
    lead: "製品を使う人の目線で翻訳を読んでください。間違い、わかりにくい文、不自然な表現があれば、自分ならどう書くかを入力してください。問題がなければ空欄のままで構いません。すべて読む必要はありません。最初のほうが最も重要で、10分だけでも助かります。",
    samples:
      "名前、数字、日付は架空のものです。同じ文に複数の形がある場合は、それぞれを示しています。‹…›には、Habitatが別の文を入れます。",
    saved:
      "入力した修正案は、このブラウザにだけ保存されます。終わったら「メールで送信」を押すと、修正案をコピーして jari.mustonen@iki.fi 宛てのメールを開きます。「修正案をコピー」から自分で送ることもできます。",
    count: "修正案：",
    send: "メールで送信",
    copy: "修正案をコピー",
    copied: "クリップボードにコピーしました。",
    manual: "次のテキストを手動でコピーしてください：",
    none: "修正案はまだありません。",
    field: "修正案",
    paste:
      "修正案が長いため、メールのリンクに入りません。修正案はクリップボードにコピーしました。ここに貼り付けてください。",
    subject: "Open Habitat 翻訳の修正：{language}（{version}）",
    groups: {
      words: "全体で使う言葉",
      start: "サインインと初期設定",
      work: "サイドバー、会話、メッセージ欄",
      decisions: "権限、共有、削除",
      names: "設定の名前と説明モード",
      others: "他社のメニューとサービス",
      rest: "その他",
    },
  },
};

const escapeHtml = (text) =>
  text.replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
  );

const css = `
:root{color-scheme:light dark;--line:#8886;--soft:#8881;--dim:#666;--mark:#0a6}
@media(prefers-color-scheme:dark){:root{--dim:#aaa;--mark:#4c9}}
*{box-sizing:border-box}
body{margin:0 auto;max-width:52rem;padding:1rem 1rem 12rem;font:1rem/1.6 system-ui,sans-serif;overflow-wrap:anywhere}
h1{font-size:1.4rem;line-height:1.3}
h2{font-size:1.15rem;margin:2rem 0 .5rem}
details{border:1px solid var(--line);border-radius:.5rem;margin:.5rem 0}
summary{padding:.75rem;cursor:pointer;font-weight:600}
summary small,.spot,.key{color:var(--dim);font-weight:400;font-size:.8125rem}
.row{border-top:1px solid var(--line);padding:.75rem}
.row.done{border-left:4px solid var(--mark)}
.row p{margin:.25rem 0;white-space:pre-line}
.own{font-size:1.125rem}
.case+.case{border-top:1px dashed var(--line);margin-top:.5rem;padding-top:.25rem}
textarea{width:100%;font:inherit;padding:.5rem;border:1px solid var(--line);border-radius:.375rem;background:var(--soft);color:inherit;resize:vertical}
.bar{position:fixed;inset:auto 0 0;display:flex;flex-wrap:wrap;gap:.5rem 1rem;align-items:center;justify-content:center;padding:.75rem 1rem;background:Canvas;border-top:1px solid var(--line)}
.bar a{color:inherit}
#send,button{display:inline-flex;align-items:center;justify-content:center;font:inherit;font-weight:600;min-height:2.75rem;padding:.25rem 1rem;border-radius:.5rem;border:1px solid var(--line);background:ButtonFace;color:inherit;text-decoration:none}
#address{font-size:.875rem;overflow-wrap:anywhere}
#manual{flex-basis:100%;max-width:52rem}
[hidden]{display:none!important}
`;

// Runs in the page. `TAG`, `VERSION`, `AUTONYM`, `ADDRESS`, `LIMIT` and `T`
// are written before it, along with the text helpers above it.
function client() {
  const store = `native-review:${TAG}:`;
  const fields = [...document.querySelectorAll(".row textarea")];
  const row = (field) => field.closest(".row");
  const lines = (name, field) =>
    [...row(field).querySelectorAll(name)].map((p) => p.textContent);
  // A correction belongs to the wording it was written for: once a later
  // page has other words there, it no longer shows.
  const slot = (field) =>
    [row(field).dataset.key, ...lines(".own", field)].join("\n");
  const read = (key) => {
    try {
      return localStorage.getItem(store + key) ?? "";
    } catch {
      return "";
    }
  };
  const write = (key, value) => {
    try {
      if (value) localStorage.setItem(store + key, value);
      else localStorage.removeItem(store + key);
    } catch {
      // Without storage the corrections last as long as the page is open.
    }
  };
  const count = document.getElementById("count");
  const message = document.getElementById("message");
  const manual = document.getElementById("manual");
  const send = document.getElementById("send");
  const copy = document.getElementById("copy");
  const filled = () => fields.filter((field) => field.value.trim());
  const entries = (corrected) =>
    corrected.map((field) => ({
      key: row(field).dataset.key,
      en: lines(".en", field),
      own: lines(".own", field),
      correction: field.value.trim(),
    }));
  const fullText = (corrected) =>
    correctionsText({
      tag: TAG,
      version: VERSION,
      entries: entries(corrected),
    });
  const link = (corrected) =>
    mailtoLink({
      tag: TAG,
      autonym: AUTONYM,
      version: VERSION,
      subject: T.subject,
      paste: T.paste,
      entries: entries(corrected),
      address: ADDRESS,
      limit: LIMIT,
    });
  const updateLink = () => {
    send.setAttribute("href", link(filled()).href);
  };
  const marked = new Set();
  const mark = (field) => {
    const done = !!field.value.trim();
    row(field).classList.toggle("done", done);
    if (done) marked.add(field);
    else marked.delete(field);
    count.textContent = `${T.count} ${marked.size}`;
  };
  const showManual = (text) => {
    message.textContent = T.manual;
    manual.value = text;
    manual.hidden = false;
    manual.select();
  };
  const copied = () => {
    message.textContent = T.copied;
    manual.hidden = true;
  };
  count.textContent = `${T.count} 0`;
  for (const field of fields) {
    field.value = read(slot(field));
    if (field.value) mark(field);
  }
  updateLink();
  document.addEventListener("input", ({ target }) => {
    if (!target.closest(".row")) return;
    write(slot(target), target.value.trim());
    message.textContent = "";
    manual.hidden = true;
    mark(target);
    updateLink();
  });
  send.addEventListener("click", (event) => {
    const corrected = filled();
    manual.hidden = true;
    if (!corrected.length) {
      event.preventDefault();
      message.textContent = T.none;
      return;
    }
    updateLink();
    const text = fullText(corrected);
    let write;
    try {
      // Begin the clipboard write inside the press, before the mailto link
      // opens, so browsers that tie the clipboard to the press still allow it.
      write = navigator.clipboard.writeText(text);
    } catch {
      showManual(text);
      return;
    }
    write.then(
      () => copied(),
      () => showManual(text),
    );
  });
  copy.addEventListener("click", async () => {
    const corrected = filled();
    manual.hidden = true;
    if (!corrected.length) {
      message.textContent = T.none;
      return;
    }
    const text = fullText(corrected);
    try {
      await navigator.clipboard.writeText(text);
      copied();
    } catch {
      // A page opened from a file may not have the clipboard.
      showManual(text);
    }
  });
}

/** The page of one language. `groups` are in reading order; each part is a
 * place with its rows. */
export function reviewPage({ tag, autonym, version, groups }) {
  const t = { ...english, ...chrome[tag] };
  const both = (own, en) =>
    own === en
      ? `<p>${escapeHtml(en)}</p>`
      : `<p lang="${tag}">${escapeHtml(own)}</p><p lang="en"><small>${escapeHtml(en)}</small></p>`;
  const renderRow = ({ key, spot, cases }) =>
    `<div class="row" data-key="${escapeHtml(key)}">${
      spot ? `<div class="spot">${escapeHtml(spot)}</div>` : ""
    }${cases
      .map(
        (c) =>
          `<div class="case"><p class="en" lang="en">${escapeHtml(c.en)}</p><p class="own" lang="${tag}">${escapeHtml(c.own)}</p></div>`,
      )
      .join(
        "",
      )}<textarea rows="1" lang="${tag}" aria-label="${escapeHtml(t.field)}" placeholder="${escapeHtml(t.field)}"></textarea><div class="key">${escapeHtml(key)}</div></div>`;
  const body = groups
    .map((group) => {
      const own = t.groups[group.id];
      const title = own
        ? `<span lang="${tag}">${escapeHtml(own)}</span> · ${escapeHtml(group.title)}`
        : escapeHtml(group.title);
      return `<h2>${title}</h2>${group.parts
        .filter((part) => part.rows.length)
        .map(
          (part) =>
            `<details><summary>${escapeHtml(part.place)} <small>${part.rows.length}</small></summary>${part.rows.map(renderRow).join("\n")}</details>`,
        )
        .join("\n")}`;
    })
    .join("\n");
  const data = (value) => JSON.stringify(value).replaceAll("<", "\\u003c");
  const { groups: _, ...messages } = t;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>Open Habitat · ${escapeHtml(autonym)}</title>
<style>${css}</style>
</head>
<body>
<h1>Open Habitat · <span lang="${tag}">${escapeHtml(autonym)}</span></h1>
${both(t.intro, english.intro)}
${both(t.lead, english.lead)}
${both(t.samples, english.samples)}
${both(t.saved, english.saved)}
${body}
<div class="bar"><span id="count" lang="${tag}"></span><a id="send" href="mailto:${escapeHtml(mailAddress)}" lang="${tag}">${escapeHtml(t.send)}</a><button id="copy" type="button" lang="${tag}">${escapeHtml(t.copy)}</button><span id="address">${escapeHtml(mailAddress)}</span><span id="message" role="status" lang="${tag}"></span><textarea id="manual" rows="6" readonly hidden></textarea></div>
<script>
const TAG=${data(tag)},VERSION=${data(version)},AUTONYM=${data(autonym)},ADDRESS=${data(mailAddress)},LIMIT=${data(mailLinkLimit)},T=${data(messages)};
const mailAddress=${data(mailAddress)},mailLinkLimit=${data(mailLinkLimit)};
const releaseLine=${releaseLine.toString()};
const correctionsText=${correctionsText.toString()};
const mailtoLink=${mailtoLink.toString()};
(${client.toString()})();
</script>
</body>
</html>
`;
}
