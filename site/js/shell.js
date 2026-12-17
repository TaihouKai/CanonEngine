// What every page of the site shares: the language (remembered across pages) and the menu on small screens.
import { apply, detectLang, lang, saveLang } from './i18n.js';

export function startShell(onLang) {
  const set = (l) => {
    apply(l);
    for (const s of document.querySelectorAll('#lang span')) s.classList.toggle('on', s.dataset.k === l);
    onLang?.(l);
  };
  set(detectLang());
  document.getElementById('lang')?.addEventListener('click', () => { const l = lang() === 'zh' ? 'en' : 'zh'; saveLang(l); set(l); });
  if (innerWidth < 900) document.querySelector('details.toc')?.removeAttribute('open');
  const nav = document.querySelector('.top nav'), btn = document.querySelector('.menu-btn');
  btn?.addEventListener('click', () => { const open = nav.classList.toggle('open'); btn.setAttribute('aria-expanded', String(open)); });
  nav?.addEventListener('click', (e) => { if (e.target.closest('a')) { nav.classList.remove('open'); btn?.setAttribute('aria-expanded', 'false'); } });
}
