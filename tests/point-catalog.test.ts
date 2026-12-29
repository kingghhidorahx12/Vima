import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp,rm,writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pointCatalog } from '../gateway/pointCatalog.ts';
import { pointTypes, stopForPoint } from '../src/services/geospatial/pointCatalog.ts';

test('only publisher can add points, retries converge, other accounts read after restart',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'points-'));
  try {
    const catalog=pointCatalog(dir,'owner');
    const point={id:'personal-1700000000000',name:'Café',address:'Centro',category:'cafe',coordinate:[-99.88,19.79]};
    await assert.rejects(catalog.publish('reader',point),/forbidden/);
    assert.equal((await catalog.list('owner')).canPublish,true);
    for(const invalid of [{coordinate:[180,91]},{name:' '},{category:'constructor'},{id:'private'}])
      await assert.rejects(catalog.publish('owner',{...point,...invalid}),/invalid_point/);
    await Promise.all([catalog.publish('owner',point),catalog.publish('owner',point),
      catalog.publish('owner',{...point,id:'personal-1700000000001'})]);
    assert.deepEqual(await pointCatalog(dir,'owner').list('reader'),{canPublish:false,points:[point]});
    const entrance={street:'Calle 1',coordinate:[-99.881,19.79]};
    await assert.rejects(catalog.publish('owner',{...point,entrance:{...entrance,street:''}}),/invalid_point/);
    await catalog.publish('owner',{...point,entrance});
    await catalog.publish('owner',point);
    const updated=(await pointCatalog(dir,'owner').list('reader')).points[0]!;
    assert.deepEqual(updated.coordinate,point.coordinate);
    assert.deepEqual(stopForPoint(updated).coordinate,entrance.coordinate);
    assert.equal(stopForPoint(updated).address,'Acceso · Calle 1');
    await assert.rejects(catalog.publish('owner',{...point,name:'Otro'}),/point_conflict/);
    await Promise.all(Object.keys(pointTypes).map((category,i)=>catalog.publish('owner',{...point,id:'personal-'+(1800000000000+i),name:category,category})));
    assert.equal((await catalog.list('reader')).points.length,Object.keys(pointTypes).length+1);
    await writeFile(join(dir,'public-points.v1.json'),'bad');
    await assert.rejects(catalog.publish('owner',point),/catalog_unavailable/);
  }finally{await rm(dir,{recursive:true,force:true});}
});
