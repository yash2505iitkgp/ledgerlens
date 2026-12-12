'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const {fixture}=require('./fixture'); const {reconcile}=require('./engine'); const {evaluate}=require('./evaluate');
const order=(id,hour=0,cents=100,currency='USD')=>({id,hour,cents,currency});
const cap=(id,hour=1,attrs={})=>({id,hour,cents:100,currency:'USD',kind:'capture',...attrs});
test('labeled cases: exact, constrained, ambiguous, unmatched, duplicate claims, refund and currency',()=>{
  const f=fixture(3), r=reconcile(f.orders,f.events);
  assert.equal(r.rows.length,33);
  for(const row of r.rows) assert.deepEqual({status:row.status,orderId:row.orderId},f.truth[row.id]);
});
test('balanced independently per currency and per event; review never posted',()=>{
  const f=fixture(), r=reconcile(f.orders,f.events);
  assert.equal(r.balanced,true);
  for(const row of r.rows) {
    const entries=r.ledger.filter(e=>e.eventId===row.id);
    if(['review','unmatched'].includes(row.status)) assert.equal(entries.length,0);
    else {assert.equal(entries.length,2);assert.equal(entries[0].cents+entries[1].cents,0);assert.equal(entries[0].currency,entries[1].currency);}
  }
});
test('72-hour boundary inclusive; pre-order, wrong currency and late captures excluded',()=>{
  assert.equal(reconcile([order('a')],[cap('a',72)]).rows[0].status,'constrained');
  for(const e of [cap('a',73),cap('b',-1),cap('c',1,{currency:'EUR'})]) assert.equal(reconcile([order('a')],[e]).rows[0].status,'unmatched');
});
test('conflicting amount on explicit reference is never silently rematched',()=>{
  const r=reconcile([order('a',0,200),order('b')],[cap('x',1,{ref:'a'})]);
  assert.deepEqual(r.openOrders,['a','b']); assert.equal(r.rows[0].status,'review');
});
test('two captures compete for one order: refuse both, irrespective of input ordering',()=>{
  const a=cap('x'), b=cap('y');
  for(const events of [[a,b],[b,a]]) assert.deepEqual(reconcile([order('a')],events).rows.map(r=>r.status),['review','review']);
});
test('blocked explicit matches remain visible to the constrained matcher',()=>{
  const r=reconcile([order('a')],[cap('x',1,{cents:99,ref:'a'}),cap('y')]);
  assert.deepEqual(r.rows.map(r=>r.status),['review','review']);
});
test('refunds equal to a capture allowed; one extra cent holds entire valid group',()=>{
  const refund=(id,cents)=>cap(id,2,{kind:'refund',captureRef:'c',cents});
  const c=cap('c',1,{ref:'a'});
  assert.deepEqual(reconcile([order('a')],[c,refund('r',40),refund('s',60)]).rows.map(r=>r.status),['exact','refund','refund']);
  assert.deepEqual(reconcile([order('a')],[c,refund('r',40),refund('s',61)]).rows.map(r=>r.status),['exact','review','review']);
});
test('orphan and chronologically impossible refunds reviewed',()=>{
  const c=cap('a',1,{ref:'o'}), early=cap('r',0,{kind:'refund',captureRef:'a'}), unknown=cap('s',3,{kind:'refund',captureRef:'missing'});
  assert.deepEqual(reconcile([order('o')],[c,early,unknown]).rows.map(r=>r.status),['exact','review','review']);
});
test('duplicate identifiers and noninteger minor units are rejected',()=>{
  assert.throws(()=>reconcile([order('a'),order('a')],[]),/duplicate/);
  assert.throws(()=>reconcile([order('a')],[cap('x'),cap('x')]),/duplicate/);
  assert.throws(()=>reconcile([order('a')],[cap('x',1,{cents:0.5})]),/Invalid/);
});
test('benchmark counts, precision and coverage have explicit denominators',()=>{
  const r=evaluate(100);
  assert.equal(r.correct,1100); assert.equal(r.events,1100); assert.equal(r.autoCapturePrecision,1);
  assert.equal(r.autoCaptureCoverage,4/8); assert.equal(r.ledgerEntries,1000);
});
