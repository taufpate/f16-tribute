import type { ReactNode } from 'react';
import { Experience, type Chapter } from '@/components/Experience';
import { Specs } from '@/components/Specs';
import { Evolution } from '@/components/Evolution';
import { Gallery } from '@/components/Gallery';
import { World } from '@/components/World';
import { Videos } from '@/components/Videos';
import { Armament } from '@/components/Armament';
import { Doors, doors } from '@/components/Doors';
import { Nav } from '@/components/Nav';
import { LangProvider } from '@/components/Lang';
import { videos } from '@/data/videos';
import { facts, liveries, photos, type Facts } from '@/data';
import { num, path, PATHS, REPO, tr, type Lang, type Route, type T } from '@/i18n';
import { PDF } from '@/data/show';
import { world } from '@/data/world';
import { tb } from '@/data/tb';

const cats = (t: T) => [['vuelo', t("En vuelo", "In flight")], ['despegue', t("Despegues y aterrizajes", "Takeoffs and landings")], ['aereas', t("Vistas aéreas", "Aerial views")], ['formacion', t("Formaciones", "Formations")], ['cabina', t("Cabina", "Cockpit")], ['fuselaje', t("Detalles del fuselaje", "Airframe details")], ['motor', t("Motores", "Engines")], ['tren', t("Tren de aterrizaje", "Landing gear")], ['mantenimiento', t("Mantenimiento", "Maintenance")], ['pintura', t("Esquemas de pintura", "Paint schemes")], ['exhibicion', t("Exhibiciones aéreas", "Air shows")], ['historicas', t("Históricas", "Historical")]].map(([id, label]) => ({ id, label }));
const pick = (o: Facts['airframe'], k: string[]) => Object.fromEntries(k.map((x) => [x, { title: o[x].title, text: o[x].text, src: null }]));
const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const dated = (l: Lang) => (d: string) => { if (l === 'en') { if (d.includes('/') || /^\d{4}-\d{4}$/.test(d)) return d.replace(' / ', ' and ').replace('-', ' to '); const [y, m, dd] = d.split('-'); return dd ? `${MON[+m - 1]} ${+dd}, ${y}` : m ? `${MON[+m - 1]} ${y}` : y; } if (d.includes('/') || /^\d{4}-\d{4}$/.test(d)) return d.replace(' / ', ' y ').replace('-', ' a '); const [y, m, dd] = d.split('-'); return dd ? `${+dd} de ${MES[+m - 1]} de ${y}` : m ? `${MES[+m - 1]} de ${y}` : y; };
const GEO: [string, string, string, string, string][] = [
  ['https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM', 'Copernicus DEM GLO-30', '© DLR, Airbus, ESA', 'relieve', 'terrain'],
  ['https://registry.opendata.aws/terrain-tiles/', 'Terrain Tiles', 'Mapzen, USGS, NASA', 'relieve', 'terrain'],
  ['https://www.usgs.gov/programs/national-geospatial-program/national-map', 'USGS The National Map', 'Public domain', 'imagen aérea de Estados Unidos', 'aerial imagery of the United States'],
  ['https://geoservices.ign.fr/bdortho', 'IGN, BD ORTHO', 'Licence Ouverte 2.0', 'imagen aérea de París', 'aerial imagery of Paris'],
  ['https://maps.gsi.go.jp/development/ichiran.html', 'Geospatial Information Authority of Japan', 'GSI', 'imagen aérea de Tokio, reproyectada', 'aerial imagery of Tokyo, reprojected'],
  ['https://sentinels.copernicus.eu', 'Copernicus Sentinel-2', 'ESA', 'imagen de satélite del resto; contiene datos Copernicus modificados', 'satellite imagery elsewhere; contains modified Copernicus data'],
  ['https://esa-worldcover.org', 'ESA WorldCover 2021', 'CC BY 4.0', 'agua y zonas urbanas', 'water and built-up areas'],
  ['https://overturemaps.org', 'Overture Maps', 'ODbL 1.0', 'edificios', 'buildings'],
  ['https://www.openstreetmap.org/copyright', '© OpenStreetMap contributors', 'ODbL 1.0', 'edificios y pistas', 'buildings and runways'],
  ['https://sites.research.google/gr/open-buildings/temporal/', 'Google Open Buildings 2.5D Temporal', 'CC BY 4.0', 'alturas en Bogotá, Caracas y Río', 'heights in Bogotá, Caracas and Rio'],
  ['https://ourairports.com/data/', 'OurAirports', 'Public domain', 'aeropuertos', 'airports'],
];

/** Marco común: barra, contenido y pie con la página siguiente. */
export function Page({ lang, route, at = route, next, children }: { lang: Lang; route: Route; /** página que se marca en la barra, si no es ella misma */ at?: Route; next?: { href: string; img: string; name: string }; children: ReactNode }) {
  const t = tr(lang), D = doors(t); const i = D.findIndex((d) => d.r === at); const n = D[(i + 1) % D.length];
  return (
    <LangProvider lang={lang}>
      <a className="skip" href="#contenido">{t('Saltar al contenido', 'Skip to content')}</a>
      <Nav route={route} at={at} />
      <main id="contenido">{children}</main>
      <footer className="end">{route !== 'home' && <a className="next" href={next?.href ?? path(n.r, lang)}><img src={next?.img ?? n.img} alt="" loading="lazy" /><span>{t('Siguiente', 'Next')}</span><b>{next?.name ?? n.name}</b></a>}
        <div className="wrap"><p>{t('Tributo sin ánimo de lucro, sin relación con la Fuerza Aérea de Estados Unidos ni con Lockheed Martin.', 'A non-profit tribute, unaffiliated with the United States Air Force or Lockheed Martin.')} {t('Hecho por taufpate y Claude.', 'Made by taufpate and Claude.')}</p><nav aria-label={t('Pie', 'Footer')}><a href={path('credits', lang)}>{t('Fuentes y créditos', 'Sources and credits')}</a><a href={REPO} rel="noopener">{t('Código fuente, GPL 2.0', 'Source code, GPL 2.0')}</a></nav></div></footer>
    </LangProvider>);
}
type P = { lang: Lang };
const three = (lang: Lang) => { const F = facts(lang); return { liveries: liveries(lang), airframe: pick(F.airframe, Object.keys(F.airframe)), systems: pick(F.systems, Object.keys(F.systems)) }; };
/** Los enlaces antiguos con ancla (/#libreas) siguen llevando a su sitio. */
const OLD: Record<string, Route> = { exploracion: 'jet', libreas: 'livery', cabina: 'cockpit', especificaciones: 'data', evolucion: 'evo', historia: 'hist', operadores: 'ops', thunderbirds: 'tb', galeria: 'gallery', videos: 'videos', volar: 'fly', fuentes: 'credits' };

export function Home({ lang }: P) {
  const t = tr(lang); const map = Object.fromEntries(Object.entries(OLD).map(([k, r]) => [k, PATHS[r][lang === 'en' ? 1 : 0]]));
  const ld = { '@context': 'https://schema.org', '@type': 'WebSite', name: t('F-16 Fighting Falcon, un tributo interactivo', 'F-16 Fighting Falcon, an interactive tribute'), inLanguage: lang, about: { '@type': 'Thing', name: 'General Dynamics F-16 Fighting Falcon' } };
  return (
    <Page lang={lang} route="home">
      <script dangerouslySetInnerHTML={{ __html: `(function(){var m=${JSON.stringify(map)}[location.hash.slice(1)];if(m)location.replace(m+location.search)})()` }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <Experience only="hero" {...three(lang)} />
      <Doors lang={lang} />
    </Page>);
}
const Solo = ({ lang, route, only, title }: P & { route: Route; only: Exclude<Chapter, 'none'>; title: string }) => <Page lang={lang} route={route}><h1 className="sr">{title}</h1><Experience only={only} {...three(lang)} /></Page>;
export const Jet = ({ lang }: P) => <Solo lang={lang} route="jet" only="explore" title={tr(lang)('El F-16 en 3D, por fuera', 'The F-16 in 3D, outside')} />;
export const Livery = ({ lang }: P) => <Solo lang={lang} route="livery" only="livery" title={tr(lang)('Libreas del F-16', 'F-16 liveries')} />;
export const Cabin = ({ lang }: P) => <Solo lang={lang} route="cockpit" only="cockpit" title={tr(lang)('La cabina del F-16', 'The F-16 cockpit')} />;

export function Data({ lang }: P) {
  const t = tr(lang), F = facts(lang), sys = ['fbw', 'radar', 'engine', 'avionics', 'hmcs'];
  return <Page lang={lang} route="data"><h1 className="sr">{t('El F-16 en cifras', 'The F-16 in figures')}</h1><Specs variants={F.variants} sources={F.sources} />
    <section className="paper systems" aria-label={t("Sistemas", "Systems")}><div className="wrap"><h2>{t("Lo que no se ve desde fuera", "What you cannot see from outside")}</h2><div className="sys">{sys.map((k) => <article key={k}><h3>{F.systems[k].title}</h3><p>{F.systems[k].text}</p></article>)}</div></div></section></Page>;
}
export const Evo = ({ lang }: P) => <Page lang={lang} route="evo"><h1 className="sr">{tr(lang)('Evolución y variantes del F-16', 'F-16 evolution and variants')}</h1><Evolution variants={facts(lang).variants} photos={photos(lang).variants} /></Page>;
export function Hist({ lang }: P) {
  const t = tr(lang), F = facts(lang), P = photos(lang), fecha = dated(lang), h = F.history;
  return <Page lang={lang} route="hist"><h1 className="sr">{t('Historia del F-16', 'History of the F-16')}</h1>
          <section id="historia" className="hist">
            <div className="wrap"><h2>{t("Historia y legado", "History and legacy")}</h2>
              <blockquote><p>{lang === 'en' ? F.quotes[0].text : F.quotes[0].text_es}</p><footer>{F.quotes[0].attribution}. {t('Los pilotos lo llaman Viper.', 'Pilots call it the Viper.')}</footer></blockquote></div>
            <div className="story">{h.map((x, i) => { const p = P.history[x.id]; return (
              <article key={x.id} className={p ? (i % 2 ? 'ph right' : 'ph') : 'solo'}>
                {p && <figure><img src={`/fotos/${p.id}-1600.webp`} srcSet={`/fotos/${p.id}-800.webp 800w, /fotos/${p.id}-1600.webp 1600w`} sizes="(max-width: 900px) 100vw, 58vw" width={p.w} height={p.h} alt={p.title} loading="lazy" /><figcaption>{p.title}. <a href={p.page} rel="noopener">{p.credit}</a>, {p.licurl ? <a href={p.licurl} rel="noopener">{p.lic}</a> : p.lic}</figcaption></figure>}
                <div><p className="mono when">{fecha(x.date)}</p><h3>{x.title}</h3><p>{x.text}</p></div></article>); })}</div>
            <div className="wrap"><h3 className="sub">{t("Fechas que lo cambiaron", "Dates that changed it")}</h3><ol className="miles">{F.milestones.map((m) => <li key={m.date + m.text}><time className="mono">{fecha(m.date)}</time><span>{m.text}</span></li>)}</ol></div>
          </section></Page>;
}
export function Ops({ lang }: P) {
  const t = tr(lang), F = facts(lang), w = world(lang), nf = (n: number) => num(lang, n);
  return <Page lang={lang} route="ops"><h1 className="sr">{t('Operadores del F-16', 'F-16 operators')}</h1>
          <section id="operadores" className="ops"><div className="wrap">
            <div className="ops-head"><h2>{F.operators.filter((o) => o.status === 'current').length} {t('países lo vuelan hoy', 'countries fly it today')}</h2><p>{t(`Se han construido más de ${nf(4600)}. Lockheed Martin calcula que unos ${nf(F.production.in_service)} siguen en servicio; un directorio independiente cuenta cerca de ${nf(2102)}. La diferencia depende de qué se considere operativo.`, `More than ${nf(4600)} have been built. Lockheed Martin estimates that about ${nf(F.production.in_service)} are still in service; an independent directory counts close to ${nf(2102)}. The gap depends on what counts as operational.`)}</p></div>
            <World {...w} />
            <h3 className="sub">{t("Escuadrones estadounidenses", "American squadrons")}</h3>
            <div className="sqs">{F.squadrons.map((s) => <details key={s.name} name="sq"><summary><b className="code">{s.tail_code ?? '★'}</b><span>{s.nickname}</span><em>{s.name}</em></summary><p>{s.text}</p><p className="mono">{s.wing}, {s.base}. {t('Origen', 'Origins')}: {s.founded}</p></details>)}</div>
            <h3 className="sub">{t("Poco conocido", "Little known")}</h3>
            <div className="trivia">{F.trivia.map((t) => <article key={t.title}><h4>{t.title}</h4><p>{t.text}</p></article>)}</div>
          </div></section></Page>;
}
export const Arms = ({ lang }: P) => <Page lang={lang} route="arms"><Armament /></Page>;
export function Photos({ lang }: P) { const t = tr(lang), P = photos(lang); return <Page lang={lang} route="gallery"><h1 className="sr">{t('Galería de fotografías del F-16', 'F-16 photo gallery')}</h1><Gallery photos={P.gallery} cats={cats(t).filter((c) => P.gallery.some((p) => p.cat === c.id))} /></Page>; }
export const Films = ({ lang }: P) => <Page lang={lang} route="videos"><h1 className="sr">{tr(lang)('Videos del F-16', 'F-16 videos')}</h1><Videos /></Page>;
export function Credits({ lang }: P) {
  const t = tr(lang), F = facts(lang), P = photos(lang);
  return <Page lang={lang} route="credits"><h1 className="sr">{t('Fuentes y créditos', 'Sources and credits')}</h1>
          <section id="fuentes" className="foot"><div className="wrap">
            <h2>{t("Fuentes y créditos", "Sources and credits")}</h2>
            <p className="lead">{t("Tributo sin ánimo de lucro, sin relación con la Fuerza Aérea de Estados Unidos ni con Lockheed Martin. El uso de imágenes del Departamento de Defensa no implica su respaldo.", "A non-profit tribute, unaffiliated with the United States Air Force or Lockheed Martin. The appearance of Department of Defense imagery does not imply endorsement.")}</p>
            <div className="made"><h3>{t('Quién hizo este sitio', 'Who made this site')}</h3><p>{t('Idea y dirección:', 'Idea and direction:')} <a href="https://github.com/taufpate" rel="noopener">taufpate</a>{t(', que admira profundamente el F-16.', ', a great admirer of the F-16.')}</p><p>{t('Diseño, programación, investigación y textos:', 'Design, programming, research and writing:')} <a href="https://claude.com/claude-code" rel="noopener">Claude</a>{t(', la inteligencia artificial de Anthropic. También programó el simulador, los sombreadores, las acrobacias y los monumentos en 3D, y pintó las libreas marcadas como interpretación propia.', ', Anthropic’s AI. It also programmed the simulator, the shaders, the maneuvers and the 3D landmarks, and painted the liveries marked as our own interpretation.')}</p></div>
            <div className="cred"><div><h3>{t("Modelo 3D", "3D model")}</h3><p>{t('Célula, cabina y libreas derivan del', 'Airframe, cockpit and most liveries derive from the')} <a href="https://github.com/NikolaiVChr/f16" rel="noopener">{t('F-16 de FlightGear', 'FlightGear F-16')}</a>{t(', de Nikolai V. Chr. y colaboradores, bajo licencia GPL 2.0. Por eso el código de este sitio también es GPL 2.0. Las mallas se convirtieron a glTF y se rehicieron materiales, animación e iluminación. Hay una ', ', by Nikolai V. Chr. and contributors, under the GPL 2.0 license. That is why the code of this site is GPL 2.0 too. The meshes were converted to glTF, and materials, animation and lighting were rebuilt. A ')}<a href="/licencias/autores-f16-flightgear.txt">{t('lista completa de autores', 'full list of authors')}</a>{t(' con el sitio.', ' ships with the site.')}</p><p><a href={REPO} rel="noopener">{t('Descargar el código fuente completo en GitHub', 'Get the complete source code on GitHub')}</a></p></div>
              <div><h3>{t("Luz y mapas", "Light and maps")}</h3><p>{t('Entornos HDRI de', 'HDRI environments from')} <a href="https://polyhaven.com" rel="noopener">Poly Haven</a> (<a href="https://creativecommons.org/publicdomain/zero/1.0/" rel="noopener">CC0</a>). {t('Geometría del mapa:', 'Map geometry:')} <a href="https://www.naturalearthdata.com" rel="noopener">Natural Earth</a>, {t('dominio público.', 'public domain.')} {t('Diagramas de las acrobacias:', 'Maneuver diagrams:')} <a href={PDF.url} rel="noopener">{PDF.author}</a>, {t('dominio público.', 'public domain.')} {t('Sonido: motor F110 grabado por', 'Sound: F110 engine recorded by')} <a href="https://commons.wikimedia.org/wiki/File:General_Electric_F110-GE-100_-_177th_Fighter_Wing_gas_turbine_engine_testing.ogv" rel="noopener">Andrew Moseley, USAF</a>{t(', despegue grabado por', ', takeoff recorded by')} <a href="https://commons.wikimedia.org/wiki/File:Exercise_Sprint_26-2_F-16_Take_Offs_(993056).webm" rel="noopener">Airman 1st Class Jessel Fabara, USAF</a>{t(', exhibición en Oulu grabada por', ', Oulu display recorded by')} <a href="https://commons.wikimedia.org/wiki/File:F-16AM_Netherlands_Tour_de_Sky_Oulu_2014-08-09_09.webm" rel="noopener">MKFI</a>{t(' y pasada grabada por', ' and flyby recorded by')} <a href="https://commons.wikimedia.org/wiki/File:F-16_Fighting_Falcon_Take_Offs_(1023753).webm" rel="noopener">Senior Airman Leighton Lucero, USAF</a>, {t('dominio público; recortados y ecualizados.', 'public domain; trimmed and equalized.')} {t('Letras:', 'Typefaces:')} <a href="https://fonts.google.com/specimen/Saira" rel="noopener">Saira</a> {t('y', 'and')} <a href="https://fonts.google.com/specimen/IBM+Plex+Mono" rel="noopener">IBM Plex Mono</a> (<a href="https://openfontlicense.org" rel="noopener">OFL</a>).</p></div>
              <div><h3>{t("Fidelidad de las libreas", "Livery accuracy")}</h3><p>{t('Son reproducciones de aficionados sobre un F-16C, y los acabados metálicos son una aproximación visual. El YF-16, los F-16A y los biplazas se muestran con su pintura, no con su forma exacta. Las libreas marcadas como interpretación propia se pintaron para este sitio a partir de fotografías: respetan colores e insignias, no la posición exacta de cada mancha.', 'They are enthusiast reproductions on an F-16C, and the metallic finishes are a visual approximation. The YF-16, F-16A and two-seaters are shown by their paint, not their exact shape. Liveries marked as our own interpretation were painted for this site from photographs: they follow colors and insignia, not the exact position of every patch.')}</p></div></div>
            <h3 className="sub">{t('Lugares del simulador', 'Simulator locations')}</h3><ul className="src-list geo">{GEO.map(([u, n, l, es, en]) => <li key={u}><a href={u} rel="noopener">{n}</a> <span>{t(es, en)}{l && `, ${l}`}</span></li>)}</ul>
            <details><summary>{Object.keys({ ...F.sources, ...tb(lang).sources }).length} {t('fuentes consultadas', 'sources consulted')}</summary><ul className="src-list">{Object.entries({ ...F.sources, ...tb(lang).sources }).map(([k, s]) => <li key={k}><a href={s.url} rel="noopener">{s.title}</a> <span>{s.publisher}</span></li>)}</ul></details>
            <details><summary>{t("Créditos fotográficos", "Photo credits")}</summary><ul className="src-list">{[...new Map([...P.gallery, ...Object.values(P.variants), ...Object.values(P.history), ...tb(lang).all].map((p) => [p.id, p])).values()].map((p) => <li key={p.id}><a href={p.page} rel="noopener">{p.title}</a> <span>{p.credit}, {p.licurl ? <a href={p.licurl} rel="noopener">{p.lic}</a> : p.lic}</span></li>)}</ul></details>
            <details><summary>{t('Créditos de los videos', 'Video credits')}</summary><ul className="src-list">{videos(lang).map((v) => <li key={v.id}><a href={v.page} rel="noopener">{v.title}</a> <span>{v.author}, {v.licurl ? <a href={v.licurl} rel="noopener">{v.lic}</a> : v.lic}</span></li>)}</ul></details>
          </div></section></Page>;
}
