// Shared proportions for the town and the larger indoor figures. Local +Z faces forward.
export function portrait(b,y,k,skin,hair,style,updo=false,flower=0xffad56){
  const ink=0x261b29;
  const oval=(x,h,z,w,d,l,c)=>b.round(x*k,y+h*k,z*k,w*k,d*k,l*k,c);
  const line=(x,h,z,w,d,l,c)=>b.box(x*k,y+h*k,z*k,w*k,d*k,l*k,c);
  oval(0,0,0,.492,.477,.46,skin);
  oval(0,-.069,.024,.433,.337,.416,skin);
  oval(0,.048,-.072,.523,.479,.414,hair);
  oval(0,.162,-.004,.536,.272,.48,hair);
  for(const s of [-1,1]){
    oval(.237*s,-.036,.014,.086,.115,.078,skin);
    oval(.222*s,.068,.067,.078,.187,.164,hair).z=-s*.12;
    oval(s*.092,-.013,.212,.054,.081,.029,ink);
    oval(s*.092-.007,.003,.226,.018,.022,.011,0xfffcf1);
    line(s*.094,.045,.213,.069,.012,.015,hair).z=s*.095;
    oval(s*.139,-.061,.178,.058,.024,.021,0xd97e68).y=s*.55;
    line(s*.019,-.105,.221,.043,.011,.01,0x843d39).z=s*.21;
  }
  oval(0,-.048,.229,.038,.037,.033,skin);
  const part=style%2?1:-1;
  for(let i=-2;i<=2;i++){
    const h=.127+.012*Math.abs(i)+(updo?.027:0);
    oval(i*.079,h,.192-.015*i*i,.121,.138+(i===part?.042:0),.092,hair).z=part*.53;
  }
  if(updo){
    if(style%2){
      oval(0,.242,-.132,.29,.215,.235,hair);
      oval(0,.292,-.143,.224,.145,.189,hair);
      oval(0,.247,-.143,.305,.047,.236,flower);
    }else{
      oval(-.045,.042,-.272,.286,.26,.222,hair);
      oval(-.053,.093,-.272,.301,.052,.228,flower);
      oval(.085,.205,.117,.347,.162,.233,hair).z=-.32;
    }
    line(.186*part,.211,-.038,.331,.014,.02,0xffc765).z=part*.45;
    for(let i=0;i<5;i++){
      const a=i*1.257;
      oval(part*.218+.045*Math.sin(a),.179+.045*Math.cos(a),.123,.07,.065,.063,flower);
    }
    oval(part*.218,.179,.153,.052,.049,.051,0xffd464);
    for(let j=0;j<3;j++)oval(part*.26,.115-j*.039,.104,.028,.037,.033,j===1?flower:0xffdb91);
  }
}

const silks=[
  [0xac2241,0xf8ac44,0xffdfd6],[0x186875,0xe85a61,0xffe99d],
  [0x693e99,0x7ed2ba,0xffbae2],[0x244789,0xff994f,0xf6fbff],
  [0xe07587,0x294766,0xffecab],[0x328261,0xefc262,0xffcbc1]
];
export function dyes(index){return silks[index%silks.length];}

export function blossom(b,x,y,z,c){
  for(let i=0;i<5;i++){
    const a=i*1.257;
    b.box(x+.022*Math.sin(a),y+.022*Math.cos(a),z,.02,.034,.012,c).z=-a;
  }
  b.box(x,y,z+.004,.018,.019,.012,0xffce62);
}

export function kimono(b,cloth,obi,print){
  b.box(0,.311,0,.377,.442,.273,cloth);
  b.box(0,.52,0,.395,.187,.291,cloth);
  b.box(.094,.193,.142,.176,.202,.02,cloth);
  b.box(.009,.204,.157,.014,.206,.014,print).z=-.065;
  b.box(0,.108,0,.388,.026,.296,print);
  for(const s of [-1,1]){
    b.box(s*.061,.532,.159+s*.011,.041,.207,.019,0xffefd6).z=-s*.67;
    b.box(s*.089,.523,.164+s*.013,.032,.201,.021,obi).z=-s*.67;
    b.box(.086*s,.369,-.208,.17,.137,.103,obi).z=s*.21;
    b.box(.073*s,.302,-.193,.116,.122,.07,obi).z=s*.38;
  }
  b.box(0,.378,0,.426,.138,.335,obi);
  b.box(0,.373,0,.43,.026,.346,print);
  b.box(0,.362,-.244,.08,.104,.072,print);
  b.orb(0,.371,.177,.06,.058,.036,0xffcd6a);
  blossom(b,-.113,.168,.14,print);
  blossom(b,.106,.248,.157,print);
  blossom(b,-.1,.21,-.14,print);
  for(const s of [-1,1]){
    b.box(s*.19,.167,-.024,.013,.068,.068,print).x=.785;
    b.box(s*.19,.231,.046,.013,.041,.041,obi).x=.785;
  }
}


// Dimensions are relative to portrait(), so the same wire frames fit both
// village-scale faces and the larger workers. Leave the eyes unobstructed.
export function spectacles(b,y,k,style){
  const frame=[0x432c32,0x263443,0x714331][style%3],metal=0xe4ad61;
  const width=.148*k,height=(style%2?.127:.144)*k;
  for(const s of [-1,1]){
    b.rim(s*.093*k,y-.013*k,.241*k,width,height,frame);
    b.box(s*.178*k,y-.008*k,.238*k,.027*k,.019*k,.019*k,metal);
    b.box(s*.219*k,y-.01*k,.137*k,.014*k,.018*k,.226*k,frame).y=-s*.375;
    b.round(s*.259*k,y-.018*k,.035*k,.021*k,.033*k,.035*k,frame);
    b.round((s*.093-.048)*k,y+.027*k,.249*k,.022*k,.013*k,.009*k,0xffedcc);
  }
  b.box(0,y-.004*k,.244*k,.045*k,.013*k,.014*k,frame);
}

export function strawHat(b,y,k,band){
  b.tube(0,y,0,.79*k,.032*k,0x985737);
  b.tube(0,y+.018*k,0,.766*k,.022*k,0xf3bd6c);
  b.peak(0,y+.153*k,0,.745*k,.27*k,0xe9a34d);
  b.tube(0,y+.069*k,0,.707*k,.027*k,band);
  b.tube(0,y+.276*k,0,.094*k,.035*k,band);
}
