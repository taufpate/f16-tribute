export type Lang = 'es' | 'en';
export type T = (es: string, en: string) => string;
export const tr = (l: Lang): T => (es, en) => (l === 'en' ? en : es);
/** Cada página existe en los dos idiomas; la primera ruta es la española. */
export const PATHS = {
  home: ['/', '/en/'],
  jet: ['/avion/', '/en/aircraft/'],
  livery: ['/libreas/', '/en/liveries/'],
  cockpit: ['/cabina/', '/en/cockpit/'],
  data: ['/cifras/', '/en/figures/'],
  evo: ['/evolucion/', '/en/evolution/'],
  hist: ['/historia/', '/en/history/'],
  ops: ['/operadores/', '/en/operators/'],
  arms: ['/armamento/', '/en/armament/'],
  tb: ['/thunderbirds/', '/en/thunderbirds/'],
  air: ['/thunderbirds/espectaculo/', '/en/thunderbirds/show/'],
  tbHist: ['/thunderbirds/historia/', '/en/thunderbirds/history/'],
  tbTeam: ['/thunderbirds/equipo/', '/en/thunderbirds/team/'],
  tbJet: ['/thunderbirds/avion/', '/en/thunderbirds/jet/'],
  tbMoves: ['/thunderbirds/acrobacias/', '/en/thunderbirds/maneuvers/'],
  tbPhotos: ['/thunderbirds/fotos/', '/en/thunderbirds/photos/'],
  gallery: ['/galeria/', '/en/gallery/'],
  videos: ['/videos/', '/en/videos/'],
  fly: ['/volar/', '/en/fly/'],
  credits: ['/creditos/', '/en/credits/'],
  desk: ['/escritorio/', '/en/desktop/'],
} as const;
export type Route = keyof typeof PATHS;
export const path = (r: Route, l: Lang) => PATHS[r][l === 'en' ? 1 : 0];
export const alternates = (r: Route, l: Lang) => ({ canonical: path(r, l), languages: { es: path(r, 'es'), en: path(r, 'en'), 'x-default': path(r, 'en') } });
/** Miles con espacio fino en español y con coma en inglés */
export const num = (l: Lang, n: number, d = 0) => { const s = new Intl.NumberFormat(l === 'en' ? 'en-US' : 'es-CO', { minimumFractionDigits: d, maximumFractionDigits: d }).format(n); return l === 'en' ? s : s.replace(/\./g, '\u00a0'); };
/** El código fuente, tal como pide la licencia GPL del modelo. */
export const REPO = 'https://github.com/taufpate/f16-tribute';
