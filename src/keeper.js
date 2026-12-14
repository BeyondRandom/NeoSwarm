import {T,batch,lamp} from './geometry.js';
import {random} from './village.mjs';

const bottom=.66,top=4.32,run=.48,tau=2*Math.PI;
const radius=y=>1.09-(y-bottom)*run/(top-bottom);
// Follow a single winding stair. Offset the UV seam away from the openings.
const windows=[0,1,2].map(i=>({a:(i+1)*tau/3,y:2.17+.61*i}));

export function towerShell(){
  const points=[],uv=[],colors=[];
  function vertex(a,y,depth){
    const r=radius(y)-depth;
    points.push(r*Math.sin(a),y,r*Math.cos(a));
    uv.push((a-tau/6)/tau,(y-bottom)/(top-bottom));
    const shade=1-depth*5;
    colors.push(shade,shade,shade);
  }
  function quad(p,q,r,s){
    for(const v of [p,q,r,p,r,s])vertex(...v);
  }
  for(const {a,y} of windows){
    const half=.154/radius(y),sill=y-.222;
    const edge=(angle,height)=>[angle,height,0];
    const inner=([angle,height])=>[angle,height,.155];
    function jamb(p,q){quad(q,p,inner(p),inner(q));}
    const jambTop=y+.082;
    jamb(edge(a-half,sill),edge(a-half,jambTop));
    jamb(edge(a+half,jambTop),edge(a+half,sill));
    // Align the angular cuts through the whole tower to avoid T-shaped seams.
    const angles=[];
    for(let i=0;i<9;i++)angles.push(a-tau/6+(tau/6-half)*i/9);
    for(let i=0;i<=12;i++)angles.push(a-half*Math.cos(Math.PI*i/12));
    for(let i=1;i<=9;i++)angles.push(a+half+(tau/6-half)*i/9);
    for(let i=0;i<angles.length-1;i++){
      const l=angles[i],r=angles[i+1];
      const arch=k=>jambTop+.145*Math.sin(Math.PI*(k-9)/12);
      const opening=i>=9&&i<21;
      const p=edge(l,opening?arch(i):jambTop),q=edge(r,opening?arch(i+1):jambTop);
      quad(edge(l,bottom),edge(r,bottom),edge(r,sill),edge(l,sill));
      quad(p,q,edge(r,top),edge(l,top));
      if(opening){
        jamb(p,q);
        jamb(edge(r,sill),edge(l,sill));
      }else quad(edge(l,sill),edge(r,sill),q,p);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  return geometry;
}

// A single wrap, with fewer bricks per course as the tower narrows.
// Both maps use the same mortar joints. Mipmaps soften them at harbor scale.
export function paintedBrick(){
  const width=1024,height=768,next=random(1872);
  const paint=new Uint8Array(width*height*4),relief=new Uint8Array(width*height);
  for(let row=0;row<24;row++){
    const count=24-Math.floor(row/3);
    const ivory=Math.floor(row/4)%2;
    const base=ivory?[255,239,210]:[215,57,43];
    const stones=Array.from({length:count},()=>.91+.15*next());
    for(let j=0;j<32;j++)for(let x=0;x<width;x++){
      const y=32*row+j,i=y*width+x;
      const u=(x+.5)*count/width+(row%2)*.5;
      const dx=Math.abs(u-Math.round(u))*width/count;
      const dy=Math.min(j+.5,31.5-j);
      const grain=next()-.5;
      const edge=Math.min(dx,dy)-grain*.45;
      const joint=T.MathUtils.smoothstep(edge,.3,3.36);
      const weather=.035*Math.sin(x*Math.PI/64+.4*Math.sin(y*.06))+.065*grain;
      const shade=(stones[Math.floor(u)%count]+weather)*(.83+.17*T.MathUtils.smoothstep(y,0,104));
      for(let k=0;k<3;k++){
        const mortar=ivory?base[k]*.64:[149,61,49][k];
        paint[i*4+k]=Math.min(255,T.MathUtils.lerp(mortar,base[k],joint)*shade);
      }
      paint[i*4+3]=255;
      relief[i]=Math.round(49+joint*157+grain*20);
    }
  }
  function texture(bytes,format){
    const map=new T.DataTexture(bytes,width,height,format);
    map.wrapS=T.RepeatWrapping;
    map.generateMipmaps=true;
    map.minFilter=T.LinearMipMapLinearFilter;
    map.magFilter=T.LinearFilter;
    map.anisotropy=4;
    map.needsUpdate=true;
    return map;
  }
  const map=texture(paint,T.RGBAFormat);
  map.colorSpace=T.SRGBColorSpace;
  return new T.MeshStandardMaterial({map,vertexColors:true,bumpMap:texture(relief,T.RedFormat),bumpScale:.018,roughness:.91});
}

const iron=0x203044,brass=0xe8a949,stone=0xc4b49b,cream=0xffebc6,copper=0x23736e;
let masonry;
export function keeperTower(island){
  const b=batch(island);
  const pitch=Math.atan(run/(top-bottom));
  const wall=new T.Mesh(towerShell(),
    masonry??=paintedBrick());
  wall.name='Salt-washed brickwork';
  island.add(wall);

  // All fittings share the stonework's local tangent and lean in with it.
  function panel(a,y,u,v,out,w,h,d,color,lit=false,roll=0){
    const r=radius(y)+out*Math.cos(pitch)-v*Math.sin(pitch);
    b.box(r*Math.sin(a)+u*Math.cos(a),y+v*Math.cos(pitch)+out*Math.sin(pitch),
      r*Math.cos(a)-u*Math.sin(a),w,h,d,color,lit).set(-pitch,a,roll,'YXZ');
  }
  function band(y,r,h,color){b.tube(0,y,0,2*r,h,color);}
  function radial(a,r,y,w,h,d,color,tilt=0){
    b.box(r*Math.sin(a),y,r*Math.cos(a),w,h,d,color).set(tilt,a,0,'YXZ');
  }
  // Basalt plinth, cut coping stones and a short stair above the tide.
  band(.58,1.19,.66,iron);
  for(let i=0;i<20;i++){
    const a=i*tau/20;
    radial(a,1.18,.716,.364,.275,.195,[0x656477,0x747180,0x53596b][i%3]);
    radial(a,1.17,.901,.36,.091,.229,stone);
  }
  for(let j=0;j<4;j++){
    const h=1.04-.107*j;
    b.box(0,h/2-.08,1.25+.17*j,.82+.065*j,h,.186,0x656477);
    b.box(0,.959-.107*j,1.25+.17*j,.84+.065*j,.034,.252,stone);
  }
  panel(0,1.42,0,0,.029,.682,1.01,.125,iron);
  for(let i=-2;i<=2;i++)panel(0,1.42,i*.101,0,.107,.096,.86,.045,i%2?copper:0x175357);
  for(const s of [-1,1]){
    panel(0,1.42,s*.319,0,.087,.092,.976,.151,cream);
    panel(0,1.42,0,s*.295,.14,.534,.048,.043,brass);
  }
  panel(0,1.42,.16,-.051,.164,.057,.067,.054,brass);
  panel(0,1.42,0,.489,.132,.86,.093,.382,iron);
  panel(0,1.42,0,.444,.325,.88,.048,.049,brass);
  // Set the sash behind the cut edge, including the corners on the tightest curve.
  for(const {a,y} of windows){
    panel(a,y,0,0,-.132,.43,.58,.04,iron);
    panel(a,y,0,0,-.106,.27,.46,.01,0xffce79,true);
    panel(a,y,0,0,-.091,.024,.48,.014,iron);
    panel(a,y,0,.051,-.09,.31,.027,.016,iron);
  }
  // Twin cornices, radial corbels and a walkable lantern gallery.
  band(4.01,.693,.102,stone);
  band(4.097,.739,.083,iron);
  band(4.15,.766,.04,brass);
  for(let i=0;i<16;i++){
    const a=i*tau/16;
    radial(a,.807,4.232,.079,.087,.483,iron,-.57);
    radial(a,1.02,4.625,.043,.401,.047,iron);
    b.orb(1.02*Math.sin(a),4.834,1.02*Math.cos(a),.061,.073,.061,brass);
    for(const [y,c] of [[4.604,iron],[4.809,brass]]){
      radial(a+tau/32,1.001,y,.404,.032,.033,c);
    }
  }
  band(4.392,1.105,.13,iron);
  band(4.469,1.084,.029,brass);
  band(4.506,.793,.066,copper);
  b.tube(0,4.953,0,1.026,.854,0xffda7b,true);
  for(let i=0;i<7;i++)b.tube(0,4.618+i*.113,0,1.046,.024,0xfff1ba,true);
  for(let j=0;j<8;j++){
    const a=j*tau/8;
    radial(a,.695,4.96,.06,.946,.071,iron);
    radial(a,.695,5.332,.108,.114,.11,brass);
  }
  band(5.405,.827,.094,iron);
  band(5.477,.962,.065,brass);
  band(5.519,1.015,.06,iron);
  b.peak(0,5.848,0,2.01,.652,copper);
  for(let i=0;i<8;i++)radial(i*tau/8,.559,5.858,.042,.046,1.136,0x154453,.635);
  band(6.17,.162,.112,iron);
  band(6.236,.153,.04,brass);
  b.orb(0,6.342,0,.211,.21,.211,brass);
  b.peak(0,6.54,0,.083,.31,brass);
  b.finish();
  lamp(island,0,5,0,4);
}
