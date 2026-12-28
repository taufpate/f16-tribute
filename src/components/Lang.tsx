'use client';
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { CLAVE } from '@/idioma';
import { path, tr, type Lang, type Route } from '@/i18n';
const Ctx = createContext<Lang>('es');
export const LangProvider = ({ lang, children }: { lang: Lang; children: ReactNode }) => <Ctx.Provider value={lang}>{children}</Ctx.Provider>;
export const useLang = () => useContext(Ctx);
export const useT = () => { const l = useLang(); return useMemo(() => tr(l), [l]); };
/** Cambia de idioma sin perder la sección, la librea ni la misión elegida */
export function LangSwitch({ route, className }: { route: Route; className?: string }) {
  const l = useLang(); const to: Lang = l === 'es' ? 'en' : 'es';
  return <a className={className ?? 'lang'} href={path(route, to)} hrefLang={to} lang={to} onClick={(e) => { try { localStorage.setItem(CLAVE, to); } catch { /* sin memoria */ } const m = document.querySelector<HTMLElement>('[data-at]')?.dataset.at; e.currentTarget.href = path(route, to) + location.search + (m ? `#${m}` : ''); }}>{to === 'en' ? 'English' : 'Español'}</a>;
}
