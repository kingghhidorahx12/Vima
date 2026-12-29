import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { parsePoint, samePoint, type CatalogPoint } from '../src/services/geospatial/pointCatalog.ts';
import { MatchingError } from './matching/auth.ts';

export function pointCatalog(directory:string, owner?:string) {
  const path = join(directory,'public-points.v1.json');
  let tail = Promise.resolve();
  async function read():Promise<CatalogPoint[]> {
    try {
      const value = JSON.parse(await readFile(path,'utf8'));
      if (value.version!==1 || !Array.isArray(value.points)) throw new Error();
      return value.points.map(parsePoint);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code==='ENOENT') return [];
      throw new MatchingError(503,'catalog_unavailable');
    }
  }
  return {
    async list(account:string) { return {canPublish:!!owner && owner===account, points:await read()}; },
    async publish(account:string,raw:unknown) {
      if (!owner || owner!==account) throw new MatchingError(403,'forbidden');
      let point:CatalogPoint;
      try { point=parsePoint(raw); } catch { throw new MatchingError(400,'invalid_point'); }
      const op = tail.then(async()=>{
        const points=await read();
        const existing=points.find(p=>p.id===point.id);
        if (existing && !samePoint(existing,point)) throw new MatchingError(409,'point_conflict');
        const duplicate=existing ?? points.find(p=>samePoint(p,point));
        if (duplicate && (!point.entrance || duplicate.entrance)) {
          if (point.entrance && JSON.stringify(point.entrance)!==JSON.stringify(duplicate.entrance))
            throw new MatchingError(409,'entrance_conflict');
          return duplicate;
        }
        if (!duplicate && points.length>=2000) throw new MatchingError(409,'catalog_full');
        const saved=duplicate ? {...duplicate,entrance:point.entrance!} : point;
        const updated=duplicate ? points.map(p=>p===duplicate?saved:p) : [saved,...points];
        await mkdir(directory,{recursive:true});
        const temp=path+'.'+randomUUID()+'.tmp';
        await writeFile(temp,JSON.stringify({version:1,points:updated}),{flag:'wx',mode:0o600});
        await rename(temp,path);
        return saved;
      });
      tail=op.then(()=>{},()=>{});
      return op;
    },
  };
}
