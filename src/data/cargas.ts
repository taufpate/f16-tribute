import raw from './cargas.json';
/**
 * Lo que cuelga del F-16 y dónde. Posiciones leídas de los XML del modelo original (tools/build-weapons.mjs).
 * Ejes y metros del modelo del avión: nariz -x, arriba +y, ala izquierda +z. `p` es el centro del cuerpo y `q` su giro (x, y, z, w).
 * Estaciones: 1 a 9 de la punta izquierda a la derecha; 5 es el eje; 5L y 5R son los costados de la toma de aire.
 */
export type StoreId = keyof typeof raw.stores;
export type LoadId = 'limpio' | keyof typeof raw.loads;
/** misil: enciende su motor y se adelanta; bomba: cae y planea; tanque: cae dando vueltas; fijo: no se suelta nunca. */
export type StoreKind = 'misil' | 'bomba' | 'tanque' | 'fijo';
export interface Hung { s: string; store: StoreId; p: [number, number, number]; q: [number, number, number, number] }
export interface Load { id: LoadId; es: string; en: string; items: Hung[] }

export const STORES = raw.stores as Record<StoreId, { size: number[]; top: number; tris: number }>;
export function kindOf(id: StoreId): StoreKind { return /^(AIM|AGM)/.test(id) && id !== 'AGM-154' ? 'misil' : /^(GBU|MK|CBU|AGM-154)/.test(id) ? 'bomba' : /^TANK/.test(id) ? 'tanque' : 'fijo'; }
/** Nombre corto para el botón y el HUD. */
export const STORE_LABEL: Partial<Record<StoreId, { es: string; en: string }>> = {
  'AIM-9M': { es: 'AIM-9M Sidewinder', en: 'AIM-9M Sidewinder' }, 'AIM-9X': { es: 'AIM-9X Sidewinder', en: 'AIM-9X Sidewinder' }, 'AIM-120': { es: 'AIM-120 AMRAAM', en: 'AIM-120 AMRAAM' }, 'AGM-65': { es: 'AGM-65 Maverick', en: 'AGM-65 Maverick' }, 'AGM-88': { es: 'AGM-88 HARM', en: 'AGM-88 HARM' },
  'GBU-12': { es: 'GBU-12 Paveway II', en: 'GBU-12 Paveway II' }, 'MK-82': { es: 'Bomba Mk 82', en: 'Mk 82 bomb' }, 'TANK-370': { es: 'Tanque de ala', en: 'Wing tank' }, 'TANK-300': { es: 'Tanque central', en: 'Centreline tank' },
};
const items = (k: keyof typeof raw.loads) => raw.loads[k] as unknown as Hung[];
export const LOADS: Load[] = [
  { id: 'limpio', es: 'Limpio', en: 'Clean', items: [] },
  { id: 'aire', es: 'Aire-aire', en: 'Air to air', items: items('aire') },
  { id: 'tierra', es: 'Bombas guiadas', en: 'Guided bombs', items: items('tierra') },
  { id: 'apoyo', es: 'Apoyo cercano', en: 'Close support', items: items('apoyo') },
  { id: 'sead', es: 'Contra radares', en: 'Radar hunting', items: items('sead') },
  { id: 'traslado', es: 'Traslado', en: 'Ferry flight', items: items('traslado') },
];
