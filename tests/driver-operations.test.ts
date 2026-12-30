import assert from 'node:assert/strict';
import test from 'node:test';
import { cashActivity, fuelCostMinor } from '../src/features/driver/cashActivity.ts';
import { reviewQueue } from '../src/services/geospatial/reviewQueue.ts';
import type { TripHistoryItem } from '../src/services/matching/tripHistory.ts';
import type { CatalogPoint } from '../src/services/geospatial/pointCatalog.ts';

test('cash overview counts each loaded trip once, never sums outstanding or disputed fares into cash', () => {
  const base = {createdAt:1, origin:'A', destination:'B'};
  const fare = {totalMinor:1234, currency:'MXN', distanceMeters:800, durationSeconds:90} as const;
  const items: TripHistoryItem[] = [
    {...base,id:'1',status:'COMPLETED',cash:{...fare,outcome:'cash_received'}},
    {...base,id:'2',status:'PAYMENT_PENDING',cash:{...fare,outcome:'pending'}},
    {...base,id:'3',status:'COMPLETED',cash:{...fare,outcome:'cash_problem',disputeId:'case'}},
    {...base,id:'4',status:'CANCELLED'},
  ];
  const summary = cashActivity([...items,items[0]!], 'cash_problem');
  assert.equal(summary.rows.length,1);
  assert.equal(summary.rows[0]?.cash?.disputeId,'case');
  assert.deepEqual(summary.totals,{cash_received:1234,pending:1234,cash_problem:1234});
  assert.equal(summary.meters,2400);
  assert.equal(summary.seconds,270);
  assert.equal(cashActivity(items,'all').rows.length,3);
});
test('fuel estimate accepts decimal comma and never guesses vehicle efficiency',()=>{
  assert.equal(fuelCostMinor(15000,'23.99','10,0'),3599);
  for (const bad of ['','0','-1','1e1','NaN','10.000']) assert.equal(fuelCostMinor(1000,'23.99',bad),undefined);
  assert.equal(fuelCostMinor(0,'23.99','10'),undefined);
});
test('review queue filters before pagination and warns without discarding proposals',()=>{
  const cafe:CatalogPoint={id:'1',name:'Café Luz',category:'cafe',address:'Centro',coordinate:[0,0]};
  const bank:CatalogPoint={...cafe,id:'2',name:'Banco',category:'bank'};
  const nearby:CatalogPoint={...cafe,id:'3',name:'Cafe Luz',coordinate:[0.0001,0]};
  const found = reviewQueue([bank,cafe],[nearby],'cafe',1);
  assert.match(found.rows[0]!.warning!,/Cafe Luz a 11 m/);
  const queue = reviewQueue([bank,cafe],[nearby],'',1);
  assert.equal(queue.count,2);
  assert.equal(queue.rows.length,1);
  assert.equal(queue.rows[0]!.warning,undefined);
  assert.equal(reviewQueue([cafe],[{...nearby,coordinate:[0.01,0]}],'',1).rows[0]!.warning,undefined);
});
