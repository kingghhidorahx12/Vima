import type { Coordinate } from '../../map/models.ts';

export const legacyTypes = {
  fuel:'Gasolinera', place_of_worship:'Iglesia', university:'Escuela', mall:'Centro comercial',
  terminal:'Terminal de autobuses', cafe:'Café', bank:'Banco', gym:'Gimnasio', theater:'Teatro',
  museum:'Museo', cityHall:'Presidencia', hospital:'Hospital', pharmacy:'Farmacia',
  market:'Mercado', park:'Parque', restaurant:'Restaurante', hotel:'Hotel', other:'Otro',
};
export const pointTypes = {
  ...legacyTypes, parking:'Estacionamiento', busStop:'Paradero', supermarket:'Supermercado',
  convenience:'Tienda de conveniencia', bar:'Bar', bakery:'Panadería', cinema:'Cine',
  events:'Salón de eventos', club:'Discoteca', pool:'Alberca', stadium:'Estadio', court:'Cancha',
  sports:'Unidad deportiva', clinic:'Clínica', lab:'Laboratorio', vet:'Veterinaria',
  campus:'Universidad', library:'Biblioteca', atm:'Cajero automático', monument:'Monumento',
  attraction:'Atractivo turístico', government:'Oficinas públicas', police:'Policía',
  fire:'Bomberos', cemetery:'Cementerio', square:'Plaza pública',
};
export type PointCategory = keyof typeof pointTypes;
export const accessLabel='Acceso vehicular';
export interface Entrance {coordinate:Coordinate; street:string}
export interface CatalogPoint {
  entrance?:Entrance;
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
  const e=p.entrance;
  if(e!==undefined && (!e || (e.street!==undefined && !valid(e.street,120)) || !Array.isArray(e.coordinate) ||
    e.coordinate.length!==2 || !e.coordinate.every(Number.isFinite) ||
    Math.abs(e.coordinate[0])>180 || Math.abs(e.coordinate[1])>90)) throw new Error('invalid_entrance');
  return {...(e?{entrance:{street:e.street?.trim() ?? accessLabel,coordinate:e.coordinate}}:{}),id:p.id,category:p.category,name:p.name.trim(),address:p.address.trim(),coordinate:p.coordinate};
}
export function samePoint(a:CatalogPoint,b:CatalogPoint) {
  return a.category===b.category && a.name.toLowerCase()===b.name.toLowerCase() &&
    a.coordinate.every((v,i)=>Math.abs(v-b.coordinate[i]!)<0.00001);
}

// Keep the building on the map. Only the actual stopping point enters a trip.
export function stopForPoint(p:CatalogPoint) {
  const street=p.entrance?.street.trim();
  const reference=street && street!==accessLabel && /[a-z0-9áéíóúüñ]/i.test(street) ? street : p.address;
  return {id:p.id,name:p.name,category:p.category,
    coordinate:p.entrance?.coordinate ?? p.coordinate,
    address:/[a-z0-9áéíóúüñ]/i.test(reference) ? reference : pointTypes[p.category]};
}
