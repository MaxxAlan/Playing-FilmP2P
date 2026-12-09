import assert from 'node:assert/strict';
import { createGatewayMetrics } from './gateway-metrics.mjs';
import { setTimeout as sleep } from 'node:timers/promises';
const lines=[];
const metrics=createGatewayMetrics(2,1000,line=>lines.push(JSON.parse(line)));
try {
  metrics.request();metrics.request();metrics.request();metrics.busy();
  metrics.attempt(0,1);metrics.headers(0,12);metrics.retry(0);metrics.release(0,0);
  metrics.attempt(1,1);metrics.headers(1,8);metrics.finish(1,4096);metrics.release(1,0);
  metrics.attempt(0,1);metrics.headers(0,20);metrics.timeout(0,true);
  await sleep(1100);
  assert.equal(lines.length,1);const first=lines[0];
  assert.equal(first.requests,3);assert.equal(first.busy,1);assert.equal(first.completed,1);
  assert.equal(first.origins[0].attempts,2);assert.equal(first.origins[0].headerMsMean,16);assert.equal(first.origins[0].retries,1);assert.equal(first.origins[0].bodyTimeouts,1);assert.equal(first.origins[0].downstreamBlocked,1);assert.equal(first.origins[0].active,1);assert.equal(first.origins[1].bytes,4096);
  metrics.release(0,0);metrics.finish(0,128);await sleep(1000);
  const next=lines[1];assert.equal(next.requests,0);assert.equal(next.origins[0].activePeak,1);assert.equal(next.origins[0].active,0);assert.equal(next.origins[0].completed,1);assert.equal(next.origins[0].bytes,128);
  console.log('PASS: counters, timing, retry, timeout, byte totals and active carry-over');
} finally {metrics.close();}
