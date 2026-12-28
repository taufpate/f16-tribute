import type { Lang } from '@/i18n';
import size from './diagrams.json';
export const PDF = { url: 'https://www.faa.gov/sites/faa.gov/files/about/initiatives/airshow/Thunderbirds_Maneuvers_Package.pdf', title: '2021 FAA Maneuver Package', author: 'USAF Air Demonstration Squadron (Thunderbirds)' };
type Row = [id: string, name: string, es: string, en: string, group: 'rombo' | 'solos' | 'delta', alt?: 1];
/** Orden del «High Show» de seis aviones; después, las figuras de los espectáculos bajo y plano. */
const R: Row[] = [
  ['loop-takeoff', 'Diamond Loop on Takeoff', 'Cuatro aviones despegan casi juntos. El número 4 se desliza hasta cerrar el rombo y, sin nivelar, los cuatro suben a su primer rizo.', 'Four jets lift off almost together. Number 4 slides in to close the diamond and, without leveling off, all four pull into their first loop.', 'rombo'],
  ['roll-takeoff', 'Solo Roll on Takeoff', 'El solista líder gira 360 grados sobre la pista, recién despegado, y tira hacia arriba.', 'The lead solo rolls 360 degrees over the runway, barely airborne, then pulls up.', 'solos'],
  ['max-climb', 'Max Climb with Split-S on Takeoff', 'Subida vertical con poscombustión. Arriba se deja caer de espaldas y vuelve sobre la pista en medio rizo.', 'A vertical climb in afterburner. At the top it falls through on its back and returns to the runway in a half loop.', 'solos'],
  ['opener', 'Diamond Cloverloop Opener', 'El rombo llega desde detrás del público, sube, gira un cuarto de vuelta en la vertical y termina el rizo de lado: entra de frente y sale hacia la izquierda.', 'The diamond arrives from behind the crowd, climbs, quarter-rolls in the vertical and finishes the loop sideways: in straight ahead, out to the left.', 'rombo'],
  ['crossover', 'Crossover Break', 'Los dos solistas entran juntos por detrás del público y rompen hacia lados opuestos, cruzando sus trayectorias.', 'Both solos come in together from behind the crowd and break to opposite sides, crossing paths.', 'solos'],
  ['diamond-review', 'Diamond Pass in Review', 'El rombo vira alrededor del público con las alas inclinadas y enseña la parte superior de los cuatro aviones.', 'The diamond banks around the crowd and shows the upper side of all four jets.', 'rombo'],
  ['knife', 'Knife-Edge', 'Un pase con las alas en vertical, a 90 grados del suelo.', 'A pass with the wings vertical, 90 degrees to the ground.', 'solos'],
  ['diamond-roll', 'Diamond Roll', 'Los cuatro aviones giran como si fueran uno: la formación entera da una vuelta alrededor de un eje.', 'Four jets roll as if they were one: the whole formation goes once around an axis.', 'rombo'],
  ['calypso', 'Calypso Pass', 'Los solistas vuelan ala con ala. El 5 va invertido y parece el reflejo del 6.', 'The solos fly wing to wing. Number 5 is inverted and looks like the reflection of number 6.', 'solos'],
  ['echelon', 'Echelon Pass in Review', 'Los cuatro aviones se escalonan en diagonal y viran delante del público.', 'Four jets step back in a diagonal line and turn in front of the crowd.', 'rombo'],
  ['sneak', 'Sneak Pass', 'Mientras todos miran al rombo, un solista entra bajo, rápido y con poscombustión. Casi se le ve antes de oírlo.', 'While everyone watches the diamond, a solo comes in low, fast and in afterburner. You nearly see it before you hear it.', 'solos'],
  ['slow-roll', 'Slow Roll', 'Una vuelta completa sin prisa, manteniendo la altura en todas las posiciones.', 'One unhurried full roll, holding altitude in every position.', 'solos'],
  ['aileron', 'Aileron Rolls', 'Tres vueltas seguidas sobre el eje del avión.', 'Three rolls in a row about the axis of the jet.', 'solos'],
  ['bonton', 'Bon Ton Roulle', 'En el centro del espectáculo, cada avión del rombo da su propia vuelta al mismo tiempo que los demás.', 'At show center, each jet in the diamond does its own roll at the same time as the others.', 'rombo'],
  ['opposing-knife', 'Opposing Knife-Edge', 'Los solistas se cruzan de frente, los dos con las alas en vertical.', 'The solos meet head-on, both with their wings vertical.', 'solos'],
  ['trail-diamond', 'Trail to Diamond Bottom-Up Pass', 'Entran en fila india y se cierran en rombo durante el viraje, mostrando el pájaro azul pintado en el vientre.', 'They enter in single file and close into a diamond during the turn, showing the blue bird painted on the belly.', 'rombo'],
  ['opposing-inverted', 'Opposing Inverted Pass', 'El cruce de frente, ahora con los dos aviones invertidos.', 'The head-on crossing, now with both jets inverted.', 'solos'],
  ['trail-clover', 'Trail-to-Diamond Cloverloop', 'La fila sube hacia el público, se convierte en rombo dentro del rizo y sale de lado.', 'The line climbs toward the crowd, becomes a diamond inside the loop and leaves sideways.', 'rombo'],
  ['low-burst', 'Low Bomb Burst', 'Cinco aviones vienen de frente y se abren en abanico.', 'Five jets come straight at you and fan out.', 'rombo'],
  ['low-cross', 'Low Bomb Burst Cross', 'Tras abrirse, cuatro aviones dan la vuelta y regresan por cuatro rumbos para cruzarse en el centro.', 'After the burst, four jets turn back and return on four headings to cross at show center.', 'rombo'],
  ['high-alpha', 'High Alpha / Muscle Climb', 'Vuelo lento con la nariz muy alta. Luego, poscombustión y arriba.', 'Slow flight with the nose held very high. Then afterburner, and up.', 'solos'],
  ['five-loop', 'Five Card Loop', 'Un solista se mete en el centro del rombo, como el cinco de una baraja, y los cinco hacen un rizo.', 'A solo moves into the middle of the diamond, like the five on a playing card, and all five loop.', 'rombo'],
  ['vertical-rolls', 'Vertical Rolls', 'El avión se pone en vertical y gira sobre sí mismo mientras sube.', 'The jet points straight up and keeps rolling as it climbs.', 'solos'],
  ['line-break', 'Line Break Loop', 'Cinco aviones en línea inician un rizo. Uno rompe hacia fuera, hace el suyo y vuelve a cruzarse con los demás.', 'Five jets abreast begin a loop. One breaks outward, flies its own and comes back to cross the others.', 'rombo'],
  ['max-turn', 'Max Turn with Half Cuban Eight', 'Un círculo completo, lo más cerrado posible, seguido de medio ocho cubano para invertir el rumbo.', 'A full circle, as tight as possible, followed by a half Cuban eight to reverse course.', 'solos'],
  ['diamond-360', 'Diamond 360 and Solo Rejoin', 'El rombo da un círculo entero y los dos solistas lo alcanzan durante el viraje. Al terminar son seis: la delta.', 'The diamond flies a full circle and both solos catch it in the turn. By the end there are six: the delta.', 'delta'],
  ['delta-review', 'Delta Bottom-Up Pass', 'Los seis aviones viran juntos y muestran el vientre.', 'Six jets turn together and show their undersides.', 'delta'],
  ['delta-roll', 'Delta Roll', 'Los seis dan una vuelta como un solo bloque.', 'All six roll as a single block.', 'delta'],
  ['delta-loop', 'Delta Loop', 'El rizo más ancho del espectáculo, con seis aviones.', 'The widest loop in the show, flown by six jets.', 'delta'],
  ['delta-burst', 'Delta Burst', 'La delta llega de frente y se abre en seis direcciones.', 'The delta arrives head-on and opens in six directions.', 'delta'],
  ['split-s', 'Opposing Split-S', 'Los solistas se cruzan arriba, invertidos; cada uno cae en medio rizo y vuelven a cruzarse abajo.', 'The solos cross up high, inverted; each drops through a half loop and they cross again down low.', 'solos'],
  ['high-burst', 'High Bomb Burst', 'La firma del equipo. El rombo sube en vertical y se abre en cuatro rumbos; el solista atraviesa el hueco girando.', 'The team’s signature. The diamond climbs vertically and opens on four headings; the solo shoots through the gap, rolling.', 'rombo'],
  ['high-cross', 'High Bomb Burst Cross', 'Los cuatro aviones bajan en medio rizo desde los cuatro puntos cardinales y se cruzan a la vez en el centro.', 'Four jets come down through half loops from four directions and cross at show center at the same time.', 'rombo'],
  ['pitch', 'Thunderbird Pitch', 'La formación llega a la pista y los aviones se separan uno a uno, tirando hacia arriba para aterrizar.', 'The formation reaches the runway and the jets peel off one by one, pulling up to come around and land.', 'rombo'],
  ['reflection', 'Reflection Pass and Pitch', 'Un solista vuela derecho y el otro invertido justo encima, como en un espejo. Al final se separan para aterrizar.', 'One solo flies upright with the other inverted right above it, like a mirror. Then they split to land.', 'solos'],
  ['eight-point', 'Eight Point Roll', 'Una vuelta con ocho paradas, cada 45 grados.', 'A roll with eight stops, one every 45 degrees.', 'solos', 1],
  ['four-point', 'Opposing Four Point Roll', 'La vuelta con cuatro paradas, cada 90 grados, aquí con los dos solistas cruzándose.', 'The roll with four stops, one every 90 degrees, here with both solos crossing.', 'solos', 1],
  ['high-low', 'High / Low Pass', 'El rombo pasa alto y despacio; el solista, bajo y muy rápido. El documento fija un máximo de Mach 0,94.', 'The diamond passes high and slow; the solo, low and very fast. The document sets a limit of Mach 0.94.', 'rombo', 1],
  ['inverted-inverted', 'Inverted-to-Inverted Pass', 'Pasa invertido, da una vuelta completa en el centro y sigue invertido.', 'It passes inverted, rolls all the way around at show center and carries on inverted.', 'solos', 1],
  ['inverted', 'Inverted Pass', 'Un pase entero cabeza abajo.', 'A whole pass upside down.', 'solos', 1],
  ['diamond-flat', 'Diamond Flat Pass', 'El rombo recto y nivelado, para mirar con calma la separación entre aviones.', 'The diamond straight and level, a chance to study the spacing between jets.', 'rombo', 1],
  ['five-flat', 'Five Card Flat Pass', 'La formación de cinco, recta y nivelada.', 'The five-ship formation, straight and level.', 'rombo', 1],
  ['line-flat', 'Line Abreast Flat Pass', 'Todos alineados, ala con ala.', 'All in a row, wing to wing.', 'rombo', 1],
  ['delta-blueout', 'Delta Flat Pass with Blueout', 'La delta pasa nivelada y el rombo se separa hacia arriba, mientras los solistas siguen de largo.', 'The delta passes level and the diamond pulls up and away while the solos carry straight on.', 'delta', 1],
  ['high-rejoin', 'High Bomb Burst Rejoin', 'Después de abrirse, los cuatro aviones vuelven a encontrarse en un viraje amplio.', 'After the burst, the four jets find each other again in a wide turn.', 'rombo', 1],
];
export interface Maneuver { id: string; name: string; text: string; group: 'rombo' | 'solos' | 'delta'; alt: boolean; img: { src: string; w: number; h: number } | null }
const D = size as unknown as Record<string, [number, number]>; const img = (id: string) => (D[id] ? { src: `/diagramas/${id}.webp`, w: D[id][0], h: D[id][1] } : null);
export const maneuvers = (l: Lang): Maneuver[] => R.map(([id, name, es, en, group, alt]) => ({ id, name, text: l === 'en' ? en : es, group, alt: !!alt, img: img(id) }));
export const extraDiagram = { ...img('max-climb-five')!, name: 'Max Climb, five-ship options' };
