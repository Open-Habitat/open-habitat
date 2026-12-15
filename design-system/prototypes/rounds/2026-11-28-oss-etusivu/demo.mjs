// Both the front page and the blog use this frame. The caller supplies URLs
// so the frame need not know which site directory the scene is published in.
const esc = (s) => String(s).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

// The demo frame's icons, drawn at build time on each button's own box, so a
// glyph scales with its button. The play triangle is equilateral with rounded
// corners (a stroke in the fill's colour, round joins); its height with the
// stroke is 40 % of the box, and its centroid, which for an equilateral
// triangle is also the centre of the rounded shape, sits on the box's centre:
// the bounding box is therefore 1/6 of its width right of centre, which is
// what makes it look centred in the circle.
function tri(size) {
  const stroke = size * 0.06, a = size * 0.4 - stroke, w = (a * Math.sqrt(3)) / 2, c = size / 2, x0 = c - w / 3;
  const f = (n) => +n.toFixed(3);
  return `<path d="M${f(x0)} ${f(c - a / 2)}L${f(x0 + w)} ${f(c)}L${f(x0)} ${f(c + a / 2)}Z" fill="currentColor" stroke="currentColor" stroke-width="${f(stroke)}" stroke-linejoin="round"/>`;
}
// The corner buttons are 40 units across; each glyph is 16 units (40 %) tall and centred.
const ICON = {
  big: `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">${tri(100)}</svg>`,
  play: `<svg class="demo-i-play" viewBox="0 0 40 40" aria-hidden="true" focusable="false">${tri(40)}</svg>`,
  pause: '<svg class="demo-i-pause" viewBox="0 0 40 40" aria-hidden="true" focusable="false"><rect x="13.5" y="12" width="4.5" height="16" rx="1.5" fill="currentColor"/><rect x="22" y="12" width="4.5" height="16" rx="1.5" fill="currentColor"/></svg>',
  fs: '<svg class="demo-i-fs" viewBox="0 0 40 40" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 17v-4h4M27 17v-4h-4M13 23v4h4M27 23v4h-4"/></svg>',
  fsExit: '<svg class="demo-i-fs-exit" viewBox="0 0 40 40" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 13v4h-4M23 13v4h4M17 27v-4h-4M23 27v-4h4"/></svg>',
};
export const clock = (s) => { const n = Math.max(0, Math.round(s)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };

// A row's demo: a live scene (a self-contained HTML file that scales to its
// box) behind its poster. The demo starts on the poster with a glass play
// button and the scene's length; demo-client.js makes the sandboxed iframe only
// when the reader presses play, so a reader who never plays loads no scene.
// Once it plays, a pause/play and a full-screen button sit in the corner. The
// iframe takes no pointer events, so the wheel over it scrolls the page; the
// buttons send the scene {scenecast:'pause'|'play'} and show the state it
// answers with, so play continues from the paused frame. The buttons stay
// hidden without JavaScript, which leaves the Day poster. With JavaScript,
// the poster and scene follow the page theme.
export function demo({ live, poster, posterDark, alt, length, caption, chapters }) {
  return `<figure class="demo" data-demo="${esc(live)}" data-dur="${length}"${chapters ? ` data-chapters="${esc(JSON.stringify(chapters))}"` : ''}>
  <div class="demo-box" data-state="idle"><img class="demo-poster" src="${esc(poster)}" data-dark-src="${esc(posterDark)}" width="1920" height="1080" loading="lazy" decoding="async" alt="${esc(alt)}"><div class="demo-hit" aria-hidden="true"></div><button type="button" class="demo-big" hidden aria-label="Play the demo, ${clock(length)}"><span class="demo-big-i">${ICON.big}</span><span class="demo-len" aria-hidden="true">${clock(length)}</span></button><div class="demo-corner"><button type="button" class="demo-btn demo-toggle" aria-label="Play the demo">${ICON.play}${ICON.pause}</button><button type="button" class="demo-btn demo-fs" aria-label="Full screen">${ICON.fs}${ICON.fsExit}</button></div></div>
  ${caption ? `<figcaption>${esc(caption)}</figcaption>` : ''}
</figure>`;
}
