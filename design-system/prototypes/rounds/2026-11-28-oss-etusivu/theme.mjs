// Day and Night, as the product's theme choice draws them (web/src/components/Icon.tsx's sun and moon).
// theme-client.js sets aria-pressed and stores the choice where the documentation's theme menu keeps it.
const SUN = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>';
const MOON = '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>';
const icon = (d) => `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
export const themeChoice = () => `<div class="j-theme" role="group" aria-label="Theme">${[['light', 'Day', SUN], ['dark', 'Night', MOON]].map(([id, l, d]) => `<button type="button" data-theme-choice="${id}" aria-label="${l}" title="${l}" aria-pressed="false">${icon(d)}</button>`).join('')}</div>`;
