// 约定 in the inspector's 「世界如何接触你」 page: what people have undertaken for a later time (who, with whom, where,
// from when to when), with one button each to take it away. The data comes from the arrangements module
// (arrangements/panel.ts).
import type { ArrangementsViewData } from '../arrangements';
import { t } from './i18n';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const chip = (s: string, tone = '') => `<span class="ci-chip${tone ? ` ci-${tone}` : ''}">${esc(s)}</span>`;

/** The section's inner HTML. */
export function arrangementsHtml(v: ArrangementsViewData | null): string {
  if (!v || !v.items.length) return `<div class="ci-empty">${esc(t('arNone'))}</div>`;
  return v.items.map((a) => `<div class="ci-item" data-key="ar-${esc(a.id)}"><div class="ci-head"><span class="ci-title">${esc(a.what)}</span>`
    + `${a.met ? chip(t('arMet'), 'accent') : a.due ? chip(t('arDue'), 'warn') : chip(a.comes, 'muted')}<span class="ci-sp"></span>`
    + `<span class="ci-actions"><button class="menu_button ci-btn" data-act="ar-end" data-id="${esc(a.id)}" title="${esc(t('arEndTip'))}">${esc(t('arEnd'))}</button></span></div>`
    + `<div class="ci-body"><div class="ci-meta">${esc(t('arBy').replace('{who}', a.by.join('、')))}${a.with.length ? ` · ${esc(t('arWith').replace('{who}', a.with.join('、')))}` : ''}${a.place ? ` · ${esc(a.place)}` : ''}</div>`
    + `<div class="ci-meta">${esc(a.until ? t('arFromTo').replace('{from}', a.comes).replace('{to}', a.until) : a.comes)}</div></div></div>`).join('');
}
