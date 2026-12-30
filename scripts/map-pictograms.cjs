// Build only. NODE_PATH must contain lucide-static 1.96.0 and @resvg/resvg-js 2.6.2.
const {readFileSync,writeFileSync}=require('node:fs');
const {Resvg}=require('@resvg/resvg-js');
const {PNG}=require('pngjs');
const sets=[
  ['#224672','#478DD2','#BDDFFE',{parking:'square-parking',busStop:'bus-front',terminal:'bus',bank:'landmark',atm:'banknote',police:'shield-check',hotel:'bed-double'}],
  ['#994621','#EF794A','#FFD49A',{market:'store',convenience:'shopping-basket',supermarket:'shopping-cart',mall:'shopping-bag',cafe:'coffee',bakery:'croissant',restaurant:'utensils',sanctuary:'church'}],
  ['#056056','#0FA281','#93E5C5',{square:'fountain',park:'trees',pharmacy:'cross',fuel:'fuel',gym:'dumbbell',court:'volleyball',stadium:'trophy',sports:'bike',pool:'waves-ladder'}],
  ['#8D2942','#E74B62','#FFBBC1',{hospital:'hospital',clinic:'stethoscope',lab:'flask-conical',vet:'paw-print',fire:'flame'}],
  ['#533982','#9364CF','#DDC9FF',{bar:'martini',cinema:'clapperboard',events:'party-popper',club:'music-2',attraction:'ferris-wheel',theater:'drama',museum:'columns-3',monument:'tower-control'}],
  ['#2F5064','#368CA1','#ABE1E6',{school:'school',campus:'graduation-cap',library:'book-open',government:'building-2',cityHall:'castle',cemetery:'church',other:'map-pin'}],
];
const shape=(d,c='url(#a)')=>'<path fill="'+c+'" d="'+d+'"/>';
const line=(d,c='currentColor',w=1.8)=>'<path d="'+d+'" stroke="'+c+'" stroke-width="'+w+'"/>';
const dot=(x,y,r,c)=>'<circle stroke="none" cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
const white='#fff', ink='currentColor';
const bespoke={
  parking:shape('M6 2H18Q22 2 22 6V18Q22 22 18 22H6Q2 22 2 18V6Q2 2 6 2Z')+line('M9 17V7H13A3 3 0 0 1 13 13H9',white,2.5),
  mall:shape('M4 7H20L21 21H3Z')+line('M8 9V6A4 4 0 0 1 16 6V9')+line('M9 14Q12 18 15 14',white,2),
  court:shape('M2 12A10 10 0 1 0 22 12A10 10 0 1 0 2 12Z')+line('M12 2V22M2 12H22M5 5Q12 12 5 19M19 5Q12 12 19 19',ink,1.4),
  library:shape('M2 5Q7 3 12 6Q17 3 22 5V20Q17 18 12 21Q7 18 2 20Z')+line('M12 6V21')+line('M5 9H8M5 13H8M16 9H19M16 13H19',white),
  sanctuary:shape('M3 20V10L7 7V6L12 2L17 6V7L21 10V20Q21 21 20 21H4Q3 21 3 20Z','#FFE2AB')+
    shape('M7 21V7L12 3L17 7V21Z','#FFF1D1')+line('M5.5 7L12 2L18.5 7','#BE4D29',2.5)+line('M12 7V12M10 9H14')+shape('M10 21V17A2 2 0 0 1 14 17V21Z',ink),
  bank:shape('M3 8L12 3L21 8V9H3Z')+line('M6 11V18M12 11V18M18 11V18',ink,3)+line('M3 20H21',ink,2.6)+dot(12,6.7,1.3,'#FFDA84'),
  market:shape('M4 10H20V21H4Z','#FEF0D3')+shape('M13 21V14H17V21Z',ink)+line('M7 15H9','#DE7443',3)+
    shape('M2 9L5 3H19L22 9Q21 14 17 10Q14 14 12 10Q10 14 7 10Q3 14 2 9Z')+line('M9 4L8 9M15 4L16 9','#FFF4DC',2),
  fuel:shape('M3 21V5Q3 3 5 3H13Q15 3 15 5V21Z')+shape('M6 6H12V10H6Z',white)+line('M15 13Q18 12 18 16Q18 20 21 18V9L18 6M2 21H16')+dot(9,15.5,2,white),
  pharmacy:shape('M9 3H15V9H21V15H15V21H9V15H3V9H9Z')+line('M11 6V11H6','#CBFFE7',1.6),
  hospital:shape('M4 21V5Q4 3 6 3H18Q20 3 20 5V21H15V17H9V21Z')+line('M12 7V13M9 10H15',white,2.8),
  square:shape('M3 13Q4 20 12 18Q20 20 21 13Z')+line('M12 12V4M4 8Q7 3 10 10M14 10Q17 3 20 8M8 21H16M12 18V21')+dot(12,3,1.6,'#21A5CF'),
  cemetery:line('M12 3V17M7 8H17M6 20H18',ink,3)+line('M9 17H15','#45889C',2.7),
  monument:shape('M8 17L10 4L12 2L14 4L16 17Z')+line('M6 17H18M4 21H20',ink,2.7),
  museum:shape('M3 8L12 2L21 8V10H3Z')+line('M6 10V19M18 10V19M3 21H21',ink,2.4)+shape('M10 21V15Q12 11 14 15V21Z'),
  busStop:shape('M4 4Q4 3 6 3H18Q20 3 20 5V18H4Z')+shape('M6 6H18V12H6Z',white)+line('M7 19V21M17 19V21',ink,3)+dot(7,15,1.2,'#FFF4B5')+dot(17,15,1.2,'#FFF4B5'),
};
function draw(key,source,deep,mid,light){
  const art=bespoke[key]??readFileSync(require.resolve('lucide-static/icons/'+source+'.svg'),'utf8')
    .split(/<svg[^>]*>/)[1].split('</svg>')[0].replace(/ fill="[^"]*"/g,'').replace(/<(rect|polygon|circle) /g,'<$1 fill="url(#a)" ')
    .replace(/<path d="([^"]*z)"/gi,'<path fill="url(#a)" d="$1"');
  const body=art.replaceAll('currentColor',deep);
  // A contour follows the exact artwork. Open negative spaces stay transparent.
  const edge=body.replace(/stroke="[^"]+"/g,'stroke="#fff"').replace(/stroke-width="[^"]+"/g,'');
  const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 28 28" width="28" height="28">'+
    '<defs><linearGradient id="a" x2=".25" y2="1"><stop stop-color="'+light+'"/><stop offset="1" stop-color="'+mid+'"/></linearGradient></defs>'+
    '<g fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#fff" stroke-width="4.5">'+edge+'</g>'+
    '<g stroke="'+deep+'" stroke-width="2.15">'+body+'</g></g></svg>';
  return svg;
}
const dir='assets/vima-mobility/';
const preview=new PNG({width:8*78,height:6*76});
let index=0;
for(const [deep,mid,light,entries] of sets)for(const [key,source] of Object.entries(entries)){
  const svg=draw(key,source,deep,mid,light);
  const base=['school','sanctuary','mall','fuel'].includes(key);
  for(const n of [1,2,3]){
    const size=(base?28:24)*n;
    const buffer=new Resvg(svg,{font:{loadSystemFonts:false},fitTo:{mode:'width',value:size}}).render().asPng();
    writeFileSync(dir+(base?'':'poi-')+key+(n===1?'':'@'+n+'x')+'.png',buffer);
  }
  const sample=PNG.sync.read(new Resvg(svg,{font:{loadSystemFonts:false},fitTo:{mode:'width',value:52}}).render().asPng());
  PNG.bitblt(sample,preview,0,0,52,52,13+index%8*78,12+Math.floor(index/8)*76); index++;
}
writeFileSync('.validation/poi-preview.png',PNG.sync.write(preview));
