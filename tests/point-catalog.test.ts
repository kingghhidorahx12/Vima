import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp,rm,writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pointCatalog } from '../gateway/pointCatalog.ts';
import { pointGroups, searchPoints } from '../src/services/geospatial/pointSearch.ts';
import { legacyTypes, pointTypes, stopForPoint } from '../src/services/geospatial/pointCatalog.ts';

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
    assert.equal(stopForPoint(updated).address,'Calle 1');
    await assert.rejects(catalog.publish('owner',{...point,name:'Otro'}),/point_conflict/);
    await Promise.all(Object.keys(pointTypes).map((category,i)=>catalog.publish('owner',{...point,id:'personal-'+(1800000000000+i),name:category,category})));
    assert.equal((await catalog.list('reader')).points.length,Object.keys(pointTypes).length+1);
    assert.equal((await catalog.list('reader',true)).points.length,Object.keys(legacyTypes).length+1);
    await writeFile(join(dir,'public-points.v1.json'),'bad');
    await assert.rejects(catalog.publish('owner',point),/catalog_unavailable/);
  }finally{await rm(dir,{recursive:true,force:true});}
});

test('only the owner may edit and retire shared points, even after a restart or stale device replay',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'catalog-edit-'));
  try {
    const db=pointCatalog(dir,'owner');
    const expected=await db.publish('owner',{id:'personal-1777777777777',name:'Café',address:'Centro',category:'cafe',coordinate:[-99.88,19.79]});
    const replacement={...expected,name:'Banco',category:'bank',entrance:{coordinate:[-99.881,19.79]}};
    const edit={operation:'edit',expected,replacement};
    await assert.rejects(db.publish('reader',edit),/forbidden/);
    await db.publish('owner',edit);
    await db.publish('owner',edit);
    await assert.rejects(db.publish('owner',{operation:'delete',expected}),/point_conflict/);
    const current=(await db.list('reader')).points[0]!;
    assert.deepEqual(stopForPoint(current).coordinate,replacement.entrance.coordinate);
    assert.equal(stopForPoint(current).address,'Centro');
    const legacy=stopForPoint({...current,entrance:{...current.entrance!,street:'.'}});
    assert.equal(legacy.address,'Centro');
    assert.deepEqual(legacy.coordinate,current.entrance!.coordinate);
    const remove={operation:'delete',expected:current};
    await assert.rejects(db.publish('reader',remove),/forbidden/);
    await db.publish('owner',remove);
    const resumed=pointCatalog(dir,'owner');
    await resumed.publish('owner',remove);
    await assert.rejects(resumed.publish('owner',expected),/point_deleted/);
    assert.deepEqual((await resumed.list('owner')).retired,[expected.id]);
    assert.deepEqual(await resumed.list('reader'),{canPublish:false,points:[]});
  } finally {await rm(dir,{recursive:true,force:true});}
});

test('passenger proposals stay private until an owner decision, including across restarts',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'moderate-'));
  try {
    const catalog=pointCatalog(dir,'admin');
    const expected={id:'personal-1788888888888',name:'Café',category:'cafe',address:'Centro',coordinate:[-99,19]};
    const propose={operation:'propose',expected};
    await Promise.all([catalog.publish('p',propose),catalog.publish('p',propose)]);
    const resumed=pointCatalog(dir,'admin');
    assert.deepEqual(await resumed.list('p'),{points:[],canPublish:false});
    assert.deepEqual((await resumed.list('admin')).review,[expected]);
    const approve={operation:'approve',expected};
    await assert.rejects(resumed.publish('p',approve),/forbidden/);
    await assert.rejects(resumed.publish('admin',{...approve,expected:{...expected,name:'otro'}}),/point_conflict/);
    await resumed.publish('admin',approve);
    assert.deepEqual((await resumed.list('p')).points,[expected]);
    const second={...expected,id:'personal-1788888888889',name:'otro'};
    await resumed.publish('p',{operation:'propose',expected:second});
    await resumed.publish('admin',{operation:'reject',expected:second});
    assert.deepEqual((await resumed.list('admin')).review,[]);
    assert.deepEqual((await resumed.list('p')).points,[expected]);
  } finally {await rm(dir,{recursive:true,force:true});}
});

test('all categories grouped once, aliases ignore accents and rank nearby buildings before remote ones',()=>{
  assert.deepEqual(Object.values(pointGroups).flat().sort(),Object.keys(pointTypes).sort());
  const pool={name:'Club Sol',id:'1',category:'pool',coordinate:[-99.88,19.79],address:'Centro'} as const;
  const points=[{...pool,id:'2',coordinate:[-99.8,19.79] as const},pool];
  assert.equal(searchPoints(points,'natacion centro',pool.coordinate)[0]?.id,'1');
  assert.equal(searchPoints(points,'piscina').length,2);
  assert.equal(searchPoints(points,'cines').length,0);
  assert.equal(searchPoints([{...pool,category:'cinema'}],'cines').length,1);
});
