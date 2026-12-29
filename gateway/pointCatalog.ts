import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { parsePoint, samePoint, type CatalogPoint } from '../src/services/geospatial/pointCatalog.ts';
import { MatchingError } from './matching/auth.ts';

export function pointCatalog(directory:string, owner?:string) {
  const path = join(directory,'public-points.v1.json');
  let tail = Promise.resolve();
  async function read() {
    try {
      const value = JSON.parse(await readFile(path,'utf8'));
      if (value.version!==1 || !Array.isArray(value.points)) throw new Error();
      const retired: string[] = value.retired ?? [];
      if (!Array.isArray(retired) || retired.some(id=>typeof id!=='string' || !/^personal-\d{10,16}$/.test(id))) throw new Error();
      return {points:value.points.map(parsePoint) as CatalogPoint[], retired};
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code==='ENOENT') return {points:[] as CatalogPoint[], retired:[] as string[]};
      throw new MatchingError(503,'catalog_unavailable');
    }
  }
  return {
    async list(account:string) { const {points,retired}=await read();
      const canPublish=!!owner && owner===account;
      return {canPublish,points,...(canPublish?{retired}: {})}; },
    async publish(account:string,raw:unknown) {
      if (!owner || owner!==account) throw new MatchingError(403,'forbidden');
      let point:CatalogPoint;
      const command=raw as {operation?:unknown; expected?:unknown; replacement?:unknown};
      let expected:CatalogPoint|undefined;
      const remove=command?.operation==='delete';
      try {
        if (command?.operation!==undefined) {
          if (!remove && command.operation!=='edit') throw new Error();
          expected=parsePoint(command.expected);
          point=remove?expected:parsePoint(command.replacement);
          if(point.id!==expected.id) throw new Error();
        } else point=parsePoint(raw);
      } catch { throw new MatchingError(400,'invalid_point'); }
      const op = tail.then(async()=>{
        const {points,retired}=await read();
        const persist=async(updated:CatalogPoint[])=>{
          await mkdir(directory,{recursive:true});
          const temp=path+'.'+randomUUID()+'.tmp';
          await writeFile(temp,JSON.stringify({version:1,points:updated,retired}),{flag:'wx',mode:0o600});
          await rename(temp,path);
        };
        if(retired.includes(point.id)){
          if(remove) return point;
          throw new MatchingError(409,'point_deleted');
        }
        const existing=points.find(p=>p.id===point.id);
        if(expected){
          if(!existing) throw new MatchingError(409,'point_conflict');
          if(!remove && JSON.stringify(existing)===JSON.stringify(point)) return existing;
          if(JSON.stringify(existing)!==JSON.stringify(expected) ||
            (!remove && points.some(p=>p!==existing && samePoint(p,point)))) throw new MatchingError(409,'point_conflict');
          if(remove) retired.push(point.id);
          await persist(remove?points.filter(p=>p!==existing):points.map(p=>p===existing?point:p));
          return point;
        }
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
        await persist(updated);
        return saved;
      });
      tail=op.then(()=>{},()=>{});
      return op;
    },
  };
}
