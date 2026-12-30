import type { Coordinate } from '../../map/models.ts';
import { distanceMeters } from './placeIdentity.ts';

const actions = {
  circle: 'Entra en la glorieta',
  turnLeft: 'Gira a la izquierda', turnRight: 'Gira a la derecha',
  bearLeft: 'Mantente a la izquierda', bearRight: 'Mantente a la derecha',
  sharpLeft: 'Gira a la izquierda en ángulo cerrado', sharpRight: 'Gira a la derecha en ángulo cerrado',
} as const;
const orbis: Record<string, keyof typeof actions> = {
  turnSharpLeft: 'sharpLeft', turnSharpRight: 'sharpRight', keepLeft: 'bearLeft', keepRight: 'bearRight',
  turnSlightLeft: 'turnLeft', turnSlightRight: 'turnRight',
};
function street(value: unknown) {
  return typeof value === 'string' && value.length <= 72 && /^[\p{L}\p{M}\p{N} .,'’()/-]+$/u.test(value) ? value.trim() : undefined;
}
type Step = { exit?: number; street?: string; offset: number; point: Coordinate; turn: keyof typeof actions };

export function guidanceProperties(raw: unknown): { vimaTurns?: string; vimaCircles?: string } {
  if (!Array.isArray(raw) || raw.length > 500) return {};
  const steps: Step[] = [];
  for (const item of raw) {
    const point = item?.maneuverPoint;
    const [x,y] = point?.type === 'Point' && Array.isArray(point.coordinates)
      ? point.coordinates : [point?.longitude, point?.latitude];
    const offset = item?.routeOffsetInMeters;
    const circle = typeof item?.maneuver === "string" && /^roundabout(?:Straight|SharpRight|Right|SlightRight|SharpLeft|Left|SlightLeft|Back)$/.test(item?.maneuver);
    const exit = item?.roundaboutExitNumber;
    if (item?.maneuver === "circle") continue;
    if (circle && (!Number.isInteger(exit) || exit < 1 || exit > 12)) continue;
    const turn = circle ? 'circle' : typeof item?.maneuver === 'string' && Object.hasOwn(orbis, item.maneuver) ? orbis[item.maneuver] : item?.maneuver;
    const name = street(item?.nextRoadInformation?.streetName?.text);
    if (!Number.isFinite(x) || Math.abs(x) > 180 || !Number.isFinite(y) || Math.abs(y) > 90 ||
      !Number.isFinite(offset) || offset < 0 || typeof turn !== 'string' || !Object.hasOwn(actions, turn)) continue;
    steps.push({ ...(circle ? {exit} : {}), offset, point: [x, y], turn: turn as keyof typeof actions, ...(name ? {street: name} : {}) });
  }
  return steps.length ? { vimaTurns: JSON.stringify(steps.filter(s => s.turn !== 'circle')),
    ...(steps.some(s => s.turn === 'circle') ? {vimaCircles: JSON.stringify(steps.filter(s => s.turn === 'circle'))} : {}) } : {};
}

export function readTurns(value: unknown): Step[] {
  if (typeof value !== 'string' || value.length > 64000) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) && parsed.length <= 500 && parsed.every(s =>
      typeof s.turn === 'string' && (s.turn !== 'circle' || Number.isInteger(s.exit) && s.exit >= 1 && s.exit <= 12) && Object.hasOwn(actions, s.turn) && Number.isFinite(s.offset) && s.offset >= 0 &&
      Array.isArray(s.point) && s.point.length === 2 && s.point.every(Number.isFinite) &&
      Math.abs(s.point[0]) <= 180 && Math.abs(s.point[1]) <= 90) ? parsed.map((s: Step) => ({
        turn: s.turn, ...(s.turn === 'circle' ? {exit:s.exit} : {}), offset: s.offset, point: s.point, ...(street(s.street) ? {street: street(s.street)} : {}),
      })).sort((a,b) => a.offset - b.offset) : [];
  } catch { return []; }
}

// Require a unique corridor, forward motion and a maneuver on this segment of the route.
export function nextTurn(path: number[][], steps: Step[], before: Coordinate, now: Coordinate, speedKmh?: number) {
  const moved = distanceMeters(before, now);
  if (moved < 5 || moved > 220) return;
  let along = 0;
  let progress: number | undefined;
  const scale = Math.cos(now[1] * Math.PI / 180);
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!, b = path[i]!;
    const x = (b[0]! - a[0]!) * scale, y = b[1]! - a[1]!;
    const length = Math.hypot(x, y);
    if (!length) continue;
    const t = Math.max(0, Math.min(1, ((now[0] - a[0]!) * scale * x + (now[1] - a[1]!) * y) / (length * length)));
    const d = Math.hypot((now[0] - a[0]!) * scale - t * x, now[1] - a[1]! - t * y) * 111195;
    if (d < 18) {
      const at = along + t * length * 111195;
      if (progress !== undefined && Math.abs(at - progress) > 40) return;
      if (((now[0] - before[0]) * scale * x + (now[1] - before[1]) * y) * 111195 > 0.65 * moved * length) progress = at;
    }
    along += length * 111195;
  }
  if (progress === undefined) return;
  const at = progress;
  const advance = speedKmh && Number.isFinite(speedKmh) ? Math.min(350, Math.max(180, speedKmh * 3)) : 180;
  const step = steps.find(s => s.offset > at + 15 && s.offset <= at + advance);
  if (!step || distanceMeters(now, step.point) > step.offset - at + 15 ||
    distanceMeters(now, step.point) >= distanceMeters(before, step.point)) return;
  return describeStep(steps,step,at);
}

// Preview the next provider instruction without requiring motion. The caller
// supplies only unambiguous GPS progress on the current leg.
export function upcomingTurn(steps: Step[], at:number | undefined, now:Coordinate) {
  if(at===undefined || !Number.isFinite(at) || at<0) return;
  const step=steps.find(s=>s.offset>at+5);
  if(!step || distanceMeters(now,step.point)>step.offset-at+25) return;
  return describeStep(steps,step,at);
}
function describeStep(steps:Step[],step:Step,at:number) {
  const meters = Math.round((step.offset - at) / 10) * 10;
  const action = step.exit ? 'Glorieta · salida ' + step.exit : actions[step.turn];
  const next = steps.find(s => s.offset > step.offset + 15 && s.offset <= step.offset + 100);
  return { id: step.offset, meters, action, circle: !!step.exit, exit: step.exit,
    then: next ? next.exit ? 'Glorieta · salida ' + next.exit : actions[next.turn] : undefined, left: step.turn.endsWith('Left'),
    street: step.street,
    message: 'En ' + meters + ' metros, ' + (step.exit ? 'en la glorieta toma la salida ' + step.exit : action.toLowerCase()) + (step.street ? ' hacia ' + step.street : '') };
}

// A bend describes the displayed line only. Never infer intersections, lane changes or exits.
export function routeBends(path: number[][]): Step[] {
  const points: Coordinate[] = path.map(p => [p[0]!, p[1]!]);
  const offsets = [0];
  for (let i = 1; i < points.length; i++)
    offsets.push(offsets[i-1]! + distanceMeters(points[i-1]!,points[i]!));
  const candidates: Step[] = [];
  for (let i = 1; i < points.length-1; i++) {
    const a = points[i-1]!, b = points[i]!, c = points[i+1]!;
    if (offsets[i]! - offsets[i-1]! < 18 || offsets[i+1]! - offsets[i]! < 18) continue;
    const scale = Math.cos(b[1]*Math.PI/180);
    const x = (b[0]-a[0])*scale, y = b[1]-a[1], u = (c[0]-b[0])*scale, v = c[1]-b[1];
    const angle = Math.atan2(x*v-y*u, x*u+y*v)*180/Math.PI;
    if (Math.abs(angle) >= 55 && Math.abs(angle) <= 115)
      candidates.push({point:b,offset:offsets[i]!,turn:angle > 0 ? 'turnLeft' : 'turnRight'});
  }
  return candidates.filter((step,i) => step.offset-(candidates[i-1]?.offset ?? -Infinity)>65 &&
    (candidates[i+1]?.offset ?? Infinity)-step.offset>65);
}
