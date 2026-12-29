export const artwork = {
  'vima-terminal': require('../../assets/vima-mobility/poi-terminal.png'),
  'vima-cafe': require('../../assets/vima-mobility/poi-cafe.png'),
  'vima-bank': require('../../assets/vima-mobility/poi-bank.png'),
  'vima-gym': require('../../assets/vima-mobility/poi-gym.png'),
  'vima-theater': require('../../assets/vima-mobility/poi-theater.png'),
  'vima-museum': require('../../assets/vima-mobility/poi-museum.png'),
  'vima-cityHall': require('../../assets/vima-mobility/poi-cityHall.png'),
  'vima-hospital': require('../../assets/vima-mobility/poi-hospital.png'),
  'vima-pharmacy': require('../../assets/vima-mobility/poi-pharmacy.png'),
  'vima-market': require('../../assets/vima-mobility/poi-market.png'),
  'vima-park': require('../../assets/vima-mobility/poi-park.png'),
  'vima-restaurant': require('../../assets/vima-mobility/poi-restaurant.png'),
  'vima-hotel': require('../../assets/vima-mobility/poi-hotel.png'),
  'vima-other': require('../../assets/vima-mobility/poi-other.png'),
  'vima-fuel': require('../../assets/vima-mobility/fuel.png'),
  'vima-sanctuary': require('../../assets/vima-mobility/sanctuary.png'),
  'vima-school': require('../../assets/vima-mobility/school.png'),
  'vima-mall': require('../../assets/vima-mobility/mall.png'),
};

export function landmarkIcon(category?:string) {
  const key=category==='place_of_worship'?'sanctuary':category==='university'?'school':category;
  const id='vima-'+key;
  return Object.hasOwn(artwork,id)?id as keyof typeof artwork:undefined;
}
export function landmarkArtwork(category:string) {
  return artwork[landmarkIcon(category)??'vima-other'];
}
