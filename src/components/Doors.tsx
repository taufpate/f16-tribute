import { path, tr, type Lang, type Route, type T } from '@/i18n';
export interface Door { r: Route; name: string; text: string; img: string }
const f = (id: string) => `/fotos/${id}-1600.webp`;
/** Las páginas del sitio, en orden de recorrido. Las usan la barra, la portada y el enlace «Siguiente». */
export const doors = (t: T): Door[] => [
  { r: 'jet', name: t('Avión', 'Aircraft'), text: t('Dale la vuelta, mueve sus piezas y ábrelo por dentro.', 'Walk around it, move its parts and take it apart.'), img: f('vuelo-28') },
  { r: 'livery', name: t('Libreas', 'Liveries'), text: t('Cincuenta y seis pinturas de todo el mundo sobre el mismo avión.', 'Fifty-six paint schemes from around the world on the same jet.'), img: f('ausaf-20') },
  { r: 'cockpit', name: t('Cabina', 'Cockpit'), text: t('Siéntate dentro y mira para qué sirve cada mando.', 'Take a seat and see what each control is for.'), img: f('cabina-10') },
  { r: 'fly', name: t('Volar', 'Fly'), text: t('Un simulador sobre catorce lugares reales, de Manhattan al Salto Ángel.', 'A simulator over fourteen real places, from Manhattan to Angel Falls.'), img: '/posters/volar.webp' },
  { r: 'tb', name: 'Thunderbirds', text: t('Su historia, su equipo y cuarenta y cinco acrobacias en 3D.', 'Their history, their team and forty-five maneuvers in 3D.'), img: '/posters/thunderbirds.webp' },
  { r: 'arms', name: t('Armamento', 'Weapons'), text: t('Misiles, bombas, tanques y barquillas, dibujados a la misma escala.', 'Missiles, bombs, tanks and pods, drawn at the same scale.'), img: f('ausaf-10') },
  { r: 'data', name: t('Cifras', 'Figures'), text: t('Medidas, motor y límites de cada variante, con su fuente.', 'Size, engine and limits of each variant, with sources.'), img: f('motor-3') },
  { r: 'evo', name: t('Evolución', 'Evolution'), text: t('Del YF-16 al Block 70, nueve versiones comparadas.', 'From the YF-16 to the Block 70, nine versions compared.'), img: f('viper-2') },
  { r: 'hist', name: t('Historia', 'History'), text: t('De caza barato a medio siglo de servicio.', 'From cheap fighter to half a century of service.'), img: f('historicas-5') },
  { r: 'ops', name: t('Operadores', 'Operators'), text: t('Los países que lo vuelan, los que lo dejaron y los que lo esperan.', 'Who flies it, who gave it up and who is waiting for it.'), img: f('formacion-0') },
  { r: 'gallery', name: t('Galería', 'Gallery'), text: t('Fotografías reales, con autor y licencia.', 'Real photographs, with author and license.'), img: f('vuelo-20') },
  { r: 'videos', name: 'Videos', text: t('Despegues, repostajes y un motor a plena potencia.', 'Takeoffs, refueling and an engine at full power.'), img: f('despegue-11') },
];
/** Índice de la portada: una foto a sangre que cambia con el nombre señalado. En el móvil, cada nombre lleva la suya. */
export function Doors({ lang }: { lang: Lang }) {
  const t = tr(lang);
  return <nav className="doors" id="paginas" aria-label={t('Páginas del sitio', 'Site pages')}><ul>{doors(t).map((d) => <li key={d.r}><a href={path(d.r, lang)}><img src={d.img} srcSet={d.img.startsWith('/fotos') ? `${d.img.replace('-1600', '-800')} 800w, ${d.img} 1600w` : undefined} sizes="100vw" alt="" loading="lazy" /><b>{d.name}</b><span>{d.text}</span></a></li>)}</ul></nav>;
}
