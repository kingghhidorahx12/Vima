import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import type { ApiClient } from '../api/client';
import { parsePoint, samePoint, type CatalogPoint } from '../geospatial/pointCatalog';

const synced=(p:CatalogPoint,q:CatalogPoint)=>samePoint(p,q) && (!p.entrance ||
  (q.entrance && p.entrance.street===q.entrance.street && p.entrance.coordinate.every((n,i)=>q.entrance?.coordinate[i]===n)));
const path='/v1/geospatial/catalog-points';
type Catalog={points:CatalogPoint[];canPublish:boolean};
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
    void api.request({path,method:'GET',signal,decode(raw){
      const result=raw as Catalog;
      return {points:result.points.map(parsePoint),canPublish:result.canPublish===true};
    }}).then(value=>{if (!signal.aborted) setCatalog(value);}).catch(()=>{});

    const sub=AppState.addEventListener?.('change',state=>{if(state==='active') refresh();});
    const timer=setTimeout(refresh,120000);
    return ()=>{controller.abort();sub?.remove();clearTimeout(timer);};
  },[api,revision,refresh]);
  return <Context.Provider value={{...catalog,api,refresh}}>{children}</Context.Provider>;
}

export function usePublishPoints(local?:CatalogPoint[]) {
  const {api,points,canPublish,refresh}=useSharedPoints();
  const [failed,setFailed]=useState(false);
  const [attempt,setAttempt]=useState(0);
  const missing=(p:CatalogPoint)=>!points.some(q=>synced(p,q));
  const unpublished=local?.filter(missing) ?? [];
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
    void publish(api,local.filter(p=>!points.some(q=>synced(p,q)))).catch(()=>{if(!signal.aborted)setFailed(true);});
    return ()=>controller.abort();
  },[api,canPublish,local,points,attempt,refresh]);
  return {canPublish,waiting:!!api && points===empty.points,points:[...unpublished,...points.filter(q=>!unpublished.some(p=>samePoint(p,q)))],pending:canPublish && unpublished.length>0,
    failed,retry:()=>setAttempt(n=>n+1)};
}
