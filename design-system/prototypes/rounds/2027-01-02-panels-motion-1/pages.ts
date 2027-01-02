// The two offered views and the editor: complete pages in frames of their own,
// as the product shows them. The video cannot carry a frame, so it is given the
// same markup under .vp.
export type Page = "a" | "b" | "c";
const css = `.vp{--t:#1d2321;--q:#5d6a64;--b:#fff;--s:#f1f5f1;--l:#d9e0da;--g:#2f6f4f;font:15px/1.5 system-ui,sans-serif;color:var(--t);background:var(--b);min-height:100%;box-sizing:border-box;padding:24px 26px 40px}
.vp[data-dark]{--t:#e9eeea;--q:#a3afa8;--b:#171b19;--s:#212724;--l:#343c37;--g:#8fcfab}
.vp :is(h1,h2){letter-spacing:0;font-weight:700}.vp h1{font-size:25px;line-height:1.2;margin:0 0 4px}.vp h2{font-size:16px;margin:22px 0 8px}.vp p{margin:0 0 10px;max-width:62ch}.vp .q{color:var(--q)}
.vp ol{list-style:none;margin:0;padding:0;border-top:1px solid var(--l)}.vp li{display:grid;grid-template-columns:58px 1fr;gap:10px;padding:10px 0;border-bottom:1px solid var(--l)}.vp li b{font-variant-numeric:tabular-nums}
.vp button{font:inherit;color:inherit;background:var(--s);border:1px solid var(--l);border-radius:8px;padding:6px 12px;cursor:pointer;margin:0 6px 12px 0}.vp button[aria-pressed=true]{background:var(--g);color:var(--b);border-color:var(--g)}
.vp svg{display:block;width:100%;height:auto;background:var(--s);border-radius:10px}
.vp.code{font:13px/1.65 ui-monospace,monospace;padding:14px 18px;white-space:pre-wrap;outline:0}.vp.code i{font-style:normal;color:var(--g)}`;
const stop = (at: string, what: string, more: string) => `<li><b>${at}</b><span>${what}<br><span class="q">${more}</span></span></li>`;
const trees = Array.from({ length: 30 }, (_, i) => {
	const x = (i * 97) % 540, y = 30 + ((i * 61) % 300);
	return `<path d="M${x} ${y + 24}l10-24 10 24z" fill="#6a9a72" opacity=".75"/>`;
}).join("");
const body: Record<Page, string> = {
	a: `<h1>Metsäretki lauantaina</h1><p class="q">Lammenkierros, 5 kilometriä, kahdeksan retkeläistä</p>
<button aria-pressed="true">Poutareitti</button><button aria-pressed="false">Sadereitti</button>
<ol>${stop("10.00", "Lähtö pysäköintialueelta", "Tarkistetaan kengät ja vesipullot.")}${stop("11.00", "Tauko näköalapaikalla", "Harjulta näkyy koko lampi.")}${stop("12.00", "Eväät laavulla", "Kaivo on polun vasemmalla puolella.")}${stop("13.15", "Pitkospuut lammen rantaan", "Kuljetaan jonossa ja jätetään väliä.")}${stop("14.45", "Takaisin autoilla", "Paluu lammen länsipuolta.")}</ol>
<h2>Mukaan</h2><p>Puoli litraa vettä, eväät, sadetakki ja istuinalusta. Polttopuut ovat laavulla valmiina.</p>
<h2>Jos sataa</h2><p>Laavu pitää sateen. Kierrämme silloin lammen itäpuolelta, koska pitkospuut ovat märkinä liukkaat.</p>`,
	b: `<h1>Lammenkierroksen kartta</h1><p class="q">Kaivo, laavu ja näköalapaikka</p>
<svg viewBox="0 0 560 400" role="img" aria-label="Reitti kiertää lammen"><rect width="560" height="400" fill="none"/>${trees}<ellipse cx="330" cy="225" rx="120" ry="72" fill="#7fb0cc"/><path d="M60 360C40 250 110 120 250 92s250 40 250 130-110 130-220 120S100 380 60 360z" fill="none" stroke="#b4512f" stroke-width="6" stroke-dasharray="15 10"/><g font-family="system-ui" font-size="16" font-weight="600" fill="currentColor"><circle cx="60" cy="360" r="8" fill="#b4512f"/><text x="76" y="384">Lähtö</text><circle cx="250" cy="92" r="8" fill="#b4512f"/><text x="226" y="74">Näköala</text><circle cx="498" cy="210" r="8" fill="#b4512f"/><text x="446" y="194">Laavu</text></g></svg>
<h2>Matkat</h2><ol>${stop("1,6", "Lähtö – näköalapaikka", "Nousua 70 metriä.")}${stop("1,5", "Näköalapaikka – laavu", "Loivaa alamäkeä.")}${stop("1,9", "Laavu – lähtö", "Tasaista rantapolkua.")}</ol>`,
	c: `<i># Metsäretken ohjelma</i>

Lähtö lauantaina kello 10 pysäköintialueelta.
Mukana on kahdeksan retkeläistä.

<i>## Aikataulu</i>

- 10.00 Lähtö
- 11.00 Tauko näköalapaikalla
- 12.00 Eväät laavulla
- 13.15 Pitkospuut lammen rantaan
- 14.45 Takaisin autoilla

<i>## Mukaan</i>

- puoli litraa vettä
- eväät ja istuinalusta
- sadetakki

<i>## Jos sataa</i>

Kierretään lammen itäpuolelta. Matka
pitenee puoli kilometriä.
`,
};
export const copyCSS = css;
export const copyOf = (id: Page, dark: boolean) => `<div class="vp${id === "c" ? " code" : ""}"${dark ? " data-dark" : ""}>${body[id]}</div>`;
const answer = `addEventListener("message",e=>{if(e.source===parent&&e.data&&e.data.type==="oh-view-check")parent.postMessage({type:"oh-view-status",challenge:e.data.challenge},"*")});
const v=document.querySelector(".vp");if(/ah-theme=dark/.test(location.hash))v.dataset.dark="";
document.addEventListener("click",e=>{const b=e.target.closest("button");if(b)for(const x of document.querySelectorAll("button"))x.setAttribute("aria-pressed",x===b)});
window.born=(window.born||0)+1;`;
export const address = (id: Page) =>
	`data:text/html;charset=utf-8,${encodeURIComponent(`<!doctype html><html lang="fi"><meta charset="utf-8"><title>${id}</title><style>html,body{margin:0;height:100%}${css}</style><body>${copyOf(id, false).replace('class="vp code"', 'class="vp code" contenteditable="true" spellcheck="false" aria-label="ohjelma.md"')}<script>${answer}</script></body></html>`)}`;
