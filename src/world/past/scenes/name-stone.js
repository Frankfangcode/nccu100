/** 今天的校名碑：校園裡的那一座，前面多一個拍照的同學 */
import { person } from '../people.js';
export default { title: '校名碑', base: 'campus', alone: true, bounds: 26, center: [-14, 18], build(k) { person(k, -9.6, 23.6, { turn: -2.3, top: '#e2a24a', pants: '#4a5570', style: 'side', pose: 'photo' }); }, views: { card: [-5.2, 1.5, 37.4, -16.6, 8.3, 14.2, 42] } };
