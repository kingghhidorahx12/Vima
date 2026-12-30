import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import type { ApiClient } from '../api/client';
import { parsePoint, samePoint, type CatalogPoint } from '../geospatial/pointCatalog';

const synced=(p:CatalogPoint,q:CatalogPoint)=>p.id===q.id || samePoint(p,q);
const path='/v1/geospatial/catalog-points';
type Catalog={review?:CatalogPoint[];retired?:string[];points:CatalogPoint[];canPublish:boolean};
const empty:Catalog={points:[],canPublish:false};
const Context=createContext<Catalog & {api?:ApiClient; refresh?:()=>void}> (empty);
export const useSharedPoints=()=>useContext(Context);

export function SharedPoints({api,children}:{api:ApiClient;children:ReactNode}) {
  const [catalog,setCatalog]=useState(empty);
  const [revision,setRevision]=useState(0);
  const refresh=useCallback(()=>setRevision(v=>v+1),[]);
  useEffect(()=>{
    const controller=new AbortController();
    const signal=controller.signal;
    void api.request({path:path+'?version=2',method:'GET',signal,decode(raw){
      const result=raw as Catalog;
      return {review:result.review?.map(parsePoint),retired:result.retired,points:result.points.map(parsePoint),canPublish:result.canPublish===true};
    }}).then(value=>{if (!signal.aborted) setCatalog(value);}).catch(()=>{});

    const sub=AppState.addEventListener?.('change',state=>{if(state==='active') refresh();});
    const timer=setTimeout(refresh,120000);
    return ()=>{controller.abort();sub?.remove();clearTimeout(timer);};
  },[api,revision,refresh]);
  return <Context.Provider value={{...catalog,api,refresh}}>{children}</Context.Provider>;
}

export function usePublishPoints(local?:CatalogPoint[]) {
  const {api,points,canPublish,refresh,retired,review}=useSharedPoints();
  const [failed,setFailed]=useState(false);
  const [attempt,setAttempt]=useState(0);
  const unpublished=useMemo(()=>local?.filter(p=>!retired?.includes(p.id) && !points.some(q=>synced(p,q))) ?? [],
    [local,points,retired]);
  useEffect(()=>{
    if(!api || !canPublish || !local) return;
    const controller=new AbortController();
    const signal=controller.signal;
    async function publish(client:ApiClient, pending:CatalogPoint[]) {
      for(const body of pending) {
        if(signal.aborted) return;
        await client.request({path,method:'POST',body,signal,decode:parsePoint});
      }
      if(!signal.aborted) {
        setFailed(false);
        if(pending.length) refresh?.();
      }
    }
    void publish(api,unpublished).catch(()=>{if(!signal.aborted)setFailed(true);});
    return ()=>controller.abort();
  },[api,canPublish,local,unpublished,attempt,refresh]);
  const change=async(expected:CatalogPoint,replacement?:CatalogPoint)=>{
    if(!api || !canPublish) throw new Error('forbidden');
    try {
      return await api.request({path,method:'POST',body:{operation:replacement?'edit':'delete',expected,replacement},decode:parsePoint});
    } finally {refresh?.();}
  };
  const moderate=async(operation:'propose'|'approve'|'reject',expected:CatalogPoint)=>{
    if(!api || (operation!=='propose'&&!canPublish)) throw new Error('forbidden');
    try {return await api.request({path,method:'POST',body:{operation,expected},decode:parsePoint});}
    finally {refresh?.();}
  };
  return {change,moderate,review:review??[],shared:!!api,published:points,canPublish,waiting:!!api && points===empty.points,
    points:api ? points : unpublished,pending:canPublish && unpublished.length>0,
    failed,retry:()=>setAttempt(n=>n+1)};
}
