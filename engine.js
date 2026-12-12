'use strict';
(function(root,factory){ if(typeof module==='object' && module.exports) module.exports=factory(); else root.LedgerLens=factory(); })(globalThis,()=>{
  const WINDOW = 72; // Hours; inclusive, and never before the order.
  function reconcile(orders, events) {
    const orderById=new Map(), eventIds=new Set();
    for (const o of orders) {
      if(!o.id || orderById.has(o.id) || !Number.isSafeInteger(o.cents) || o.cents<=0 || !Number.isFinite(o.hour) || !/^[A-Z]{3}$/.test(o.currency)) throw Error('Invalid or duplicate order');
      orderById.set(o.id,o);
    }
    for (const e of events) {
      if(!e.id || eventIds.has(e.id) || !Number.isSafeInteger(e.cents) || e.cents<=0 || !Number.isFinite(e.hour) || !/^[A-Z]{3}$/.test(e.currency) || !['capture','refund'].includes(e.kind)) throw Error('Invalid or duplicate event');
      eventIds.add(e.id);
    }
    const captures=events.filter(e=>e.kind==='capture'), refunds=events.filter(e=>e.kind==='refund');
    const rows=new Map(), used=new Set(), blocked=new Set(), links=new Map();
    const same=(o,e)=>o.cents===e.cents && o.currency===e.currency;
    const add=(e,status,orderId=null,reason='',candidates=[])=>rows.set(e.id,{...e,status,orderId,reason,candidates});
    const assign=(e,o,status,reason)=>{used.add(o.id); links.set(e.id,{e,o}); add(e,status,o.id,reason);};
    const claims=new Map();
    for(const e of captures.filter(e=>e.ref)){
      const o=orderById.get(e.ref);
      if(!o){add(e,'review',null,'Unknown explicit order reference'); continue;}
      const list=claims.get(o.id)||[]; list.push(e); claims.set(o.id,list);
    }
    for(const [id,list] of claims){
      const o=orderById.get(id), e=list[0];
      if(list.length!==1 || !same(o,e) || e.hour<o.hour) {
        blocked.add(id);
        for(const claim of list) add(claim,'review',null,list.length>1?'Conflicting explicit capture claims':'Explicit reference contradicts amount, currency or chronology',[id]);
      } else assign(e,o,'exact','Unique valid explicit order reference');
    }
    const options=new Map(), inbound=new Map();
    for(const e of captures.filter(e=>!e.ref)){
      const candidates=orders.filter(o=>!used.has(o.id)&&same(o,e)&&e.hour>=o.hour&&e.hour-o.hour<=WINDOW).sort((a,b)=>a.id.localeCompare(b.id));
      options.set(e.id,candidates);
      for(const o of candidates) inbound.set(o.id,(inbound.get(o.id)||0)+1);
    }
    // Resolve only mutually unique pairs on the original candidate graph; no greedy guesses.
    for(const e of captures.filter(e=>!e.ref)){
      const list=options.get(e.id);
      if(list.length===1 && inbound.get(list[0].id)===1 && !blocked.has(list[0].id)) assign(e,list[0],'constrained','Only eligible order; no competing capture');
      else add(e,list.length?'review':'unmatched',null,list.length?'Multiple claims, possible matches, or unresolved explicit evidence':'No eligible order in the 72-hour window',list.map(o=>o.id));
    }
    const groups=new Map();
    for(const e of refunds){
      const link=links.get(e.captureRef);
      if(!link || e.currency!==link.e.currency || e.hour<link.e.hour){
        add(e,'review',null,'Refund has no valid matched capture in the same currency'); continue;
      }
      const list=groups.get(e.captureRef)||[]; list.push(e); groups.set(e.captureRef,list);
    }
    for(const [ref,list] of groups) {
      const {e,o}=links.get(ref), total=list.reduce((s,r)=>s+BigInt(r.cents),0n);
      for(const refund of list)
        if(total>BigInt(e.cents)) add(refund,'review',null,'Combined refunds exceed capture; review the entire group',[o.id]);
        else add(refund,'refund',o.id,'Valid capture link within refund limit');
    }
    const orderedRows=events.map(e=>rows.get(e.id)), ledger=[];
    for(const r of orderedRows){
      if(!['exact','constrained','refund'].includes(r.status)) continue;
      const refund=r.kind==='refund', dr=refund?'sales_clearing':'processor_clearing', cr=refund?'processor_clearing':'sales_clearing';
      ledger.push({eventId:r.id,currency:r.currency,account:dr,cents:r.cents},{eventId:r.id,currency:r.currency,account:cr,cents:-r.cents});
    }
    const balances=new Map(); for(const entry of ledger) balances.set(entry.currency,(balances.get(entry.currency)||0n)+BigInt(entry.cents));
    return {rows:orderedRows,ledger,balanced:[...balances.values()].every(v=>v===0n),openOrders:orders.filter(o=>!used.has(o.id)).map(o=>o.id)};
  }
  return {reconcile,WINDOW};
});
