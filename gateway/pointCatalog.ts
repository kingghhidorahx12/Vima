import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { legacyTypes, parsePoint, samePoint, type CatalogPoint } from '../src/services/geospatial/pointCatalog.ts';
import { MatchingError } from './matching/auth.ts';

type Proposal={author:string;point:CatalogPoint};
export function parseCatalog(value: { version?: number; points?: unknown; retired?: string[]; proposals?: Proposal[] }) {
  if (value.version!==1 || !Array.isArray(value.points)) throw new Error();
  const retired: string[] = value.retired ?? [];
  if (!Array.isArray(retired) || retired.some(id=>typeof id!=='string' || !/^personal-\d{10,16}$/.test(id))) throw new Error();
  const proposals:Proposal[]=(value.proposals??[]).map((item:Proposal)=>{
    if(!item.author || typeof item.author!=='string') throw new Error();
    return {author:item.author,point:parsePoint(item.point)};
  });
  return {points:value.points.map(parsePoint) as CatalogPoint[], retired,proposals};
}

export function pointCatalog(directory:string, owner?:string) {
  const path = join(directory,'public-points.v1.json');
  let tail = Promise.resolve();
  async function read() {
    try {
      const value = JSON.parse(await readFile(path,'utf8'));
      return parseCatalog(value);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code==='ENOENT') return {points:[] as CatalogPoint[], retired:[] as string[],proposals:[] as Proposal[]};
      throw new MatchingError(503,'catalog_unavailable');
    }
  }
  return {
    async list(account:string, legacy = false) { const {points,retired,proposals}=await read();
      const canPublish=!!owner && owner===account;
      const visible = (p: CatalogPoint) => !legacy || Object.hasOwn(legacyTypes,p.category);
      return {canPublish,points:points.filter(visible),...(canPublish?{retired,review:proposals.map(p=>p.point).filter(visible)}: {})}; },
    async publish(account:string,raw:unknown) {
      const operation=(raw as {operation?:unknown})?.operation;
      const submit=operation==='propose';
      const review=operation==='approve'||operation==='reject';
      if (!account || !owner || (!submit && owner!==account)) throw new MatchingError(403,'forbidden');
      let point:CatalogPoint;
      const command=raw as {operation?:unknown; expected?:unknown; replacement?:unknown};
      let expected:CatalogPoint|undefined;
      const remove=command?.operation==='delete';
      try {
        if(submit || review) point=parsePoint(command.expected);
        else if (command?.operation!==undefined) {
          if (!remove && command.operation!=='edit') throw new Error();
          expected=parsePoint(command.expected);
          point=remove?expected:parsePoint(command.replacement);
          if(point.id!==expected.id) throw new Error();
        } else point=parsePoint(raw);
      } catch { throw new MatchingError(400,'invalid_point'); }
      const op = tail.then(async()=>{
        const {points,retired,proposals}=await read();
        const persist=async(updated:CatalogPoint[])=>{
          await mkdir(directory,{recursive:true});
          const temp=path+'.'+randomUUID()+'.tmp';
          await writeFile(temp,JSON.stringify({version:1,points:updated,retired,proposals}),{flag:'wx',mode:0o600});
          await rename(temp,path);
        };
        if(retired.includes(point.id)){
          if(remove) return point;
          throw new MatchingError(409,'point_deleted');
        }
        const existing=points.find(p=>p.id===point.id);
        const index=proposals.findIndex(p=>p.point.id===point.id);
        if(submit){
          if(index>=0 && proposals[index]!.author===account && JSON.stringify(proposals[index]!.point)===JSON.stringify(point)) return point;
          if(existing || index>=0 || points.some(p=>samePoint(p,point))) throw new MatchingError(409,'point_conflict');
          if(proposals.length>=500 || proposals.filter(p=>p.author===account).length>=20)
            throw new MatchingError(429,'proposal_limit');
          proposals.push({author:account,point});
          await persist(points);
          return point;
        }
        if(review){
          if(index<0 || JSON.stringify(proposals[index]!.point)!==JSON.stringify(point)) throw new MatchingError(409,'point_conflict');
          proposals.splice(index,1);
          if(operation==='reject'){
            retired.push(point.id);
            await persist(points);
            return point;
          }
          if(existing || points.some(p=>samePoint(p,point))) throw new MatchingError(409,'point_conflict');
        } else if(index>=0) throw new MatchingError(409,'point_conflict');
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
