// Vima sedan. Body sections in metres (rear to front), projected at the driving camera angle.
const {PNG}=require('pngjs');
const fs=require('node:fs');
const width=52,height=64,ss=12;
const pixels=new Uint32Array(width*height*ss*ss);
const project=([x,y,z])=>{
  const k=18.6/(1+.055*y);
  return [26+k*x,35-k*(y*.62+z*.785)];
};
function face(vertices,color) {
  const points=vertices.map(project);
  for(let row=0;row<height*ss;row++){
    const y=(row+.5)/ss;
    const hits=[];
    points.forEach(([a,b],i)=>{
      const [c,d]=points[(i+1)%points.length];
      if((b>y)!==(d>y))hits.push(a+(c-a)*(y-b)/(d-b));
    });
    hits.sort((a,b)=>a-b);
    for(let j=0;j<hits.length;j+=2)for(let x=Math.max(0,Math.round(hits[j]*ss));x<Math.min(width*ss,Math.round(hits[j+1]*ss));x++)
      pixels[row*width*ss+x]=color;
  }
}
// Smooth lateral sections, in metres from the nose to the rear bumper.
const body=[[2.19,.69,.7],[2,.83,.79],[1.4,.91,.93],[1.18,.9,.95],[.55,.77,1.41],[.38,.756,1.455],
  [0,.753,1.48],[-.6,.761,1.46],[-.82,.78,1.414],[-1.5,.9,1.024],[-1.65,.916,.993],
  [-1.92,.921,.98],[-2.03,.915,.992],[-2.065,.91,.967]];
const ink=0x101c2b;
const mix=(a,b,t)=>a+(b-a)*t;
const clamp=x=>Math.max(0,Math.min(1,x));
const gradient=(a,b,t)=>[16,8,0].reduce((v,k)=>v+(Math.round(mix((a>>k)&255,(b>>k)&255,clamp(t)))<<k),0);
const shine=(x,w)=>Math.exp(-Math.pow(x/w,2));
const coat=x=>0x1000000+Math.round(Math.max(.1,Math.min(1.97,x))*100);
function surface(fn,material,n=60,m=12){
  let row;
  for(let j=0;j<=m;j++){
    const v=j/m, next=[];
    for(let i=0;i<=n;i++){
      const u=i/n*2-1;
      next.push(fn(u,v));
      if(row && i)face([row[i-1],row[i],next[i],next[i-1]],material(u-1/n,v-.5/m));
    }
    row=next;
  }
}
function pair(poly,c){
  for(const sign of [-1,1])face(poly.map(([x,y,z])=>[sign*x,y,z]),c);
}
pair([[.64,-1.8,.45],[.9,-1.8,.45],[.9,-2,.065],[.86,-2,0],[.61,-2,0]],ink);
pair([[.66,0,.96],[.99,.08,1.08],[1.08,.02,1.04],[1.075,-.04,.956],[.82,-.13,.92]],ink);
pair([[.78,.03,1.02],[.94,.1,1.09],[1.054,.02,1.045],[1.029,0,1.025],[.85,-.02,.98]],coat(1.24));
pair([[.48,1.3,.82],[.88,1.2,.82],[.9,-1.58,.94],[.68,-1.6,1.1]],0x192e49);
pair([[.84,1.24,.88],[.895,1.15,.82],[.9,-1.58,1.0],[.835,-1.32,1.04]],coat(1.12));
for(let i=1;i<body.length;i++){
  const a=body[i-1],b=body[i];
  const windshield=i===4, rear=i===9;
  surface((u,v)=>{
    const [y,w,z]=a.map((k,j)=>mix(k,b[j],v));
    return [w*u,y+(i>=10?.14:.065)*u*u,z-.046*u*u-.13*u**8];
  },(u,v)=>{
    const x=Math.abs(u);
    if((rear||windshield)&&x<.88-.062*v){
      if(v<.07 || v>.94 || x>.83-.062*v)return ink;
      const h=gradient(0x567188,0x0f1929,v+.15*u);
      if(rear&&v>.85&&x<.18)return 0xe43535;
      return gradient(h,0xc0e9ff,.14*shine(u+.58-.35*v,.11)+.09*shine(u-.64+.25*v,.16)+.18*shine(v-.11,.03));
    }
    const ridge=i>=10?.83:.78;
    if(i>=5&&i<=8&&x>.878&&x<.917)return ink;
    if(i>=5&&i<=8&&x>.954)return 0x364759;
    const base=i===12?1.38:i===13?.63:.94;
    return coat(base+.14*shine(u+.34,.48)+.42*shine(x-ridge,.05)+.23*shine(x-.69,.095)-.46*x**8-.12*u);
  },80,rear?28:6);
}
face([[-.048,-.45,1.49],[0,-.45,1.64],[.048,-.45,1.49],[0,-.64,1.49]],coat(.48));
face([[-.036,-.45,1.49],[0,-.45,1.64],[0,-.61,1.49]],coat(1.4));
const back=(x,z)=>[x,-2.09+.16*x*x,z];
surface((u,v)=>back((.907+.022*Math.sin(v*3.14)-.075*v**8)*u,.986-.846*v-.045*u*u+.067*v**6*u*u),
 (u,v)=>{
  const x=Math.abs(u);
  if(v>.86-.07*x*x)return ink;
  if(v>.71&&x>.67&&x<.88&&v<.77)return 0xdb2834;
  return coat(.64+.33*shine(v-.63,.055)+.26*shine(x-.85,.072)-.32*shine(v-.36,.16)+.53*shine(v-.035,.021)-.1*u);
 },80,44);
const strip=(poly,c)=>face(poly.map(([x,z])=>back(x,z)),c);
const sides=(poly,c)=>{for(const s of [1,-1])strip(poly.map(([x,z])=>[s*x,z]),c);};
strip([[-.83,.79],[0,.75],[.83,.79],[.63,.66],[0,.63],[-.63,.66]],ink);
strip([[-.78,.79],[0,.747],[.78,.79],[.56,.737],[0,.706],[-.56,.737]],0xdbefff);
sides([[.92,.92],[.66,.919],[.33,.82],[.21,.79],[.38,.625],[.79,.586],[.914,.65]],0x571532);
sides([[.918,.895],[.7,.895],[.285,.781],[.398,.66],[.82,.637],[.901,.68]],0xe71d39);
sides([[.87,.872],[.73,.86],[.43,.772],[.79,.752]],0xff8c6a);
sides([[.866,.8],[.54,.764],[.448,.71],[.825,.697]],0xfaf5f1);
sides([[.915,.67],[.82,.59],[.83,.46],[.914,.52]],ink);
strip([[-.265,.636],[.265,.636],[.208,.423],[-.208,.423]],ink);
strip([[-.18,.596],[.18,.596],[.18,.467],[-.18,.467]],0xf7faf8);
strip([[-.082,.911],[0,.813],[.082,.911],[0,.856]],0xcafffc);
strip([[-.58,.268],[.58,.268],[.43,.195],[-.43,.195]],0x394858);
const paints={"blue":"1671e8","white":"f2f6ff","black":"222937","gray":"768397","silver":"b8c7d5","red":"db2429","wine":"8f183e","green":"14895a","yellow":"ffbc12","orange":"f87816","brown":"815035","gold":"c2a06a","violet":"824ac3","pink":"ed6aa6","cyan":"23bee6"};
function paint(rgb,factor){
  const channel=n=>Math.round(factor<=1?n*factor:n+(255-n)*(factor-1));
  return (channel(rgb>>16)<<16)|(channel((rgb>>8)&255)<<8)|channel(rgb&255);
}
for(const [name,hex] of Object.entries(paints)){
const colors=Array.from({length:201},(_,k)=>paint(parseInt(hex,16),k/100));
for(const scale of [1,2,3]){
  const png=new PNG({width:width*scale,height:height*scale});
  const n=ss/scale;
  for(let j=0;j<png.height;j++)for(let i=0;i<png.width;i++){
    let r=0,g=0,b=0,count=0;
    for(let u=0;u<n;u++)for(let v=0;v<n;v++){
      const base=pixels[(j*n+v)*width*ss+i*n+u];
      const c=base>0xffffff?colors[base-0x1000000]:base;
      if(c){r+=c>>16;g+=(c>>8)&255;b+=c&255;count++;}
    }
    const shadow=95*Math.exp(-(((i/scale-26)/17)**2+((j/scale-57)/4)**2));
    png.data.set([r/count,g/count,b/count,shadow+(255-shadow)*count/(n*n)],(j*png.width+i)*4);
  }
  fs.writeFileSync('assets/driver/navigation-sedan'+(name==='blue'?'':'-'+name)+(scale===1?'':'@'+scale+'x')+'.png',PNG.sync.write(png));
}
}
