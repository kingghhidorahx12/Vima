const { PNG } = require('pngjs');
const { writeFileSync } = require('node:fs');
const mask = new PNG({width:1200,height:252});
const hills = [[150,1,133,0.41],[79,11,69,0.55],[221,11,69,0.55],[150,20,91,0.68]];
for(let x=0;x<mask.width;x++){
  const u=(x+0.5)/4;
  const edges=hills.map(([center,peak,radius,alpha])=>{
    const d=Math.abs(u-center)/radius;
    return [d>=1?Infinity:peak+(54-peak)*d*d*(2-d),alpha];
  });
  for(let y=0;y<mask.height;y++){
    // Only the frontmost silhouette at each pixel tints the map.
    let opacity=0;
    for(const [edge,alpha] of edges) {
      const coverage=Math.min(1,Math.max(0,y+1-edge*3));
      opacity+=(alpha-opacity)*coverage;
    }
    const i=(y*mask.width+x)*4;
    mask.data.fill(255,i,i+3);
    mask.data[i+3]=Math.round(255*opacity);
  }
}
writeFileSync('assets/passenger/horizon-mask.png',PNG.sync.write(mask));
