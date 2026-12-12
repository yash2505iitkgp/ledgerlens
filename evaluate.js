'use strict';
const {fixture}=require('./fixture'); const {reconcile}=require('./engine');
function evaluate(n=100){
  const {orders,events,truth}=fixture(n), result=reconcile(orders,events);
  const counts={orders:orders.length,events:events.length,exact:0,constrained:0,refund:0,review:0,unmatched:0,correct:0,correctAutoCaptures:0,ledgerEntries:result.ledger.length,balanced:result.balanced};
  for(const row of result.rows){
    counts[row.status]++;
    const expected=truth[row.id], correct=row.status===expected.status&&row.orderId===expected.orderId;
    if(correct) counts.correct++;
    if(correct && ['exact','constrained'].includes(row.status)) counts.correctAutoCaptures++;
  }
  const captureTotal=events.filter(e=>e.kind==='capture').length, auto=counts.exact+counts.constrained;
  return {...counts,captureTotal,autoCapturePrecision:auto?counts.correctAutoCaptures/auto:null,autoCaptureCoverage:captureTotal?auto/captureTotal:null};
}
if(require.main===module) console.log(JSON.stringify(evaluate(),null,2));
module.exports={evaluate};
