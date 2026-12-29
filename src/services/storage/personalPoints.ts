import Storage from 'expo-sqlite/kv-store';
import { useEffect, useState } from 'react';
import { normalizeCoordinate } from '../../map/models';


import { parsePoint, pointTypes, type CatalogPoint as Place, type Entrance } from '../geospatial/pointCatalog';
export { pointTypes };
type Category = keyof typeof pointTypes;
export function usePersonalPoints(account?: string) {
  const key = account ? 'vima.personalPoints.v1.' + account : undefined;
  const [data,setData] = useState<{key:string; points:Place[]}>();
  const [error,setError] = useState(false);
  useEffect(() => {
    let active = true;

    if (key) void Storage.getItem(key).then(raw => {
      const points: Place[] = JSON.parse(raw ?? '[]');
      if (!Array.isArray(points) || points.some(p => typeof p.name !== 'string' ||
        typeof p.address !== 'string' || typeof p.id !== 'string' || !Object.hasOwn(pointTypes,p.category ?? '') ||
        !normalizeCoordinate(p.coordinate))) throw new Error('invalid_points');
      if (active) { setError(false); setData({key,points:points.map(parsePoint)}); }
    }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  },[key]);
  const points = data && data.key === key ? data.points : undefined;
  const save = async (name:string, category:Category, coordinate:Place['coordinate'], reference:string, entrance?:Entrance, existingId?:string) => {
    if (!key || !points || !name.trim()) return;
    const place = parsePoint({...(entrance?{entrance}:{}),id:existingId ?? 'personal-'+Date.now(),name:name.trim(),category,coordinate:normalizeCoordinate(coordinate),
      address:reference.trim() || pointTypes[category]});
    const updated = [place,...points.filter(p=>p.id!==place.id)];
    await Storage.setItem(key, JSON.stringify(updated));
    setData({key,points:updated});
    return place;
  };
  const remove=async(id:string)=>{
    if(!key || !points) throw new Error('points_unavailable');
    const updated=points.filter(p=>p.id!==id);
    await Storage.setItem(key,JSON.stringify(updated));
    setData({key,points:updated});
  };
  return {points,error,save,remove};
}
