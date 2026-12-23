// The page native-review.mjs writes. It is one file that a person opens on
// a phone or a computer: no network, no fonts, nothing sent anywhere. What
// they write stays in their browser until they copy it.

const english = {
  lead: "Please read the translation the way a person using the product would. Where something is wrong, unclear or unnatural, write how you would say it. Leave the field empty where the text is fine. You need not read everything: the first parts matter most.",
  samples:
    "Names, numbers and dates are made up. When a text has several versions, each is shown. ‹…› stands for another text that Habitat fills in.",
  saved:
    "Your corrections stay in this browser. When you are done, press Copy and paste the text into a message to the person who sent you this page.",
  count: "Corrections:",
  copy: "Copy corrections",
  copied: "Copied. Paste it into a message.",
  manual: "Copy this text yourself:",
  none: "No corrections yet.",
  field: "Your correction",
  groups: {},
};
const chrome = {
  "zh-CN": {
    lead: "请像普通用户一样阅读译文。如果有错误、不清楚或不自然的地方，请写下你会怎么说。没有问题就留空。不必全部读完，前面的部分最重要。",
    samples:
      "人名、数字和日期都是虚构的。同一条文字有几种写法时，会逐一列出。‹…›表示由Habitat填入的其他文字。",
    saved:
      "你写的修改只保存在这个浏览器中。完成后请按“复制修改”，再粘贴到消息里，发给把此页面交给你的人。",
    count: "修改：",
    copy: "复制修改",
    copied: "已复制。请粘贴到消息中。",
    manual: "请自行复制以下文字：",
    none: "还没有修改。",
    field: "你的修改",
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
    lead: "請像一般使用者一樣閱讀譯文。如果有錯誤、不清楚或不自然的地方，請寫下你會怎麼說。沒有問題就留空。不必全部讀完，前面的部分最重要。",
    samples:
      "人名、數字和日期都是虛構的。同一則文字有幾種寫法時，會逐一列出。‹…›表示由Habitat填入的其他文字。",
    saved:
      "你寫的修改只儲存在這個瀏覽器中。完成後請按「複製修改」，再貼到訊息裡，傳給把這個頁面交給你的人。",
    count: "修改：",
    copy: "複製修改",
    copied: "已複製。請貼到訊息中。",
    manual: "請自行複製以下文字：",
    none: "還沒有修改。",
    field: "你的修改",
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
body{margin:0 auto;max-width:52rem;padding:1rem 1rem 6rem;font:1rem/1.6 system-ui,sans-serif;overflow-wrap:anywhere}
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
button{font:inherit;font-weight:600;min-height:2.75rem;padding:.25rem 1rem;border-radius:.5rem;border:1px solid var(--line)}
#manual{flex-basis:100%;max-width:52rem}
[hidden]{display:none!important}
`;

// Runs in the page. `TAG`, `COMMIT` and `T` are written before it.
function client() {
  const store = `native-review:${TAG}:`;
  const fields = [...document.querySelectorAll(".row textarea")];
  const row = (field) => field.closest(".row");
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
  const filled = () => fields.filter((field) => field.value.trim());
  const marked = new Set();
  const mark = (field) => {
    const done = !!field.value.trim();
    row(field).classList.toggle("done", done);
    if (done) marked.add(field);
    else marked.delete(field);
    count.textContent = `${T.count} ${marked.size}`;
  };
  count.textContent = `${T.count} 0`;
  for (const field of fields) {
    field.value = read(row(field).dataset.key);
    if (field.value) mark(field);
  }
  document.addEventListener("input", ({ target }) => {
    if (!target.closest(".row")) return;
    write(row(target).dataset.key, target.value.trim());
    message.textContent = "";
    manual.hidden = true;
    mark(target);
  });
  document.getElementById("copy").addEventListener("click", async () => {
    const corrected = filled();
    manual.hidden = true;
    if (!corrected.length) {
      message.textContent = T.none;
      return;
    }
    const lines = (name, field) =>
      [...row(field).querySelectorAll(name)].map((p) => p.textContent);
    const text = [
      `Open Habitat ${TAG}${COMMIT ? ` (${COMMIT})` : ""}`,
      ...corrected.map((field) =>
        [
          row(field).dataset.key,
          `  English: ${lines(".en", field).join(" / ")}`,
          `  Now: ${lines(".own", field).join(" / ")}`,
          `  Correction: ${field.value.trim()}`,
        ].join("\n"),
      ),
    ].join("\n\n");
    try {
      await navigator.clipboard.writeText(text);
      message.textContent = T.copied;
    } catch {
      // A page opened from a file may not have the clipboard.
      message.textContent = T.manual;
      manual.value = text;
      manual.hidden = false;
      manual.select();
    }
  });
}

/** The page of one language. `groups` are in reading order; each part is a
 * place with its rows. */
export function reviewPage({ tag, autonym, commit, groups }) {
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
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>Open Habitat · ${escapeHtml(autonym)}</title>
<style>${css}</style>
</head>
<body>
<h1>Open Habitat · <span lang="${tag}">${escapeHtml(autonym)}</span></h1>
${both(t.lead, english.lead)}
${both(t.samples, english.samples)}
${both(t.saved, english.saved)}
${body}
<div class="bar"><span id="count" lang="${tag}"></span><button id="copy" type="button" lang="${tag}">${escapeHtml(t.copy)}</button><span id="message" role="status" lang="${tag}"></span><textarea id="manual" rows="6" readonly hidden></textarea></div>
<script>
const TAG=${data(tag)},COMMIT=${data(commit)},T=${data(messages)};
(${client.toString()})();
</script>
</body>
</html>
`;
}
