import type { ReactNode } from 'react';
import { Page } from './Pages';
import { Formation } from '@/components/Formation';
import { Gallery } from '@/components/Gallery';
import { Videos } from '@/components/Videos';
import { extraDiagram, maneuvers, PDF } from '@/data/show';
import type { Photo } from '@/data';
import { tb } from '@/data/tb';
import { path, tr, type Lang, type Route, type T } from '@/i18n';

type P = { lang: Lang };
const HERO = '/posters/thunderbirds.webp';
export const tbPages = (t: T): { r: Route; name: string; text: string }[] => [
  { r: 'air', name: t('Espectáculo', 'Show'), text: t('45 acrobacias en 3D, con la cámara y la ciudad que elijas.', '45 maneuvers in 3D, with the camera and city you choose.') },
  { r: 'tbMoves', name: t('Acrobacias', 'Maneuvers'), text: t('Los diagramas oficiales, figura por figura.', 'The official diagrams, one by one.') },
  { r: 'tbTeam', name: t('Equipo', 'Team'), text: t('Quién hace qué, en el aire y en tierra.', 'Who does what, in the air and on the ground.') },
  { r: 'tbJet', name: t('Avión', 'Jet'), text: t('Qué cambia en su F-16 y qué volaron antes.', 'What is different about their F-16, and what came before it.') },
  { r: 'tbHist', name: t('Historia', 'History'), text: t('Desde 1953, con sus días buenos y los peores.', 'Since 1953, through good days and the worst ones.') },
  { r: 'tbPhotos', name: t('Fotos y videos', 'Photos and videos'), text: t('El equipo, de cerca.', 'The team, up close.') },
];
function Frame({ lang, route, children }: P & { route: Route; children: ReactNode }) {
  const t = tr(lang), L = tbPages(t); const i = L.findIndex((x) => x.r === route), n = L[i + 1];
  return <Page lang={lang} route={route} at="tb" next={n && { href: path(n.r, lang), img: HERO, name: n.name }}><div className="tbs"><nav className="tbs-nav" aria-label="Thunderbirds"><a href={path('tb', lang)} aria-current={route === 'tb' ? 'page' : undefined}>Thunderbirds</a>{L.map((x) => <a key={x.r} href={path(x.r, lang)} aria-current={x.r === route ? 'page' : undefined}>{x.name}</a>)}</nav>{children}</div></Page>;
}
const Cite = ({ lang, keys }: P & { keys: string[] }) => { const D = tb(lang); const u = [...new Set(keys)].filter((k) => D.sources[k]); return u.length ? <p className="cite">{tr(lang)('Fuentes', 'Sources')}: {u.map((k, i) => <span key={k}>{i > 0 && ', '}<a href={D.sources[k].url} rel="noopener">{D.sources[k].title}</a></span>)}.</p> : null; };
const Pic = ({ p, sizes = '100vw' }: { p: Photo; sizes?: string }) => <figure className={p.h > p.w ? 'tall' : undefined}><img src={`/fotos/${p.id}-1600.webp`} srcSet={`/fotos/${p.id}-800.webp 800w, /fotos/${p.id}-1600.webp 1600w`} sizes={sizes} width={p.w} height={p.h} alt={p.title} loading="lazy" /><figcaption>{p.title}. <a href={p.page} rel="noopener">{p.credit}</a>, {p.licurl ? <a href={p.licurl} rel="noopener">{p.lic}</a> : p.lic}</figcaption></figure>;

export function TbHome({ lang }: P) {
  const t = tr(lang), D = tb(lang), M = maneuvers(lang), show = path('air', lang), team = D.photo('tb-b52');
  return <Frame lang={lang} route="tb">
    {/* los enlaces antiguos a una figura (/thunderbirds/#high-burst) abren el espectáculo */}
    <script dangerouslySetInnerHTML={{ __html: `(function(){var h=location.hash.slice(1);if(${JSON.stringify(M.map((m) => m.id))}.indexOf(h)>=0)location.replace(${JSON.stringify(show)}+location.search+'#'+h)})()` }} />
    <section className="tbs-hero"><img src={HERO} alt={t('Seis F-16 de los Thunderbirds en formación delta dentro de un rizo, en la animación 3D', 'Six Thunderbirds F-16s in delta formation inside a loop, in the 3D animation')} width="1920" height="1080" /><div className="wrap"><h1>Thunderbirds</h1><p>{t('El equipo de demostración de la Fuerza Aérea de Estados Unidos. Seis F-16 blancos que llevan desde 1983 enseñando de qué es capaz este avión.', 'The United States Air Force demonstration team. Six white F-16s that have been showing what this jet can do since 1983.')}</p><p className="row"><a className="btn" href={show}>{t('Ver el espectáculo', 'Watch the show')}</a><a className="btn line" href={`${show}?lugar=nuevayork#delta-loop`}>{t('Verlo sobre Nueva York', 'Watch it over New York')}</a></p></div></section>
    <section className="tbs-num wrap"><dl>{D.numbers.map((n) => <div key={n.label}><dd>{n.value}</dd><dt>{n.label}</dt></div>)}</dl><Cite lang={lang} keys={D.numbers.flatMap((n) => n.src)} /></section>
    <nav className="tbs-doors wrap" aria-label={t('Secciones de los Thunderbirds', 'Thunderbirds sections')}>{tbPages(t).map((x) => <a key={x.r} href={path(x.r, lang)}><b>{x.name}</b><span>{x.text}</span></a>)}</nav>
    {team && <section className="tbs-full"><Pic p={team} /></section>}
    <section className="wrap tbs-triv"><h2>{t('Lo que casi nadie cuenta', 'What rarely gets told')}</h2><div>{D.trivia.map((x) => <article key={x.title}><h3>{x.title}</h3><p>{x.text}</p></article>)}</div><Cite lang={lang} keys={D.trivia.flatMap((n) => n.src)} /></section>
  </Frame>;
}
const MES = { es: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'], en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] };
const day = (l: Lang, d: string) => { const [, m, q] = d.split('-'); return m ? (l === 'en' ? `${MES.en[+m - 1]}${q ? ` ${+q}` : ''}` : `${q ? `${+q} ` : ''}${MES.es[+m - 1]}`) : ''; };
export function TbHist({ lang }: P) {
  const t = tr(lang), D = tb(lang);
  return <Frame lang={lang} route="tbHist"><div className="wrap tbs-top"><h1>{t('Setenta años de espectáculo', 'Seventy years on show')}</h1></div>
    <ol className="tbs-line wrap">{D.history.map((h) => <li key={h.date + h.title} className={h.photo ? 'ph' : ''}><time dateTime={h.date}><b>{h.date.slice(0, 4)}</b><span>{day(lang, h.date)}</span></time><div><h2>{h.title}</h2><p>{h.text}</p></div>{h.photo && <Pic p={h.photo} sizes="(max-width:900px) 100vw, 45vw" />}</li>)}</ol>
    <div className="wrap"><Cite lang={lang} keys={D.history.flatMap((n) => n.src)} /></div></Frame>;
}
export function TbTeam({ lang }: P) {
  const t = tr(lang), D = tb(lang), fly = D.positions.filter((p) => p.n <= 6), ground = D.positions.filter((p) => p.n > 6), pic = D.photo('tb-ceremonia');
  return <Frame lang={lang} route="tbTeam"><div className="wrap tbs-top"><h1>{t('El equipo', 'The team')}</h1><p>{t('El número pintado en el avión dice qué lugar ocupa en la formación y qué trabajo hace.', 'The number painted on each jet says where it flies in the formation and what its job is.')}</p></div>
    <ol className="tbs-pos wrap">{fly.map((p) => <li key={p.n}><b aria-hidden>{p.n}</b><div><h2>{p.name}</h2><p>{p.text}</p></div></li>)}</ol>
    <section className="tbs-blue"><div className="wrap"><h2>{t('Cómo se colocan', 'How they line up')}</h2><Formation list={D.formations} /><p className="cite">{t('Esquema visto desde arriba. Las distancias están ampliadas para que se distinga cada avión.', 'Diagram seen from above. Distances are enlarged so each jet can be told apart.')}</p></div></section>
    <section className="wrap tbs-triv"><h2>{t('Los otros oficiales', 'The other officers')}</h2><div>{ground.map((p) => <article key={p.n}><h3>{p.n}. {p.name}</h3><p>{p.text}</p></article>)}</div></section>
    {pic && <section className="tbs-full"><Pic p={pic} /></section>}
    <section className="wrap tbs-triv"><h2>{t('Detrás de cada vuelo', 'Behind every flight')}</h2><div>{D.crew.map((x) => <article key={x.title}><h3>{x.title}</h3><p>{x.text}</p></article>)}</div><Cite lang={lang} keys={[...D.positions, ...D.crew, ...D.formations.map(() => ({ src: [] as string[] }))].flatMap((n) => n.src)} /></section></Frame>;
}
export function TbJet({ lang }: P) {
  const t = tr(lang), D = tb(lang);
  return <Frame lang={lang} route="tbJet"><div className="wrap tbs-top"><h1>{t('Casi un ', 'Almost a regular ')}<span className="nb">F-16</span>{t(' cualquiera', '')}</h1><p className="row"><a className="btn ink" href={`${path('livery', lang)}?librea=thunderbirds`}>{t('Ver su pintura en 3D', 'See its paint in 3D')}</a></p></div>
    <img className="tbs-side" src="/posters/liv-thunderbirds.webp" alt={t('F-16C con la pintura de los Thunderbirds', 'F-16C in Thunderbirds paint')} />
    <section className="wrap tbs-triv first"><div>{D.aircraft.map((x) => <article key={x.title}><h3>{x.title}</h3><p>{x.text}</p></article>)}</div></section>
    <section className="tbs-jets"><div className="wrap"><h2>{t('Todos los aviones del equipo', 'Every jet the team has flown')}</h2><ol>{D.jets.map((j) => <li key={j.name} className={j.photo ? '' : 'solo'}>{j.photo ? <Pic p={j.photo} sizes="(max-width:900px) 100vw, 45vw" /> : null}<div><p className="yr">{j.from}{j.to ? (j.to === j.from ? '' : `–${j.to}`) : t(' a hoy', ' to today')}</p><h3>{j.name}</h3><p>{j.text}</p></div></li>)}</ol><Cite lang={lang} keys={[...D.aircraft, ...D.jets].flatMap((n) => n.src)} /></div></section></Frame>;
}
export function TbMoves({ lang }: P) {
  const t = tr(lang), show = path('air', lang), L = maneuvers(lang).filter((m) => m.img);
  return <Frame lang={lang} route="tbMoves"><div className="wrap tbs-top"><h1>{t('Las acrobacias', 'The maneuvers')}</h1><p>{t('Son los diagramas que el propio equipo entrega a la autoridad de aviación. Toca uno para verlo volar.', 'These are the diagrams the team itself files with the aviation authority. Tap one to see it fly.')}</p></div>
    <div className="sheet"><div className="wrap"><ul>{L.map((m) => <li key={m.id}><a href={`${show}#${m.id}`}><img src={m.img!.src} width={m.img!.w} height={m.img!.h} alt={t(`Diagrama de ${m.name}`, `Diagram of ${m.name}`)} loading="lazy" /><span>{m.name}</span></a></li>)}<li><a href={`${show}#max-climb`}><img src={extraDiagram.src} width={extraDiagram.w} height={extraDiagram.h} alt={t(`Diagrama de ${extraDiagram.name}`, `Diagram of ${extraDiagram.name}`)} loading="lazy" /><span>{extraDiagram.name}</span></a></li></ul>
      <p className="cite">{t('Diagramas', 'Diagrams')}: {PDF.author}, <a href={PDF.url} rel="noopener">{PDF.title}</a>, {t('publicado por la FAA. Obra del gobierno de Estados Unidos, en dominio público; aquí solo se recortaron los márgenes. Las animaciones siguen su orden y su forma. Los radios, las alturas exactas y los tiempos son una aproximación propia.', 'published by the FAA. A work of the United States government, in the public domain; only the margins were cropped here. The animations follow its order and shapes. Radii, exact heights and timing are our own approximation.')}</p></div></div></Frame>;
}
export function TbPhotos({ lang }: P) {
  const t = tr(lang), D = tb(lang);
  return <Frame lang={lang} route="tbPhotos"><h1 className="sr">{t('Fotos y videos de los Thunderbirds', 'Thunderbirds photos and videos')}</h1>{D.gallery.length > 0 && <Gallery photos={D.gallery} cats={[]} intro={t(`${D.gallery.length} fotografías del equipo, cada una con su autor y su licencia.`, `${D.gallery.length} photographs of the team, each with its author and license.`)} />}<Videos only="tb-" /></Frame>;
}
