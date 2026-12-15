import {destination,gateX,gateZ,hill} from './seam.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {line,station,arts,end,ground,zone,boundary,offset,nearest} from './path.js';
test('原版入口與舊地圖邊界',()=>{
  for(const [x,z] of [[-2,21],[0,-32],[23.3,-100],[32.2,-88.5],[-45,-158]]){
    const p={x,z};boundary(p,29.5);assert.deepEqual(p,{x,z});assert.equal(ground(x,z),null);
  }
  const p={x:-35,z:-231};boundary(p,29.5);assert.equal(p.z,-230);
});
test('主線高程有限、坡度與前後斷面連續，往返沒有邊界截斷',()=>{
  for(const path of [line,[...line].reverse()]){
    for(let i=0;i<path.length;i++){
      const p=path[i],q=path[i-1];
      assert.equal(ground(p.x,p.z),p.y);
      if(q){
        const dist=Math.hypot(q.x-p.x,q.z-p.z);
        assert(dist>0&&dist<7.01);
        assert(Math.abs(q.y-p.y)/dist<.1);
      }
      for(const u of [-1.8,0,1.8]){
        const pos=offset(p,u);const copy={...pos};
        assert(Math.abs(ground(pos.x,pos.z)-p.y)<.025);
        boundary(copy,29.5);assert.deepEqual(copy,pos);
      }
    }
  }
});
test('藝文前庭開口及十舍接點與里程對位',()=>{
  const porch=offset(arts,7);boundary(porch,29.5);
  assert.equal(zone(porch),'藝文中心前庭');
  assert.equal(ground(porch.x,porch.z),arts.y+.13);
  assert(Math.abs(end.s-1683.256)<.01);
  assert.equal(zone(offset(end,0,-1.9)),'自強十舍路口');
  assert.equal(zone(station(542.5)),'百年樓路段');
  for(const s of [450,800,1170,1430,1610])for(const u of [-2.4,2.4]){
    const p=offset(station(s),u);boundary(p,29.5);assert(nearest(p.x,p.z).dist<=2.131);
  }
});

test('步行跨區只在正確的方向與寬度觸發，反向恢復相對位置及朝向',()=>{
  for(const u of [-1.86,0,1.86]){
    const a=offset(end,u,-1.12),b=offset(end,u,-.89);
    assert.equal(destination(null,b,a),null);
    const up=destination(null,a,b);
    assert.equal(up.room,hill);
    assert(Math.abs(up.x-gateX+u)<1e-6&&up.z>gateZ);
    const far={x:up.x,z:gateZ-.05};
    const down=destination(hill,up,far);
    assert.equal(down.room,null);
    assert.equal(up.turn+down.turn,0);
    const expected=offset(end,u,-1.05);
    assert(Math.hypot(down.x-expected.x,down.z-expected.z)<1e-6);
    assert.equal(destination(hill,far,up),null);
    assert.equal(destination('siwei-hall',up,far),null);
  }
  for(const x of [gateX-2.55,gateX+2.55])assert.equal(destination(hill,{x,z:-17.9},{x,z:-18.08}),null);
});
test('國際大樓前庭、階梯與門廊雙向接地',()=>{
  for(const v of [-1.85,0,1.85]){
    let prev=arts.y;
    for(let i=0;i<340;i++){
      const p=offset(arts,-.08*Math.min(i,340-i),v),h=ground(p.x,p.z);
      assert(Number.isFinite(h)&&Math.abs(h-prev)<.031);
      if(i>29&&i<311)assert.equal(zone(p),'國際大樓前庭');
      const q={...p};boundary(q,29.5);assert.deepEqual(q,p);
      prev=h;
    }
  }
});
