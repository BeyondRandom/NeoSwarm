import test from 'node:test';
import assert from 'node:assert/strict';
import {sunbreak,bowCenter} from '../src/rainbow.js';
import {intensity} from '../src/sky.js';
const sun={alt:16,visible:1,x:.52};

test('a passing shower creates one finite viewing window, even when the sky is offscreen',()=>{
  const bow=sunbreak();
  assert.equal(bow(0,0,1,sun),0);
  assert.equal(bow(1,.61,1,sun),0);
  assert.equal(bow(7,.61,1,sun),0);
  assert.equal(bow(9,.1,1,sun),0);
  assert.ok(bow(14,.03,1,sun)>.9);
  assert.equal(bow(15,0,0,sun),0);
  assert.equal(bow(16,0,1,{...sun,alt:48}),0);
  assert.equal(bow(17,0,1,{...sun,visible:0}),0);
  assert.ok(bow(34,0,1,sun)<.8);
  assert.equal(bow(55,0,1,sun),0);
  assert.equal(bow(500,0,1,sun),0);
});

test('automatic weather clears into bows with longer lives after stronger storms',()=>{
  const bow=sunbreak(),seconds=[0,0];
  for(let i=0;i<452;i++){
    if(bow(i,intensity(i,'auto'),1,sun)>0)seconds[Math.floor(i/226)]++;
  }
  assert.ok(seconds[0]>seconds[1]&&seconds[1]>15&&seconds[0]<48);
});

test('the arc is centered opposite the projected sun and wraps with camera rotation',()=>{
  const opposite=Math.PI-Math.atan((sun.x-.5)*1.18);
  assert.ok(Math.abs(bowCenter(opposite,sun)-.5)<1e-6);
  assert.ok(Math.abs(bowCenter(opposite+2*Math.PI,sun)-.5)<1e-6);
  assert.ok(Math.abs(bowCenter(opposite-Math.PI,sun)-.5)>2);
});
