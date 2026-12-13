import test from 'node:test';
import assert from 'node:assert/strict';
import {marineWeather,sailingPermit} from '../src/marineWeather.mjs';

test('dry skies and storm banks stay independent of precipitation',()=>{
  for(const setting of ['fog','overcast','clear'])assert.equal(marineWeather(108,setting).rain,0);
  assert.ok(marineWeather(108,'fog').fog>.9);
  assert.equal(marineWeather(108,'overcast').cloud,1);
  const storm=marineWeather(108,'squall');
  assert.ok(storm.rain>.9 && storm.fog>.8);
});

test('Honshu gets misty mornings, nights, dry cloudy days and wet fog',()=>{
  let am=0,noon=0,pm=0,dry=0,wet=0;
  for(let i=0;i<120;i++){
    const at=h=>marineWeather(108+i*226,'auto',new Date(Date.UTC(2026,0,i,h-9)));
    am+=at(6).fog;noon+=at(14).fog;pm+=at(23).fog;
    if([2,6,12,18,22].every(h=>at(h).rain===0&&at(h).cloud>.55))dry++;
    if(at(6).rain>.65&&at(6).fog>.4)wet++;
    const before=at(24),after=marineWeather(108+i*226,'auto',new Date(Date.UTC(2026,0,i,15)+1));
    for(const k in before)assert.ok(before[k]>=0&&after[k]<=1&&Math.abs(before[k]-after[k])<.001);
  }
  assert.ok(am>noon*2&&pm>noon*1.3&&dry>0&&wet>0);
});

test('only severe conditions restrict departures, decisions stick for the voyage',()=>{
  const skiff=sailingPermit(1,false),ship=sailingPermit(3,true);
  let small=0,big=0;
  for(let i=0;i<500;i++){
    assert.ok(skiff(i*2,.51,.12)&&ship(i*2,0,.94));
    assert.ok(skiff(i*2,1,1));
    const goes=skiff(i*2+1,.94,.85);
    assert.equal(skiff(i*2+1,0,0),goes);
    small+=goes;big+=ship(i*2+1,.94,.85);
  }
  assert.ok(small>0&&small<45&&big>120&&big<220);
});
