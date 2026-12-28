import { geoNaturalEarth1, geoPath } from 'd3-geo'; import { feature } from 'topojson-client'; import topo from 'world-atlas/countries-110m.json'; import type { Lang } from '@/i18n'; import { facts, liveries } from './index';
import type { Country } from '@/components/World';
// ISO numérico → alfa-3 de los operadores
const N: Record<string, string> = { '840': 'USA', '056': 'BEL', '208': 'DNK', '528': 'NLD', '578': 'NOR', '376': 'ISR', '818': 'EGY', '586': 'PAK', '862': 'VEN', '410': 'KOR', '792': 'TUR', '702': 'SGP', '764': 'THA', '300': 'GRC', '360': 'IDN', '048': 'BHR', '620': 'PRT', '158': 'TWN', '400': 'JOR', '380': 'ITA', '784': 'ARE', '512': 'OMN', '616': 'POL', '152': 'CHL', '504': 'MAR', '368': 'IRQ', '642': 'ROU', '703': 'SVK', '804': 'UKR', '100': 'BGR', '032': 'ARG', '604': 'PER' };
// Demasiado pequeños para este mapa, o con el centroide desplazado por territorios lejanos
const AT: Record<string, [number, number]> = { SGP: [103.8, 1.35], BHR: [50.55, 26.07], USA: [-98, 39], NOR: [9.5, 61], IDN: [113, -1.5], CHL: [-71, -33] };
export function world(lang: Lang) {
  const liv = liveries(lang);
  // eslint-disable-next-line
  const fc = feature(topo as any, (topo as any).objects.countries) as any; const pr = geoNaturalEarth1().fitExtent([[0, 0], [1000, 500]], { type: 'Sphere' }); const path = geoPath(pr).digits(1); const by = new Map<string, any>(); const land: string[] = [];
  for (const f of fc.features) { const a = N[String(f.id).padStart(3, '0')]; if (a) by.set(a, f); else if (f.properties.name !== 'Antarctica') land.push(path(f) ?? ''); }
  const list: Country[] = facts(lang).operators.map((o) => { const f = by.get(o.iso3); const c = AT[o.iso3] ? pr(AT[o.iso3])! : path.centroid(f); return { iso3: o.iso3, country: o.country, status: o.status, since: o.since, variants: o.variants, note: o.note, livery: liv.find((l) => l.iso3 === o.iso3)?.id, d: f ? path(f) ?? '' : '', c: [+c[0].toFixed(1), +c[1].toFixed(1)] }; });
  return { list, land: land.join('') };
}
