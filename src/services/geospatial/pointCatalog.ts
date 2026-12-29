import type { Coordinate } from '../../map/models.ts';

export const pointTypes = {
  fuel:'Gasolinera', place_of_worship:'Iglesia', university:'Escuela', mall:'Centro comercial',
  terminal:'Terminal de autobuses', cafe:'Café', bank:'Banco', gym:'Gimnasio', theater:'Teatro',
  museum:'Museo', cityHall:'Presidencia', hospital:'Hospital', pharmacy:'Farmacia',
  market:'Mercado', park:'Parque', restaurant:'Restaurante', hotel:'Hotel', other:'Otro',
};
export type PointCategory = keyof typeof pointTypes;
export interface CatalogPoint {
  id:string; name:string; category:PointCategory; coordinate:Coordinate; address:string;
}
export function parsePoint(raw:unknown):CatalogPoint {
  const p = raw as CatalogPoint;
  const valid = (s:unknown, limit:number) => typeof s === 'string' && !!s.trim() && s.length <= limit && !/[\u0000-\u001f]/.test(s);
  if (!p || typeof p.id !== 'string' || !/^personal-\d{10,16}$/.test(p.id) ||
    typeof p.category !== 'string' || !Object.hasOwn(pointTypes,p.category) ||
    !valid(p.name,120) || !valid(p.address,240) || !Array.isArray(p.coordinate) || p.coordinate.length !== 2 ||
    !p.coordinate.every(Number.isFinite) || Math.abs(p.coordinate[0])>180 || Math.abs(p.coordinate[1])>90)
    throw new Error('invalid_point');
  return {id:p.id,category:p.category,name:p.name.trim(),address:p.address.trim(),coordinate:p.coordinate};
}
export function samePoint(a:CatalogPoint,b:CatalogPoint) {
  return a.category===b.category && a.name.toLowerCase()===b.name.toLowerCase() &&
    a.coordinate.every((v,i)=>Math.abs(v-b.coordinate[i]!)<0.00001);
}
