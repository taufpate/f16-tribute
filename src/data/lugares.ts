import type { T } from '@/i18n';
export type LugarId = 'desierto' | 'nuevayork' | 'sanfrancisco' | 'paris' | 'roma' | 'bogota' | 'caracas' | 'laguaira' | 'gransabana' | 'miami' | 'rio' | 'dubai' | 'sidney' | 'tokio' | 'grancanon';
/** `pista`: latitud, longitud y rumbo verdadero del eje. `vista`: dónde empieza el vuelo libre (lat, lon, metros, rumbo verdadero, m/s). */
export interface Lugar { id: LugarId; datos: string; pista: [number, number, number]; vista: [number, number, number, number, number]; /** centro del espectáculo de los Thunderbirds y rumbo hacia el que mira el público */ show: [number, number, number]; nubes: number; bruma: number; roca: number; pared: number[]; ventana: number; rotulo: string }
export const LUGARES: Lugar[] = [
  { id: 'nuevayork', datos: 'nuevayork', pista: [40.68898, -74.17081, 25.79], vista: [40.655, -74.062, 430, 27, 170], show: [40.692, -74.02, 30], nubes: -300, bruma: 2.5e-5, roca: 0.2, pared: [0xb9a893, 0x9c7a66, 0xc9c0b2, 0x8f8a84, 0xa8917a], ventana: 0.5, rotulo: '04' },
  { id: 'sanfrancisco', datos: 'sanfrancisco', pista: [37.62133, -122.37574, 297.87], vista: [37.806, -122.575, 400, 78, 170], show: [37.817, -122.455, 250], nubes: 100, bruma: 2.6e-5, roca: 0.35, pared: [0xe4dccd, 0xd9cdb8, 0xc7d0d4, 0xe8e2d8, 0xbfae9a], ventana: 0.42, rotulo: '28' },
  { id: 'paris', datos: 'paris', pista: [48.96892, 2.43926, 247.84], vista: [48.893, 2.225, 430, 122, 165], show: [48.868, 2.281, 136], nubes: -200, bruma: 2.7e-5, roca: 0.15, pared: [0xe0d3b8, 0xd8c9ab, 0xe6dcc8, 0xcfc0a4, 0xdccdb0], ventana: 0.5, rotulo: '25' },
  { id: 'roma', datos: 'roma', pista: [41.80512, 12.25314, 69.73], vista: [41.9, 12.36, 400, 93, 165], show: [41.896, 12.47, 297], nubes: 0, bruma: 2.9e-5, roca: 0.2, pared: [0xd7a878, 0xc98f63, 0xe0bd90, 0xcf9a72, 0xe3cba6], ventana: 0.38, rotulo: '07' },
  { id: 'bogota', datos: 'bogota', pista: [4.70016, -74.15552, 127.22], vista: [4.715, -74.085, 3020, 172, 175], show: [4.628, -74.075, 125], nubes: 1500, bruma: 2.8e-5, roca: 0.5, pared: [0xa66f58, 0xb07a63, 0xc0967f, 0xd6cdbf, 0x98644f], ventana: 0.42, rotulo: '14' },
  { id: 'caracas', datos: 'caracas', pista: [10.60427, -66.99653, 88.16], vista: [10.488, -66.975, 1330, 82, 170], show: [10.485, -66.843, 355], nubes: 700, bruma: 2.9e-5, roca: 0.45, pared: [0xdcd4c4, 0xc9c2b6, 0xe6dfd2, 0xb9a58c, 0xcfc8bd], ventana: 0.45, rotulo: '10' },
  { id: 'laguaira', datos: 'caracas', pista: [10.60427, -66.99653, 88.16], vista: [10.632, -67.03, 380, 97, 170], show: [10.614, -66.935, 175], nubes: 700, bruma: 2.9e-5, roca: 0.45, pared: [0xdcd4c4, 0xc9c2b6, 0xe6dfd2, 0xb9a58c, 0xcfc8bd], ventana: 0.45, rotulo: '10' },
  { id: 'gransabana', datos: 'gransabana', pista: [6.2321, -62.8549, 173.34], vista: [6.055, -62.488, 1150, 205, 170], show: [5.985, -62.505, 240], nubes: 700, bruma: 2.4e-5, roca: 1, pared: [0xc8b89a], ventana: 0.3, rotulo: '18' },
  { id: 'miami', datos: 'miami', pista: [25.7869, -80.2951, 87.42], vista: [25.735, -80.128, 330, 352, 170], show: [25.785, -80.118, 262], nubes: -300, bruma: 2.5e-5, roca: 0, pared: [0xf0ebe0, 0xe6dccb, 0xdfe4e6, 0xf2dfcf, 0xd9e2dc], ventana: 0.5, rotulo: '09' },
  { id: 'rio', datos: 'rio', pista: [-22.797, -43.23645, 74.5], vista: [-23.005, -43.166, 300, 14, 165], show: [-22.952, -43.138, 268], nubes: 200, bruma: 2.8e-5, roca: 0.55, pared: [0xe6ddcb, 0xd6c9b5, 0xeee8dc, 0xc9a58a, 0xd9d2c6], ventana: 0.46, rotulo: '10' },
  { id: 'dubai', datos: 'dubai', pista: [25.25617, 55.36568, 301.47], vista: [25.128, 55.150, 420, 52, 170], show: [25.15, 55.176, 137], nubes: 900, bruma: 3.1e-5, roca: 0, pared: [0xe2d3b6, 0xd9c8a8, 0xece2cf, 0xcfbf9f, 0xe6dac2], ventana: 0.45, rotulo: '30' },
  { id: 'sidney', datos: 'sidney', pista: [-33.9468, 151.17612, 347.84], vista: [-33.845, 151.262, 330, 258, 165], show: [-33.8505, 151.2235, 250], nubes: 0, bruma: 2.4e-5, roca: 0.3, pared: [0xc98f6d, 0xb87a5b, 0xd8cdbd, 0xc4b5a2, 0xe2dacd], ventana: 0.42, rotulo: '34' },
  { id: 'tokio', datos: 'tokio', pista: [35.54829, 139.77737, 329.95], vista: [35.605, 139.795, 480, 318, 170], show: [35.63, 139.77, 325], nubes: -100, bruma: 2.7e-5, roca: 0.2, pared: [0xd4d2cc, 0xc2c0ba, 0xe2e0da, 0xb5ada2, 0xcfc8bc], ventana: 0.52, rotulo: '34' },
  { id: 'grancanon', datos: 'grancanon', pista: [35.95235, -112.147, 40.93], vista: [36.137, -112.335, 1400, 75, 175], show: [36.1, -112.11, 20], nubes: 1800, bruma: 2.1e-5, roca: 0.55, pared: [0xc8b89a], ventana: 0.3, rotulo: '03' },
];
export const lugar = (id: string) => LUGARES.find((l) => l.id === id);
/** Marco local: origen en el centro de la pista, despegue hacia -x, derecha -z. El mismo de tools/lugares/geo.py. */
export function marco(l: Lugar) {
  const f = (l.pista[0] * Math.PI) / 180, h = (l.pista[2] * Math.PI) / 180, s = Math.sin(h), c = Math.cos(h); const my = 111132.92 - 559.82 * Math.cos(2 * f) + 1.175 * Math.cos(4 * f), mx = 111412.84 * Math.cos(f) - 93.5 * Math.cos(3 * f);
  return (la: number, lo: number): [number, number] => { const e = (lo - l.pista[1]) * mx, n = (la - l.pista[0]) * my; return [-(e * s + n * c), -(e * c - n * s)]; };
}
export const nombres = (t: T): Record<LugarId, { name: string; base: string; text: string }> => ({
  desierto: { name: t('Desierto y cañón', 'Desert and canyon'), base: t('Base ficticia', 'Fictional base'), text: t('El terreno inventado de siempre, con el circuito de trece puertas.', 'The original invented terrain, with the thirteen-gate course.') },
  nuevayork: { name: t('Nueva York', 'New York'), base: 'Newark (EWR)', text: t('Desde el puerto hacia el bajo Manhattan, con la Estatua de la Libertad a la izquierda.', 'From the harbor toward Lower Manhattan, with the Statue of Liberty on the left.') },
  sanfrancisco: { name: 'San Francisco', base: 'San Francisco (SFO)', text: t('Del Pacífico al Golden Gate, con Alcatraz y el centro detrás.', 'From the Pacific to the Golden Gate, with Alcatraz and downtown behind it.') },
  paris: { name: t('París', 'Paris'), base: 'Le Bourget (LBG)', text: t('De La Défense a la Torre Eiffel. En Le Bourget se presentó el F-16 en 1975.', 'From La Défense to the Eiffel Tower. The F-16 was shown at Le Bourget in 1975.') },
  roma: { name: t('Roma', 'Rome'), base: 'Fiumicino (FCO)', text: t('San Pedro, el Tíber y el Coliseo en una sola pasada.', 'St. Peter’s, the Tiber and the Colosseum in a single pass.') },
  bogota: { name: 'Bogotá', base: 'El Dorado (BOG)', text: t('A 2.550 metros, con los cerros orientales a la izquierda. El motor empuja menos aquí arriba.', 'At 8,360 feet, with the eastern hills on the left. The engine has less push up here.') },
  caracas: { name: 'Caracas', base: 'Maiquetía (CCS)', text: t('Por el valle hacia el este, con el Ávila a la izquierda.', 'East along the valley, with El Ávila on the left.') },
  laguaira: { name: 'La Guaira', base: 'Maiquetía (CCS)', text: t('Entre el Caribe y la pared norte del Ávila.', 'Between the Caribbean and the north wall of El Ávila.') },
  gransabana: { name: t('Gran Sabana', 'Gran Sabana'), base: 'Canaima (CAJ)', text: t('El cañón del Auyantepuy hasta el Salto Ángel, la cascada más alta del mundo.', 'Up the Auyán-tepui canyon to Angel Falls, the tallest waterfall in the world.') },
  miami: { name: 'Miami', base: 'Miami (MIA)', text: t('Por la costa de South Beach, con el centro y el puerto a la izquierda.', 'Up the South Beach shoreline, with downtown and the port on the left.') },
  rio: { name: 'Río de Janeiro'.replace('í', t('í', 'i')), base: 'Galeão (GIG)', text: t('Frente a Copacabana, hacia el Pan de Azúcar, con el Cristo Redentor a la izquierda.', 'Past Copacabana toward Sugarloaf, with Christ the Redeemer on the left.') },
  dubai: { name: t('Dubái', 'Dubai'), base: 'Dubai (DXB)', text: t('Del Burj Al Arab al Burj Khalifa, el edificio más alto del mundo.', 'From the Burj Al Arab to the Burj Khalifa, the tallest building in the world.') },
  sidney: { name: t('Sídney', 'Sydney'), base: 'Kingsford Smith (SYD)', text: t('Bahía adentro, hacia la Ópera y el puente del puerto.', 'Into the harbour, toward the Opera House and the Harbour Bridge.') },
  tokio: { name: t('Tokio', 'Tokyo'), base: 'Haneda (HND)', text: t('Desde la bahía, por encima del Rainbow Bridge, hacia la Torre de Tokio.', 'In from the bay, over the Rainbow Bridge, toward Tokyo Tower.') },
  grancanon: { name: t('Gran Cañón', 'Grand Canyon'), base: 'Grand Canyon (GCN)', text: t('Dentro del cañón real, siguiendo el Colorado.', 'Inside the real canyon, following the Colorado.') },
});
