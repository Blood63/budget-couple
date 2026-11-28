'use strict';
/* v18 phase 3 : calculs purs des projets du couple (reste à vivre net, simulateurs). Testables sous Node. */
const _PP=typeof module!=='undefined'&&typeof window==='undefined'?require('./plan.js'):null;
const _FF=typeof module!=='undefined'&&typeof window==='undefined'?require('./finance.js'):null;
const pr2=x=>Math.round((+x||0)*100)/100,pc=x=>Math.round((+x||0)*100);
const pfn=(n)=>_PP&&_PP[n]?_PP[n]:(_FF&&_FF[n]?_FF[n]:(typeof window!=='undefined'?window[n]:undefined));
/* Charge annuelle active : provision lissée = montant / 12, répartie selon split (% personne 1). */
function annualShare(a){const y=Math.ceil(pc(a.amount)/12)/100,sp=Math.min(100,Math.max(0,a.split==null?50:+a.split));
  const p1=pr2(y*sp/100);return{monthly:y,p1,p2:pr2(y-p1)}}
function annualLoad(list){const t={monthly:0,p1:0,p2:0};
  (list||[]).forEach(a=>{const s=annualShare(a);t.monthly=pr2(t.monthly+s.monthly);t.p1=pr2(t.p1+s.p1);t.p2=pr2(t.p2+s.p2)});
  return t}
/* Mensualités des crédits encore dus. inFixed=true : déjà saisi en charges fixes, on ne le recompte pas (anti-doublon). */
function loanLoad(loans,cm,ratio){const st=pfn('loanStatus'),t={all:0,p1:0,p2:0,common:0,extra:0,extraP1:0,extraP2:0,items:[]};
  const r=Math.min(100,Math.max(0,+ratio||50));
  (loans||[]).forEach(l=>{if(typeof st!=='function')return;const S=st(l,cm);if(!S||S.done||S.error)return;
    const pay=pr2((+S.payment||0)+(+S.insurance||0));if(pay<=0)return;
    const own=l.owner==='p1'||l.owner==='p2'?l.owner:'common',counted=!!l.inFixed;
    let s1=own==='p1'?pay:own==='p2'?0:pr2(pay*r/100),s2=pr2(pay-s1);
    t.all=pr2(t.all+pay);t[own]=pr2((t[own]||0)+pay);
    if(!counted){t.extra=pr2(t.extra+pay);t.extraP1=pr2(t.extraP1+s1);t.extraP2=pr2(t.extraP2+s2)}
    t.items.push({id:l.id,label:l.label||'Crédit',pay,owner:own,inFixed:counted,p1:s1,p2:s2})});
  return t}
/* Ajouts au reste à vivre (provision annuelle + crédits non déjà comptés). */
function livingLoad(d,cm){const ann=annualLoad(d.annuals||[]),lo=loanLoad(d.loans||[],cm,d.ratio);
  return{annual:ann.monthly,annualP1:ann.p1,annualP2:ann.p2,loan:lo.extra,loanP1:lo.extraP1,loanP2:lo.extraP2,
    loanAll:lo.all,total:pr2(ann.monthly+lo.extra),p1:pr2(ann.p1+lo.extraP1),p2:pr2(ann.p2+lo.extraP2),loans:lo}}
/* Reste à vivre net : revenus − charges fixes − provision annuelle − crédits (hors déjà comptés) − épargne. */
function livingRest(rev,charges,saving,load,who){const extra=who==='p1'?load.p1:who==='p2'?load.p2:load.total;
  return pr2((+rev||0)-(+charges||0)-(+saving||0)-extra)}
/* Prochains prélèvements : charges fixes, échéances annuelles, mensualités de crédit encore dues. */
function upcomingDebits(d,today,n=8){const t=today instanceof Date?today:new Date(String(today)+'T12:00:00');
  const y=t.getFullYear(),mo=t.getMonth()+1,day=t.getDate(),cm=`${y}-${String(mo).padStart(2,'0')}`;
  const last=new Date(y,mo,0).getDate(),out=[],ncd=pfn('nextChargeInDays')||pfn('clampDay')&&null;
  const addDays=(Y,M,D)=>{const a=Date.UTC(y,mo-1,day),b=Date.UTC(Y,M-1,D);return Math.round((b-a)/864e5)};
  (d.fixed||[]).filter(f=>f.day).forEach(f=>{const q=typeof nextChargeInDays==='function'?nextChargeInDays(f.day,day,last)
    :(typeof pfn('nextChargeInDays')==='function'?pfn('nextChargeInDays')(f.day,day,last):null);
    if(!q)return;out.push({kind:'fixed',id:f.id,label:f.label||'Charge',amount:+f.amount||0,day:q.day,inDays:q.inDays})});
  (d.annuals||[]).forEach(a=>{const due=(pfn('annualNext')||(x=>null))(a,cm);if(!due)return;
    const[Y,M]=due.split('-').map(Number),dd=1,inD=addDays(Y,M,dd);
    if(inD>62)return;out.push({kind:'annual',id:a.id,label:a.label||'Charge annuelle',amount:+a.amount||0,day:dd,inDays:Math.max(0,inD),month:due})});
  (d.loans||[]).forEach(l=>{const S=typeof loanStatus==='function'?loanStatus(l,cm):pfn('loanStatus')(l,cm);
    if(!S||S.done||S.error)return;const nxt=(S.rows||[]).find(r=>r.month>=cm);if(!nxt)return;
    const[Y,M]=nxt.month.split('-').map(Number),dd=Math.min(last,+(l.day||1)),inD=addDays(Y,M,nxt.month===cm?Math.max(day,dd):dd);
    out.push({kind:'loan',id:l.id,label:l.label||'Crédit',amount:pr2((+S.payment||0)+(+S.insurance||0)),
      day:dd,inDays:Math.max(0,inD),month:nxt.month,inFixed:!!l.inFixed})});
  return out.sort((a,b)=>a.inDays-b.inDays||a.label.localeCompare(b.label,'fr')).slice(0,n)}
if(typeof module!=='undefined')module.exports={annualShare,annualLoad,loanLoad,livingLoad,livingRest,upcomingDebits,pr2};
