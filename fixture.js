'use strict';
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.LedgerFixture=factory();})(globalThis,()=>{
  function fixture(cohorts=1) {
    const orders=[],events=[],truth={};
    for(let i=0;i<cohorts;i++){
      const k=String(i+1).padStart(3,'0'), h=i*110, oid=x=>'O'+k+'-'+x, eid=x=>'E'+k+'-'+x;
      const order=(x,cents,hour=0,currency='USD')=>orders.push({id:oid(x),cents,hour:h+hour,currency});
      const event=(x,cents,hour,status,orderId=null,attrs={})=>{events.push({id:eid(x),kind:'capture',currency:'USD',cents,hour:h+hour,...attrs});truth[eid(x)]={status,orderId:orderId?oid(orderId):null};};
      order('A',2499); order('B',5900); order('C',1299); order('D',1299); order('E',8900); order('F',3700); order('G',3700,0,'EUR');
      event('01',2499,3,'exact','A',{ref:oid('A')});
      event('02',5900,5,'constrained','B');
      event('03',1299,8,'review');
      event('04',7000,7,'unmatched');
      event('05',1500,11,'refund','A',{kind:'refund',captureRef:eid('01')});
      event('06',4000,12,'review',null,{kind:'refund',captureRef:eid('02')});
      event('07',3000,13,'review',null,{kind:'refund',captureRef:eid('02')});
      event('08',8900,18,'review',null,{ref:oid('E')});
      event('09',8900,19,'review',null,{ref:oid('E')});
      event('10',3700,20,'constrained','F');
      event('11',3700,21,'exact','G',{ref:oid('G'),currency:'EUR'});
    }
    return {orders,events,truth};
  }
  return {fixture};
});
