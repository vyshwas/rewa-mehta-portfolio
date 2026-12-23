import { ROOM } from './build';

/** What the camera frames at each stop of the walk. w and h are metres that must fit in the free part of the screen. */
export type Shot = { id: string; at: [number, number, number]; w: number; h: number; az: number; el: number; room: number; dawn: number; layout: 'wide' | 'side' };

export const shots: Shot[] = [
  { id: 'hero', at: [-0.4, 4.6, -1], w: 37, h: 17.5, az: 0, el: 0.1, room: -1, dawn: 0, layout: 'wide' },
  { id: 'neonatal', at: [-11.75, 7.85, -2.2], w: 9.0, h: 3.5, az: 0.16, el: 0.1, room: ROOM.neonatal, dawn: 0, layout: 'side' },
  { id: 'manjha', at: [2.95, 4.65, -2.4], w: 5.9, h: 3.4, az: -0.18, el: 0.09, room: ROOM.manjha, dawn: 0.02, layout: 'side' },
  { id: 'dating', at: [2.95, 11.05, -2.4], w: 5.9, h: 3.4, az: 0.2, el: 0.13, room: ROOM.dating, dawn: 0.04, layout: 'side' },
  { id: 'leaflet', at: [-2.85, 7.85, -2.4], w: 5.9, h: 3.4, az: -0.18, el: 0.1, room: ROOM.leaflet, dawn: 0.07, layout: 'side' },
  { id: 'upsc', at: [11.75, -1.75, -2.2], w: 9.9, h: 3.9, az: 0.14, el: 0.13, room: ROOM.upsc, dawn: 0.12, layout: 'side' },
  { id: 'greenwashed', at: [1.75, 1.35, 2.6], w: 6.4, h: 3.6, az: 0.42, el: 0.17, room: ROOM.greenwashed, dawn: 0.34, layout: 'side' },
  { id: 'rest', at: [-0.6, 11.8, -1], w: 15, h: 9, az: -0.3, el: 0.12, room: -1, dawn: 0.62, layout: 'side' },
  { id: 'made', at: [-1, 5.2, -1], w: 31, h: 19, az: -0.36, el: 0.2, room: -1, dawn: 0.84, layout: 'side' },
  { id: 'contact', at: [-0.4, 4.6, -1], w: 37, h: 17.5, az: 0.12, el: 0.13, room: -1, dawn: 1, layout: 'wide' },
];
