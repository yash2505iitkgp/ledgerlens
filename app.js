'use strict';
const labels={exact:'Exact match',constrained:'Constrained',refund:'Posted refund',review:'Needs review',unmatched:'Unmatched'};
const byId=id=>document.getElementById(id);
const put=(id,text)=>byId(id).textContent=text;
const fmt=n=>n.toLocaleString('en-US');
const money=(n,currency)=>new Intl.NumberFormat('en-US',{style:'currency',currency}).format(n/100);
function el(tag,value){const e=document.createElement(tag);if(value!==undefined)e.textContent=value;return e;}
let result,selected;
function drawDetail(){
  const d=byId('detail'), row=result.rows.find(r=>r.id===selected);d.replaceChildren();
  if(!row){d.append(el('p','There are no matching events in this view.'));return;}
  const badge=el('span',labels[row.status]);badge.className='status '+row.status;
  d.append(el('h3',row.id),badge,el('p',row.reason+'.'),el('p','Source reference: '+(row.ref||row.captureRef||'none')+' · hour '+row.hour));
  if(row.candidates.length)d.append(el('p','Candidate orders: '+row.candidates.join(', ')));
  if(row.orderId)d.append(el('p','Linked order: '+row.orderId));
  const entries=result.ledger.filter(item=>item.eventId===selected);
  d.append(el('strong','Journal entries'));
  if(!entries.length){d.append(el('p','No entries posted for this event.'));return;}
  const list=el('ul');list.className='ledger';
  for(const e of entries)list.append(el('li',(e.cents>0?'Debit  ':'Credit ') + e.account + ' · ' + money(Math.abs(e.cents),e.currency)));
  d.append(list);
}
function drawRows(){
  const filter=byId('filter').value, rows=result.rows.filter(r=>filter==='all'||r.status===filter), parent=byId('rows');
  if(!rows.some(r=>r.id===selected))selected=rows[0]?.id;
  const frag=document.createDocumentFragment();
  for(const r of rows){
    const tr=el('tr'), click=el('button',r.id), event=el('td'), status=el('td'), badge=el('span',labels[r.status]);
    tr.dataset.active=String(r.id===selected);tr.dataset.id=r.id;
    click.type='button';click.setAttribute('aria-pressed',String(r.id===selected));
    click.addEventListener('click',()=>{
      selected=r.id;
      for(const old of parent.querySelectorAll('[data-active=true]')){old.dataset.active='false';old.querySelector('button').setAttribute('aria-pressed','false');}
      tr.dataset.active='true';click.setAttribute('aria-pressed','true');drawDetail();
    });
    badge.className='status '+r.status;event.append(click);status.append(badge);tr.append(event,el('td',r.kind),el('td',money(r.cents,r.currency)),status,el('td',r.orderId||'—'));frag.append(tr);
  }
  if(!rows.length){const tr=el('tr'), td=el('td','No events with this status.');td.colSpan=5;td.className='empty';tr.append(td);frag.append(tr);}
  parent.replaceChildren(frag);parent.closest('.scroll').scrollTop=0;drawDetail();
}
function run(){
  const f=LedgerFixture.fixture(Number(byId('scenario').value));
  result=LedgerLens.reconcile(f.orders,f.events);selected=null;
  const count=(...states)=>result.rows.filter(r=>states.includes(r.status)).length;
  put('matched',fmt(count('exact','constrained'))+' / '+fmt(f.events.filter(r=>r.kind==='capture').length));
  put('review',fmt(count('review')));put('unmatched',fmt(count('unmatched')));put('balance',result.balanced?'Balanced':'Imbalanced');
  put('entries',fmt(result.ledger.length)+' posted entries · by currency');
  put('footer',fmt(f.orders.length)+' orders · '+fmt(f.events.length)+' processor events · '+fmt(result.openOrders.length)+' orders without posted captures · Offline demo. No real payment data.');
  drawRows();
}
byId('scenario').addEventListener('change',run);
byId('filter').addEventListener('change',drawRows);
run();
