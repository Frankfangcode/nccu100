/** 今天的四維堂正面。first-day：1982 年 12 月 20 日第一屆政大節，門口幾個背影（人是示意，建築是今天的樣子） */
import { bundle } from '../bits.js';
import { person } from '../people.js';
export default {
  title: '四維堂', base: 'campus', alone: true, staged: ['first-day'], bounds: 15, center: [0, -72],
  build(k) {
    const day = bundle(k, '第一屆政大節', () => { const T = Math.PI; [[-6.6, -66.4, { top: '#5b6a86', pants: '#3c4358', sleeve: 'long', style: 'side' }], [-5.5, -67.1, { top: '#d98a94', skirt: '#4a5068', sleeve: 'long', style: 'long' }], [-3.9, -65.6, { top: '#eeece4', pants: '#4a5570', sleeve: 'long', style: 'short', bag: '#7c8a55' }], [-2.6, -66.4, { top: '#8a9a7c', pants: '#5b5f6b', sleeve: 'long', hair: '#b9bbbd', style: 'side' }], [-1.2, -67, { top: '#7a5a7c', skirt: '#33466e', sleeve: 'long', style: 'bob' }], [0.1, -65.7, { top: '#c98a4a', pants: '#4b4f5e', sleeve: 'long', style: 'short' }], [-3.3, -71, { top: '#6f8f5a', pants: '#3c4358', style: 'side', far: true }], [-1.9, -71.4, { top: '#7fa3c4', skirt: '#4a5068', style: 'braid', far: true }]].forEach(([x, z, o], i) => person(k, x, z, { turn: T + Math.sin(i * 2.1) * 0.25, ...o })); });
    const look = n => { day.visible = n === 'first-day'; }; look('card'); return { look };
  },
  views: { card: [1.4, 2.4, -50.5, -0.2, 5.5, -76, 44], 'first-day': [-3.4, 1.8, -59.4, -2.3, 3, -76, 44] },
};
