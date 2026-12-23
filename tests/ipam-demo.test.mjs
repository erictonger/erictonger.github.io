import test from 'node:test';
import assert from 'node:assert/strict';
import { plan } from '../src/demos/ipam.mjs';

const demand = {10:80,20:72,30:150,40:360,50:80,60:180};
const pool = '10.64.32.0/21';

test('The browser planner reproduces the six published S017 allocations', () => {
  const {rows,used,remaining} = plan(pool,demand,25);
  assert.deepEqual(rows.map(({vlan,subnet,hosts}) => [vlan,subnet,hosts]), [
    [40,'10.64.32.0/23',451], [30,'10.64.34.0/24',189], [60,'10.64.35.0/24',226],
    [10,'10.64.36.0/25',101], [20,'10.64.36.128/25',91], [50,'10.64.37.0/25',101],
  ]);
  assert.equal(used,1408);
  assert.equal(remaining,640);
});

test('Editing the demand can cross a subnet boundary or exceed the pool', () => {
  const result = plan(pool,{...demand,40:500},25);
  assert.equal(result.rows[0].subnet,'10.64.32.0/22');
  assert.equal(result.remaining,128);
  assert.throws(() => plan(pool,{...demand,40:4000},25),/容量不足/);
  assert.throws(() => plan('10.64.33.0/21',demand,25),/网络地址/);
});
