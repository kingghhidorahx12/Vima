const paintNames = {
  wine: /\b(vino|guinda|borgona|granate|burdeos|tinto|cereza)\b/,
  cyan: /\b(celeste|cielo|turquesa|cyan)\b/,
  silver: /\b(plata|platead[oa]|aluminio|silver)\b/,
  white: /\b(blanc[oa]|perla|white|marfil)\b/,
  black: /\b(negr[oa]|black|azabache)\b/,
  blue: /\b(azul|marino|blue|navy|cobalto)\b/,
  red: /\b(roj[oa]|red|carmesi)\b/,
  green: /\b(verde|green|esmeralda|olivo)\b/,
  gold: /\b(dorad[oa]|oro|beige|champagne?|arena)\b/,
  yellow: /\b(amarill[oa]|yellow)\b/,
  orange: /\b(naranja|anaranjad[oa]|orange)\b/,
  brown: /\b(cafe|marron|chocolate|brown)\b/,
  violet: /\b(morad[oa]|violeta|purpura|purple)\b/,
  pink: /\b(rosa|rosad[oa]|pink)\b/,
};
export function vehiclePaint(color?:string) {
  const name=(color??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  return (Object.keys(paintNames) as (keyof typeof paintNames)[]).find(key=>paintNames[key].test(name)) ?? 'gray';
}
