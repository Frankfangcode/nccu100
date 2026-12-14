import {line,arts,end} from './path.js';
export function mini(g,w,p){
  const x=a=>w*(.5+(p.x-a.x)/68),z=a=>w*(.5+(p.z-a.z)/68);
  g.fillStyle='#c9d8a3';g.fillRect(0,0,w,w);
  g.beginPath();
  for(const a of line)g.lineTo(x(a),z(a));
  g.lineCap='round';g.lineJoin='round';
  for(const [color,width] of [['#846b52',7],['#fff2cb',5]]){
    g.strokeStyle=color;g.lineWidth=w*width/68;g.stroke();
  }
  for(const a of [arts,end]){
    g.fillStyle='#cb6233';g.beginPath();g.arc(x(a),z(a),9,0,Math.PI*2);g.fill();
  }
}
