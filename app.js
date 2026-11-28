'use strict';
/* Budget Couple. Supabase = source de vérité ; localStorage = cache. Modèle, migrations et fusion : store.js */
const KEY='budget-couple-data',CFG='budget-couple-cfg',ME='budget-couple-me';
const blank=blankData,migrate=migrateData;
let D=migrate(JSON.parse(localStorage.getItem(KEY)||'{}'));
let SNAP=snapshot(D);
let me=localStorage.getItem(ME)||'';
let cfg=JSON.parse(localStorage.getItem(CFG)||'{}');
let tab='accueil',budgetSeg='fixes',animate=true;
const $=s=>document.querySelector(s),uid=()=>Math.random().toString(36).slice(2,10);
/* Arrondi au centime avant affichage : mêmes chiffres partout (B12) */
const eur=n=>roundCents(n).toLocaleString('fr-FR',{style:'currency',currency:'EUR'});
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const N=k=>k==='p1'?D.names.p1:k==='p2'?D.names.p2:'Commun';
const COL={p1:'var(--p1)',p2:'var(--p2)',common:'var(--com)'};
const curMonth=(d=new Date())=>localMonth(d);
const monthLabel=m=>new Date(m+'-01T12:00').toLocaleDateString('fr-FR',{month:'long',year:'numeric'});
const num=v=>parseFloat(String(v??'').replace(/\s/g,'').replace(',','.'))||0;
const fd=f=>Object.fromEntries(new FormData(f));
const r2=x=>Math.round(x*100)/100;
function persist(){const j=JSON.stringify(D);if(typeof persistSafe==='function')persistSafe(j);else localStorage.setItem(KEY,j)}
function adoptLocal(d){D=d;SNAP=snapshot(D);render()}
/* v18 : horodatage monotone (nextTs) et purge des suppressions de plus de 365 jours */
function save(push=true){const now=Date.now();purgeTombstones(D,now);
  stamp(D,SNAP,nextTs(D,now),me);SNAP=snapshot(D);persist();animate=false;render();if(push)pushRemote()}
function adopt(d){const ui=D.miscMonth;D=d;if(ui)D.miscMonth=ui;SNAP=snapshot(D);persist()}
function del(list,id){const val=list==='valuations'&&D.valuations.find(x=>x.id===id);if(list==='insurances'&&typeof insDocDelete==='function')insDocDelete(id);D[list]=D[list].filter(x=>x.id!==id);if(list==='placements'){D.valuations=D.valuations.filter(x=>x.pid!==id);D.movements=D.movements.filter(x=>x.pid!==id)}if(list==='accounts'){D.fixed.forEach(f=>{if(f.account===id)f.account=null});D.incomes.forEach(i=>{if(i.account===id)i.account=null});['fromAccount','toAccount'].forEach(k=>{if(D.transfer[k]===id)D.transfer={...D.transfer,[k]:null}})}save();if(val)placSheet(val.pid);else closeSheet();toast('Supprimé')}
const ownerOpts=(sel,withCommon=true)=>['p1','p2',...(withCommon?['common']:[])].map(k=>`<option value="${k}" ${k===sel?'selected':''}>${esc(N(k))}</option>`).join('');
function on(sel,ev,fn){const e=$(sel);if(e)e.addEventListener(ev,fn)}
const haptic=()=>{try{navigator.vibrate&&navigator.vibrate(8)}catch{}};
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
/* ---------- Icônes SVG ---------- */
const P={
 shield:'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z', chart:'M3 3v18h18 M7 16v-4 M12 16V8 M17 16v-7', chev:'M9 18l6-6-6-6', file:'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6',
 wallet:'M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2 M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4',
 home:'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
 piggy:'M19 10c1 .6 1.5 1.3 1.5 2H22v3h-1.8a7 7 0 0 1-2.2 2.4V20h-3v-1.4a8 8 0 0 1-4 0V20H8v-2.6A6.5 6.5 0 0 1 11 6h3l4-2v4.6z M15.5 10.5h.01',
 target:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12z M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
 trend:'M22 7 13.5 15.5 8.5 10.5 2 17 M16 7h6v6',
 settings:'M4 21v-7 M4 10V3 M12 21v-9 M12 8V3 M20 21v-5 M20 12V3 M1 14h6 M9 8h6 M17 16h6',
 calc:'M6 2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z M8 6h8 M8 11h.01 M12 11h.01 M16 11h.01 M8 15h.01 M12 15h.01 M16 15h.01 M8 19h8', info:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 16v-4 M12 8h.01', check:'M20 6 9 17l-5-5', bulb:'M9 18h6 M10 22h4 M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z',
 plus:'M12 5v14 M5 12h14', x:'M18 6 6 18 M6 6l12 12', edit:'M12 20h9 M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
 trash:'M3 6h18 M8 6V4h8v2 M19 6l-1 14H6L5 6', share:'M4 12v8h16v-8 M16 6l-4-4-4 4 M12 2v13', copy:'M8 8h12v12H8z M4 16V4h12',
 link:'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1 M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1',
 cart:'M3 3h2l2.4 12.4a2 2 0 0 0 2 1.6h8.2a2 2 0 0 0 2-1.6L21 7H6 M9 21h.01 M18 21h.01',
 repeat:'M17 2l4 4-4 4 M3 11V9a4 4 0 0 1 4-4h14 M7 22l-4-4 4-4 M21 13v2a4 4 0 0 1-4 4H3',
 swap:'M7 16V4 M3 8l4-4 4 4 M17 8v12 M21 16l-4 4-4-4', alert:'M12 9v4 M12 17h.01 M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
 search:'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z M21 21l-4.3-4.3', home2:'M3 10.5 12 3l9 7.5', grid:'M3 3h7v7H3z M14 3h7v7h-7z M14 14h7v7h-7z M3 14h7v7H3z',
 cloud:'M17.5 19H9a7 7 0 1 1 6.7-9h1.8a4.5 4.5 0 1 1 0 9z', down:'M12 5v14 M19 12l-7 7-7-7', calendar:'M3 5h18v16H3z M3 10h18 M8 3v4 M16 3v4'
};
const ic=(n,s=20)=>`<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[n]}"/></svg>`;
/* ---------- Petits composants ---------- */
const money=(v,cls='')=>`<span class="num ${cls}" data-v="${r2(v)}">${eur(v)}</span>`;
const bar=(p,cls='')=>`<div class="bar ${cls}" role="progressbar" aria-label="Progression" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(Math.max(0,Math.min(100,p)))}"><i data-w="${Math.max(0,Math.min(100,p))}" style="width:${animate&&!reduced()?0:Math.max(0,Math.min(100,p))}%"></i></div>`;
const empty=(icon,t)=>`<div class="empty">${ic(icon,28)}<p>${t}</p></div>`;
const sec=(title,action='')=>`<div class="sec"><h2>${title}</h2>${action}</div>`;
const addBtn=(id,label='Ajouter')=>`<button class="chip-btn" id="${id}">${ic('plus',16)}${label}</button>`;
const splitBar=s=>`<div class="split"><i style="width:${s}%;background:var(--p1)"></i><i style="width:${100-s}%;background:var(--p2)"></i></div>`;
/* ---------- Calculs revenus / charges ---------- */
let revMonth=curMonth();
const share=(k,s)=>k==='p1'?s/100:1-s/100;
const incomeOf=(k,m)=>D.incomes.filter(i=>i.person===k&&(i.recurring||i.month===m)).reduce((s,i)=>s+i.amount,0);
/* Parts des charges au centime ; la part 2 complète le total arrondi (somme exacte, B12) */
const chargesOf=k=>{const t=D.fixed.reduce((s,f)=>s+(+f.amount||0),0),
    a=D.fixed.reduce((s,f)=>s+f.amount*share('p1',f.split),0);
  return splitCents(t,a)[k==='p1'?'p1':'p2']};
const savingOf=(k,m)=>{const e=D.months.find(x=>x.month===m);return e?(k==='p1'?e.a:e.b):0};
const miscOf=(k,m)=>D.misc.filter(x=>x.date.startsWith(m)).reduce((s,x)=>{const w=x.for||x.payer;return s+x.amount*(w==='common'?share(k,D.ratio):w===k?1:0)},0);
function summary(k,m){const rev=incomeOf(k,m),ch=chargesOf(k),ep=savingOf(k,m),mi=miscOf(k,m);return{rev,ch,ep,mi,rest:rev-ch-ep,pct:rev?ep/rev*100:0}}
/* ---------- Onglet Revenus ---------- */
function vRevenus(){
  const m=revMonth,{a,b,c}=typeof coupleSummary==='function'?coupleSummary(m):(function(){const a=summary('p1',m),b=summary('p2',m),c={rev:a.rev+b.rev,ch:a.ch+b.ch,ep:a.ep+b.ep,mi:a.mi+b.mi};c.rest=c.rev-c.ch-c.ep;c.pct=c.rev?c.ep/c.rev*100:0;return{a,b,c}})();
  const person=(k,s)=>`<div class="card pcard" style="--pc:${COL[k]}"><div class="pname"><span class="dot"></span>${esc(N(k))}</div>
    <div class="kv"><span>Revenus</span>${money(s.rev)}</div><div class="kv"><span>Charges</span>${money(-s.ch,'neg')}</div>
    ${s.ann?`<div class="kv"><span>Provision annuelle</span>${money(-s.ann,'neg')}</div>`:''}
    ${s.loan?`<div class="kv"><span>Crédits</span>${money(-s.loan,'neg')}</div>`:''}
    <div class="kv"><span>Épargne</span>${money(-s.ep,'acc')}</div>
    <div class="kv big"><span>Reste à vivre</span>${money(s.rest,s.rest<0?'neg':'')}</div>${bar(s.pct*2,'thin')}<div class="mut">${s.pct.toFixed(0)} % épargné</div>${typeof ravLines==='function'?ravLines(s):''}</div>`;
  const lines=k=>{const L=D.incomes.filter(i=>i.person===k&&(i.recurring||i.month===m));return L.map(i=>`<button class="item" data-edit-income="${esc(i.id)}"><span class="avatar" style="--pc:${COL[k]}">${ic(i.recurring?'repeat':'calendar',16)}</span>
    <span class="grow"><b>${esc(i.label)}</b><small>${esc(N(k))} · ${i.recurring?'Chaque mois':'Ponctuel · '+monthLabel(i.month)}</small></span>${money(i.amount,'pos')}</button>`).join('')};
  return `<div class="monthbar"><input type="month" id="revMonth" value="${m}" aria-label="Mois"></div>
  <div class="card hero"><small>Reste à vivre du couple · ${monthLabel(m)}</small><div class="hero-n">${money(c.rest,c.rest<0?'neg':'')}</div>
   <div class="hero-grid"><div><small>Revenus</small>${money(c.rev)}</div><div><small>Charges</small>${money(c.ch)}</div><div><small>Épargne</small>${money(c.ep)}</div><div><small>Taux d’épargne</small><span class="num">${c.pct.toFixed(0)} %</span></div></div>
   ${typeof ravHeroDetail==='function'?ravHeroDetail(c):''}
   ${c.mi?`<p class="mut">Dont déjà dépensé en dépenses diverses : ${eur(c.mi)} · reste ${eur(c.rest-c.mi)}</p>`:''}</div>
  <div class="two">${person('p1',a)}${person('p2',b)}</div>
  ${sec('Revenus du mois',addBtn('addIncome'))}<div class="list">${lines('p1')+lines('p2')||empty('wallet','Ajoute vos salaires, primes et autres revenus.')}</div>
  ${taxCard()}`;
}
function incomeSheet(id){const i=D.incomes.find(x=>x.id===id)||{person:'p1',type:'salaire',recurring:true,month:revMonth};
  openSheet(id?'Modifier le revenu':'Nouveau revenu',`<form id="fIncome">
   <div class="seg seg-sm" role="radiogroup">${['p1','p2'].map(k=>`<label><input type="radio" name="person" value="${k}" ${i.person===k?'checked':''}><span>${esc(N(k))}</span></label>`).join('')}</div>
   <label>Type<select name="type">${[['salaire','Salaire'],['prime','Prime'],['autre','Autre']].map(([v,l])=>`<option value="${v}" ${i.type===v?'selected':''}>${l}</option>`).join('')}</select></label>
   <label>Libellé<input name="label" value="${esc(i.label||'')}" placeholder="ex. Salaire net" required></label>
   <div class="f2"><label>Montant mensuel (€)<input name="amount" inputmode="decimal" value="${i.amount??''}" required></label><label>Jour de réception<input name="day" type="number" min="1" max="31" value="${i.day||''}" placeholder="1"></label></div>
   ${D.accounts.length?`<label>Reçu sur<select name="account">${accOpts(i.account||accOfOwner(D,i.person))}</select></label>`:''}
   <div class="seg seg-sm">${[['1','Récurrent'],['0','Ponctuel']].map(([v,l])=>`<label><input type="radio" name="recurring" value="${v}" ${(i.recurring?'1':'0')===v?'checked':''}><span>${l}</span></label>`).join('')}</div>
   <label id="incMonthL" ${i.recurring?'hidden':''}>Mois concerné<input type="month" name="month" value="${i.month||revMonth}"></label>
   <button class="btn">Enregistrer</button>${id?`<button type="button" class="btn danger" data-del="incomes|${id}">${ic('trash',16)} Supprimer</button>`:''}</form>`,()=>{
    $('#fIncome').addEventListener('change',e=>{if(e.target.name==='recurring')$('#incMonthL').hidden=e.target.value==='1'});
    $('#fIncome').addEventListener('submit',e=>{e.preventDefault();const f=fd(e.target),o={id:id||uid(),person:f.person,type:f.type,label:f.label,amount:num(f.amount),recurring:f.recurring==='1',month:f.recurring==='1'?null:f.month,day:Math.min(31,parseInt(f.day)||0)||null,account:f.account||accOfOwner(D,f.person)||null};
      if(id)Object.assign(i,o);else D.incomes.push(o);closeSheet();save();toast('Enregistré')})})}
/* ---------- Onglet Budget (charges fixes + dépenses diverses) ---------- */
function vBudget(){const S=[['revenus','Revenus'],['fixes','Charges'],['diverses','Dépenses'],['comptes','Comptes']],i=Math.max(0,S.findIndex(s=>s[0]===budgetSeg));
  return `<div class="seg seg4" role="tablist" aria-label="Sections du budget">${S.map(([v,l])=>`<button role="tab" aria-selected="${budgetSeg===v}" data-seg="${v}" class="${budgetSeg===v?'on':''}">${l}</button>`).join('')}<span class="seg-ind" style="transform:translateX(${i*100}%)"></span></div>`+
   (budgetSeg==='revenus'?vRevenus():budgetSeg==='fixes'?vFixes():budgetSeg==='comptes'?vComptes():vDiverses());
}
let fixF={q:'',cat:''};
function vFixes(){
  const total=D.fixed.reduce((s,f)=>s+f.amount,0),c1=chargesOf('p1'),c2=chargesOf('p2'),t=D.transfer,to=t.from==='p1'?'p2':'p1',q=fixF.q.toLowerCase();
  const L=[...D.fixed].filter(f=>(!fixF.cat||f.category===fixF.cat)&&(!q||f.label.toLowerCase().includes(q))).sort((a,b)=>(a.day||99)-(b.day||99));
  return `<div class="card hero"><small>Charges fixes mensuelles</small><div class="hero-n">${money(total)}</div>
   <div class="two-k"><div style="--pc:var(--p1)"><small><span class="dot"></span>${esc(D.names.p1)}</small>${money(c1)}</div><div style="--pc:var(--p2)"><small><span class="dot"></span>${esc(D.names.p2)}</small>${money(c2)}</div></div>
   ${splitBar(total?c1/total*100:50)}</div>
  ${total?`<div class="card"><h2>Répartition par catégorie</h2>${donut(catBreakdown('fixed',D.fixed),total,'par mois')}</div>`:''}
  <button class="card item transfer" id="editTransfer"><span class="avatar">${ic('swap',18)}</span><span class="grow"><b>${esc(t.label||'Virement')}</b>
   <small>${t.amount?`${esc(N(t.from))} → ${esc(N(to))} chaque mois`:'Aucun virement entre vous · toucher pour configurer'}</small></span>${t.amount?money(t.amount):''}</button>
  ${sec('Charges',addBtn('addFixed'))}
  ${D.fixed.length>3?`<div class="filters" role="search"><label class="search">${ic('search',16)}<input type="search" id="fixQ" placeholder="Rechercher une charge" value="${esc(fixF.q)}" aria-label="Rechercher une charge"></label>
   <select id="fixCat" aria-label="Filtrer par catégorie"><option value="">Toutes catégories</option>${catOpts('fixed',fixF.cat)}</select></div>`:''}
  <div class="list">${L.map(f=>`<button class="item" data-edit-fixed="${esc(f.id)}" aria-label="${esc(f.label)}, ${eur(f.amount)}, le ${f.day||'?'}"><span class="day" style="box-shadow:inset 3px 0 0 ${catColor('fixed',f.category)}">${f.day||'—'}</span>
   <span class="grow"><b>${esc(f.label)}</b><small>${catName('fixed',f.category)} · ${esc(paidName(f.paidBy))} · ${esc(D.names.p1)} ${f.split} % / ${esc(D.names.p2)} ${100-f.split} %</small>${splitBar(f.split)}</span>${money(f.amount)}</button>`).join('')||empty('home',D.fixed.length?'Aucune charge ne correspond.':'Aucune charge fixe pour l’instant.')}</div>${H15('fixes')}`;
}
function fixedSheet(id){const f=D.fixed.find(x=>x.id===id)||{split:D.ratio,category:'logement',paidBy:'joint'};
  openSheet(id?'Modifier la charge':'Nouvelle charge',`<form id="fFixed">
   <label>Libellé<input name="label" value="${esc(f.label||'')}" placeholder="ex. Loyer" required></label>
   <div class="f2"><label>Montant (€)<input name="amount" inputmode="decimal" value="${f.amount??''}" required></label>
   <label>Jour de prélèvement<input name="day" type="number" min="1" max="31" value="${f.day||''}" placeholder="1"></label></div>
   <div class="f2"><label>Catégorie<select name="category">${catOpts('fixed',f.category)}</select></label>${D.accounts.length?`<label>Prélevé sur<select name="account">${accOpts(f.account||accOfOwner(D,f.paidBy||'joint'))}</select></label>`:`<label>Prélevé sur<select name="paidBy">${paidOpts().map(([v,l])=>`<option value="${v}" ${f.paidBy===v?'selected':''}>${esc(l)}</option>`).join('')}</select></label>`}</div>
   <label for="splitR">Qui paie ? (part de chacun)</label><div class="range-l" aria-hidden="true"><span style="color:var(--p1)">${esc(D.names.p1)} <b id="sp1">${f.split}</b> %</span><span style="color:var(--p2)"><b id="sp2">${100-f.split}</b> % ${esc(D.names.p2)}</span></div>
    <input id="splitR" type="range" name="split" min="0" max="100" step="5" value="${f.split}" class="range" style="--v:${f.split}%" aria-valuetext="${esc(D.names.p1)} ${f.split} %, ${esc(D.names.p2)} ${100-f.split} %">
   <div class="presets">${[100,70,50,30,0].map(v=>`<button type="button" data-preset="${v}">${v}/${100-v}</button>`).join('')}<button type="button" data-preset="${D.ratio}">Réglage</button></div>
   <button class="btn">Enregistrer</button>${id?`<button type="button" class="btn danger" data-del="fixed|${id}">${ic('trash',16)} Supprimer</button>`:''}</form>`,()=>{
   const R=$('#fFixed [name=split]'),upd=()=>{R.style.setProperty('--v',R.value+'%');$('#sp1').textContent=R.value;$('#sp2').textContent=100-R.value;R.setAttribute('aria-valuetext',`${D.names.p1} ${R.value} %, ${D.names.p2} ${100-R.value} %`)};
   R.addEventListener('input',upd);document.querySelectorAll('[data-preset]').forEach(b=>b.onclick=()=>{haptic();R.value=b.dataset.preset;upd()});
   $('#fFixed').addEventListener('submit',e=>{e.preventDefault();const v=fd(e.target),s=Math.max(0,Math.min(100,parseInt(v.split)));
    const o={id:id||uid(),label:v.label,amount:num(v.amount),day:Math.min(31,parseInt(v.day)||0),split:s,payer:s>=100?'p1':s<=0?'p2':'common',category:v.category,paidBy:v.account?accPaidBy(v.account):v.paidBy,account:v.account||accOfOwner(D,v.paidBy)||null};
    if(id)Object.assign(f,o);else D.fixed.push(o);closeSheet();save();toast('Enregistré')})})}
function transferSheet(){const t=D.transfer;openSheet('Virement entre vous',`<form id="fTransfer">
   <label>Libellé<input name="label" value="${esc(t.label)}"></label>
   <div class="f2"><label>De<select name="from">${ownerOpts(t.from,false)}</select></label><label>Montant (€)<input name="amount" inputmode="decimal" value="${t.amount||''}" placeholder="0"></label></div>
   ${D.accounts.length?`<div class="f2"><label>Depuis le compte<select name="fromAccount">${accOpts(transferAcc().from)}</select></label><label>Vers le compte<select name="toAccount">${accOpts(transferAcc().to)}</select></label></div>`:''}
   <label>Jour du virement<input name="day" type="number" min="1" max="31" value="${t.day||''}" placeholder="1"></label>
   <p class="mut">Indique le virement mensuel de l’un vers l’autre (ex. part du loyer). Il est pris en compte dans l’équilibre et dans la prévision des comptes.</p><button class="btn">Enregistrer</button></form>`,()=>
   $('#fTransfer').addEventListener('submit',e=>{e.preventDefault();const f=fd(e.target);D.transfer={label:f.label,from:f.from,amount:num(f.amount),day:Math.min(31,parseInt(f.day)||0)||null,fromAccount:f.fromAccount||null,toAccount:f.toAccount||null};closeSheet();save();toast('Enregistré')}))}
let miscF={q:'',cat:'',who:'',sort:'date',source:''},homeMoreOpen=(()=>{try{return sessionStorage.getItem('budget-couple-more')==='1'}catch{return false}})();
document.addEventListener('toggle',e=>{if(e.target.id==='homeMore'){homeMoreOpen=e.target.open;try{sessionStorage.setItem('budget-couple-more',homeMoreOpen?'1':'0')}catch{}}},true);
function miscFiltered(all){const q=miscF.q.trim().toLowerCase();
  let L=all.filter(x=>(!miscF.cat||x.category===miscF.cat)&&(!miscF.who||x.paidBy===miscF.who)&&(!miscF.source||(miscF.source==='import'?x.source==='import':x.source!=='import'))&&(!q||`${x.label||''} ${catName('misc',x.category)} ${paidName(x.paidBy)}`.toLowerCase().includes(q)));
  if(miscF.sort==='amount')L.sort((a,b)=>b.amount-a.amount||b.date.localeCompare(a.date));else if(miscF.sort==='cat')L.sort((a,b)=>catName('misc',a.category).localeCompare(catName('misc',b.category),'fr')||b.date.localeCompare(a.date));else L.sort((a,b)=>b.date.localeCompare(a.date)||b.amount-a.amount);return L}
function vDiverses(){
  const m=D.miscMonth||curMonth(),b=D.budget[m]||0,all=D.misc.filter(x=>x.date.startsWith(m)),L=miscFiltered(all);
  const spent=all.reduce((s,x)=>s+x.amount,0),fsum=L.reduce((s,x)=>s+x.amount,0),cats=catBreakdown('misc',all).sort((a,c)=>c.v-a.v),top=cats[0];
  const [yy,mm]=m.split('-').map(Number),dimM=new Date(yy,mm,0).getDate(),isCur=m===curMonth(),elapsed=isCur?new Date().getDate():dimM,avgDay=elapsed?spent/elapsed:0,pacing=safeToSpend({budget:b,spent,day:elapsed,daysInMonth:dimM}).projection;
  const active=miscF.q||miscF.cat||miscF.who||miscF.source||miscF.sort!=='date',byDay={};L.forEach(x=>{(byDay[x.date]??=[]).push(x)});
  const catChips=[...new Set(all.map(x=>x.category||'autre'))].map(k=>({k,n:catName('misc',k),v:all.filter(x=>(x.category||'autre')===k).reduce((s,x)=>s+x.amount,0),n2:all.filter(x=>(x.category||'autre')===k).length})).sort((a,c)=>c.v-a.v);
  return `<div class="monthbar"><input type="month" id="miscMonth" value="${m}" aria-label="Mois affiché"></div>
  <section class="card hero expense-summary" aria-labelledby="expSumH"><small id="expSumH">Dépenses diverses · ${monthLabel(m)}</small><div class="hero-n">${money(spent)}</div>
   <div class="hero-grid"><div><small>Budget restant</small>${money(b-spent,b-spent<0?'neg':'')}${b?`<small>sur ${eur(b)}</small>`:'<small>aucun budget défini</small>'}</div>
   <div><small>Opérations</small><b>${all.length}</b><small>${eur(all.length?spent/all.length:0)} en moyenne</small></div>
   <div><small>Rythme</small><b>${eur(avgDay)}/jour</b><small>projection du mois : ${eur(pacing)}</small></div>
   <div><small>Catégorie principale</small><b>${top?esc(top.name):'—'}</b><small>${top?eur(top.v)+' · '+(spent?(top.v/spent*100).toFixed(0):0)+' %':''}</small></div></div>
   ${b?bar(spent/b*100,spent>b?'over':''):''}
   ${b&&pacing>b?`<p class="warn-t">${ic('alert',14)} Au rythme actuel, le mois finirait vers ${eur(pacing)}, au-dessus du budget de ${eur(b)}.</p>`:''}
   <label class="budget-edit"><span>Budget du mois (€)</span><input id="budgetIn" inputmode="decimal" value="${b||''}" placeholder="Définir un budget" aria-label="Budget du mois en euros"></label></section>
  <div class="f2 expense-actions"><button class="btn" id="quickAdd">${ic('plus',18)} Ajouter une dépense</button><button class="btn ghost" id="impStmt">${ic('file',18)} Importer un relevé</button></div>
  ${catCapsCard(m,elapsed,dimM)}
  ${spent?`<div class="card"><h2>Où part l’argent ?</h2>${donut(cats,spent,'ce mois')}<div class="cat-bars">${cats.slice(0,4).map(c=>`<button type="button" data-misc-cat="${c.key}"><span><i style="background:${c.col}"></i>${esc(c.name)}</span><b>${eur(c.v)}</b><span class="mini-bar"><i style="width:${(c.v/spent*100).toFixed(0)}%;background:${c.col}"></i></span></button>`).join('')}</div></div>`:''}
  ${sec('Liste des dépenses',L.length?`<button class="link" id="expMisc">Exporter la sélection</button>`:'')}
  ${all.length?`<div class="filters expense-filters" role="search" aria-label="Filtrer les dépenses"><label class="search">${ic('search',16)}<input type="search" id="miscQ" placeholder="Rechercher un libellé, une catégorie…" value="${esc(miscF.q)}" aria-label="Rechercher une dépense"></label>
   <div class="cat-chips" aria-label="Filtres rapides par catégorie"><button type="button" data-misc-cat="" class="${!miscF.cat?'sel':''}" aria-pressed="${!miscF.cat}">Toutes · ${eur(spent)}</button>${catChips.map(c=>`<button type="button" data-misc-cat="${c.k}" class="${miscF.cat===c.k?'sel':''}" aria-pressed="${miscF.cat===c.k}">${esc(c.n)} · ${eur(c.v)}</button>`).join('')}</div>
   <div class="f3"><label>Catégorie<select id="miscCat" aria-label="Filtrer par catégorie"><option value="">Toutes catégories</option>${catOpts('misc',miscF.cat)}</select></label>
   <label>Payé par<select id="miscWho" aria-label="Filtrer par payeur"><option value="">Tous</option>${paidOpts().map(([v,l])=>`<option value="${v}" ${miscF.who===v?'selected':''}>${esc(l)}</option>`).join('')}</select></label>
   <label>Origine<select id="miscSource" aria-label="Filtrer par origine"><option value="">Toutes</option><option value="manuel" ${miscF.source==='manuel'?'selected':''}>Saisie manuelle</option><option value="import" ${miscF.source==='import'?'selected':''}>Relevé importé</option></select></label></div>
   <label>Tri<select id="miscSort" aria-label="Trier les dépenses"><option value="date" ${miscF.sort==='date'?'selected':''}>Date récente</option><option value="amount" ${miscF.sort==='amount'?'selected':''}>Montant décroissant</option><option value="cat" ${miscF.sort==='cat'?'selected':''}>Catégorie</option></select></label>
   <p class="mut" aria-live="polite">${L.length} dépense(s) affichée(s) · ${eur(fsum)}${active?` · <button type="button" class="link" id="miscReset">Réinitialiser les filtres</button>`:''}</p></div>`:'<p class="mut">Aucune dépense ce mois-ci. Ajoutez-en une ou importez un relevé.</p>'}
  <div class="expense-list">${Object.entries(byDay).map(([date,X])=>`<section class="day-group" aria-label="${frDate(date)}"><h3><span>${new Date(date+'T12:00').toLocaleDateString('fr-FR',{weekday:'short',day:'numeric',month:'short'})}</span><span>${eur(X.reduce((s,x)=>s+x.amount,0))} · ${X.length} op.</span></h3>
   <div class="list">${X.map(x=>`<div class="item expense-item"><span class="avatar" style="--pc:${catColor('misc',x.category)}">${ic('cart',16)}</span>
   <button class="grow plain" data-edit-misc="${esc(x.id)}" aria-label="Modifier ${esc(x.label||catName('misc',x.category))}, ${eur(x.amount)}"><b>${esc(x.label||catName('misc',x.category))}</b><small>${catName('misc',x.category)} · ${esc(paidName(x.paidBy))}${x.for&&x.for!=='common'?' · pour '+esc(N(x.for)):''}${x.source==='import'?' · relevé':''}</small></button>${money(x.amount)}
   <button class="icon-btn expense-del" data-del-misc="${esc(x.id)}" aria-label="Supprimer ${esc(x.label||'la dépense')}">${ic('trash',18)}</button></div>`).join('')}</div></section>`).join('')||empty('cart',all.length?'Aucune dépense ne correspond aux filtres.':'Aucune dépense ce mois-ci.')}</div>${H15('diverses')}`;
}
function miscSheet(id){const m=D.miscMonth||curMonth(),ex=id&&D.misc.find(x=>x.id===id),last=ex||D.misc[D.misc.length-1]||{};
  openSheet(ex?'Modifier la dépense':'Dépense rapide',`<form id="fMisc">
   <label class="amount-l">Montant<input name="amount" inputmode="decimal" placeholder="0,00 €" required autocomplete="off" class="amount-in" value="${ex?String(ex.amount).replace('.',','):''}"></label>
   ${chips('category',CAT_MISC.map(([k,n])=>[k,n,catColor('misc',k)]),last.category||'courses','Catégorie')}
   ${chips('paidBy',paidOpts(),ex?ex.paidBy:(me||'joint'),'Payé par')}
   ${chips('for',forOpts(),ex?(ex.for||'common'):'common','Pour')}
   <div class="f2"><label>Libellé (optionnel)<input name="label" placeholder="ex. Marché" value="${ex?esc(ex.label||''):''}"></label><label>Date<input type="date" name="date" value="${ex?ex.date:m===curMonth()?todayIso():m+'-01'}" required></label></div>
   ${ex&&ex.source==='import'?`<p class="mut">Importée depuis un relevé (${esc(accName(ex.account))}).</p>`:''}${ex?`<button type="button" class="btn ghost" id="dupMisc">Dupliquer (date du jour)</button>`:''}<button class="btn">${ex?'Enregistrer':'Ajouter'}</button>${ex?`<button type="button" class="btn danger" data-del-misc="${esc(ex.id)}">${ic('trash',16)} Supprimer</button>`:''}</form>`,()=>{setTimeout(()=>$('#fMisc .amount-in')?.focus(),50);
   $('#fMisc').addEventListener('submit',e=>{e.preventDefault();const f=fd(e.target),a=num(f.amount);if(!a){$('#fMisc .amount-in').focus();return}
    const o={date:f.date,label:f.label.trim(),amount:a,category:f.category,paidBy:f.paidBy,for:f.for,payer:f.for==='common'?'common':f.for};if(ex){Object.assign(ex,o);closeSheet();save();return toast('Dépense modifiée')}D.misc.push({id:uid(),...o});
    if(!D.miscMonth||!f.date.startsWith(D.miscMonth))D.miscMonth=f.date.slice(0,7);closeSheet();save();toast(`Dépense de ${eur(a)} ajoutée`)})});
   on('#dupMisc','click',()=>{if(!ex)return;const o={...ex,id:uid(),date:todayIso()};delete o.hash;delete o.importId;o.source='manuel';D.misc.push(o);closeSheet();save();toastUndo('Dépense dupliquée',()=>{D.misc=D.misc.filter(x=>x.id!==o.id);save()})})}
 /* ---------- Onglet Épargne ---------- */
const gName=id=>(D.goals.find(g=>g.id===id)||{name:'?'}).name;
function allocHtml(r,k){if(!r)return'';const e=Object.entries(r.alloc).filter(([,v])=>v>0);
  return `<div class="alloc"><b style="color:${COL[k]}">${esc(N(k))}${r.manual?' · manuel':''}</b>${e.map(([g,v])=>`<span class="pill">${esc(gName(g))} ${eur(v)}</span>`).join('')||'<span class="mut">—</span>'}${r.unassigned>0.004?`<span class="pill warn">Non affecté ${eur(r.unassigned)}</span>`:''}</div>`}
function vEpargne(){
  const m=[...D.months].sort((a,b)=>b.month.localeCompare(a.month)),C=compute();
  const t1=m.reduce((s,x)=>s+x.a,0),t2=m.reduce((s,x)=>s+x.b,0);
  const un=Object.values(C.res).reduce((s,r)=>s+(r.p1?.unassigned||0)+(r.p2?.unassigned||0),0);
  return `<div class="card hero"><small>Épargne cumulée du couple</small><div class="hero-n">${money(t1+t2)}</div>
   <div class="two-k"><div style="--pc:var(--p1)"><small><span class="dot"></span>${esc(D.names.p1)}</small>${money(t1)}</div><div style="--pc:var(--p2)"><small><span class="dot"></span>${esc(D.names.p2)}</small>${money(t2)}</div></div>
   ${splitBar(t1+t2?t1/(t1+t2)*100:50)}${un>0?`<p class="warn-t">${ic('alert',14)} ${eur(un)} non affecté à un objectif</p>`:''}</div>
  ${savingsChart()}
  ${typeof personSavingsSection==='function'?personSavingsSection():''}
  ${H15('epargne')}
  ${typeof projection5Card==='function'?projection5Card():''}
  <button class="btn wide" id="addMonth">${ic('plus',18)} Saisir l’épargne d’un mois</button>
  ${sec('Historique des affectations')}<div class="list">${m.map(x=>`<button class="item col" data-edit-month="${esc(x.id)}"><span class="row-b"><b>${monthLabel(x.month)}</b>${money(x.a+x.b)}</span>
   <small>${esc(D.names.p1)} ${eur(x.a)} · ${esc(D.names.p2)} ${eur(x.b)}</small>${allocHtml(C.res[x.id].p1,'p1')}${allocHtml(C.res[x.id].p2,'p2')}</button>`).join('')||empty('piggy','Aucun mois saisi. Commence par ajouter tes objectifs.')}</div>
  <section id="sec-interets" class="sec-int" aria-labelledby="h-int"><div class="sec"><h2 id="h-int" tabindex="-1">Intérêts</h2></div>${vInterets()}</section>`;
}
function monthSheet(id,draft){
  const ed=D.months.find(x=>x.id===id),e=draft||ed||{month:curMonth(),a:'',b:''},manual=draft?!!draft.manual:!!ed?.manual;
  const manIn=k=>D.goals.filter(g=>g.owner===k||g.owner==='common').map(g=>`<label>${esc(g.name)}<input data-man="${k}|${g.id}" inputmode="decimal" placeholder="0" value="${e.manual?.[k]?.[g.id]??''}"></label>`).join('')||'<span class="mut">Aucun objectif</span>';
  openSheet(ed?'Modifier le mois':'Épargne du mois',`<form id="fMonth">
   <label>Mois<input type="month" name="month" value="${e.month}" required></label>
   <div class="f2"><label>${esc(D.names.p1)} (€)<input name="a" inputmode="decimal" placeholder="0" value="${e.a||''}"></label><label>${esc(D.names.p2)} (€)<input name="b" inputmode="decimal" placeholder="0" value="${e.b||''}"></label></div>
   <label class="switch"><input type="checkbox" id="manualChk" ${manual?'checked':''}><span></span>Répartition manuelle</label>
   ${manual?`<div class="f2"><div class="stack"><b style="color:var(--p1)">${esc(D.names.p1)}</b>${manIn('p1')}</div><div class="stack"><b style="color:var(--p2)">${esc(D.names.p2)}</b>${manIn('p2')}</div></div>`:''}
   <div id="preview" class="preview"></div>
   <button class="btn">${ed?'Valider la modification':'Valider la répartition'}</button>${ed?`<button type="button" class="btn danger" data-del="months|${ed.id}">${ic('trash',16)} Supprimer ce mois</button>`:''}</form>`,()=>{
   const F=$('#fMonth'),entry=()=>{const v=fd(F),o={id:id||'__preview',month:v.month||curMonth(),a:num(v.a),b:num(v.b)};
     if($('#manualChk').checked){o.manual={p1:{},p2:{}};document.querySelectorAll('[data-man]').forEach(i=>{const [k,g]=i.dataset.man.split('|');if(num(i.value))o.manual[k][g]=num(i.value)})}return o};
   const prev=()=>{const p=$('#preview');if(!D.goals.length){p.innerHTML='<span class="mut">Ajoute des objectifs pour activer la répartition automatique.</span>';return}
     const o=entry(),r=compute(o).res[o.id];p.innerHTML='<small>Aperçu de la répartition</small>'+allocHtml(r.p1,'p1')+allocHtml(r.p2,'p2')};
   F.addEventListener('input',prev);prev();
   $('#manualChk').addEventListener('change',ev=>{const o=entry();if(ev.target.checked)o.manual=o.manual||{p1:{},p2:{}};else delete o.manual;monthSheet(id,o)});
   F.addEventListener('submit',ev=>{ev.preventDefault();const o=entry();if(o.manual===undefined)delete o.manual;
     const ex=ed||D.months.find(x=>x.month===o.month);
     if(ex){ex.month=o.month;ex.a=o.a;ex.b=o.b;if(o.manual)ex.manual=o.manual;else delete ex.manual;D.months=D.months.filter(x=>x===ex||x.month!==ex.month)}
     else{o.id=uid();D.months.push(o)}closeSheet();save();toast('Enregistré')})})}
/* ---------- Onglet Objectifs ---------- */
let goalF='';
function goalPersons(g,C,cm){const S=gShares(g),T=S.p1+S.p2,sv=Math.min(+g.saved||0,T),s1=T?Math.round(sv*S.p1/T*100)/100:0,init={p1:s1,p2:Math.round((sv-s1)*100)/100},mo=g.date?monthsBetween(cm,g.date):0,late=g.date&&g.date<cm;
  return ['p1','p2'].map(k=>{const paid=Math.round((init[k]+C.contrib[g.id][k])*100)/100,rest=Math.max(0,Math.round((S[k]-paid)*100)/100);return{k,target:S[k],paid,rest,monthly:rest>0&&mo&&!late?Math.round(rest/mo*100)/100:null}})}
function personSplit(g,C,cm){const P=goalPersons(g,C,cm),pc=Math.round(goalPct(g,D.ratio));
  return `<span class="gsplit"><small class="mut">Répartition ${g.split?g.split.mode==='amount'?'en montants fixes':'personnalisée':'des réglages'} · ${pc}/${100-pc}</small>${P.map(p=>`<span class="gp" style="--pc:var(--${p.k})"><b>${esc(N(p.k))}</b><span>part ${eur(p.target)}</span><span>versé ${eur(p.paid)}</span><span>reste ${eur(p.rest)}</span></span>`).join('')}</span>`}
function goalNeeds(C,cm){const items=D.goals.map(g=>{if(g.owner==='common'){const P=goalPersons(g,C,cm),S=gShares(g);return{id:g.id,date:g.date||'',share:{p1:S.p1,p2:S.p2},paid:{p1:P[0].paid,p2:P[1].paid}}}
  const o=g.owner==='p2'?'p2':'p1',x=o==='p1'?'p2':'p1';return{id:g.id,date:g.date||'',share:{[o]:+g.target||0,[x]:0},paid:{[o]:C.saved[g.id]||0,[x]:0}}});
  return goalMonthlyNeeds(items,cm)}
function currentSaving(k,cm){const L=D.months.filter(m=>m.month<=cm).sort((a,b)=>b.month.localeCompare(a.month)).slice(0,3);if(!L.length)return null;
  return{avg:Math.round(L.reduce((s,m)=>s+(+(k==='p1'?m.a:m.b)||0),0)/L.length*100)/100,n:L.length}}
function needsCard(R,cm){const rows=['p1','p2'].map(k=>{const t=R.total[k],cur=currentSaving(k,cm),diff=cur?Math.round((cur.avg-t)*100)/100:null;
   return `<div class="need-p" style="--pc:var(--${k})"><b>${esc(N(k))}</b><span class="need-n num">${eur(t)}<small> / mois</small></span>
    ${cur?`<small class="mut">Épargne actuelle : ${eur(cur.avg)}/mois (moy. ${cur.n} dernier${cur.n>1?'s':''} mois saisi${cur.n>1?'s':''})</small><small class="${diff>=0?'pos':'neg'}">${diff>=0?`Suffisant (marge ${eur(diff)})`:`Manque ${eur(-diff)}/mois`}</small>`:`<small class="mut">Pas encore d’épargne saisie</small>`}</div>`}).join('');
  const w=[R.late.length?`${R.late.length} objectif${R.late.length>1?'s':''} à échéance dépassée (non compté${R.late.length>1?'s':''})`:'',R.nodate.length?`${R.nodate.length} sans date (non compté${R.nodate.length>1?'s':''})`:''].filter(Boolean);
  return `<div class="card needs" id="goalNeeds"><b>À mettre de côté chaque mois</b><small class="mut">pour atteindre tous les objectifs à leur date</small><div class="need-grid">${rows}</div>${w.length?`<small class="warn-t">${ic('alert',13)} ${w.join(' · ')}</small>`:''}</div>`}
function needLine(n,g){if(!n)return'';const ks=g.owner==='common'?['p1','p2']:[g.owner==='p2'?'p2':'p1'];
  const bits=ks.map(k=>{const x=n.per[k];return `<span style="color:var(--${k})">${esc(N(k))} : ${x.status==='ok'?`<b>${eur(x.monthly)}/mois</b>`:x.status==='done'?'0 € (part atteinte)':x.status==='late'?`échéance dépassée, reste ${eur(x.rest)}`:`reste ${eur(x.rest)}, ajoutez une date`}</span>`});
  return `<span class="gneed"><small class="mut">${n.months&&!n.overdue?`À épargner par personne · ${n.months} mois`:'Par personne'}</small>${bits.join('')}</span>`}
function vObjectifs(){
  const C=compute(),cm=curMonth(),R=goalNeeds(C,cm),NB=Object.fromEntries(R.goals.map(n=>[n.id,n]));
  return `${sec('Objectifs',addBtn('addGoal'))}${D.goals.length?needsCard(R,cm):''}${D.goals.length>2?chips('goalWho',[['','Tous'],['common','Communs'],['p1',D.names.p1],['p2',D.names.p2]],goalF,'Filtrer les objectifs'):''}`+['common','p1','p2'].filter(g=>!goalF||g===goalF).map(g=>{const L=D.goals.filter(x=>x.owner===g);if(!L.length)return'';
   return `<h3 class="group"><span class="dot" style="--pc:${COL[g]}"></span>${esc(g==='common'?'Communs':N(g))}</h3>`+L.map(x=>{
    const sv=C.saved[x.id],rest=Math.max(0,x.target-sv),p=x.target?Math.min(100,sv/x.target*100):0,mo=x.date?monthsBetween(cm,x.date):0,c=C.contrib[x.id];
    return `<button class="card goal" data-edit-goal="${esc(x.id)}" style="--pc:${COL[g]}"><span class="row-b"><b>${esc(x.name)}</b><span class="pct">${p.toFixed(0)} %</span></span>
     ${bar(p,p>=100?'done':'')}<span class="row-b"><span>${money(sv)} <small class="mut">/ ${eur(x.target)}</small></span><small class="mut">reste ${eur(rest)}</small></span>
     ${x.date&&x.date<cm&&rest>0?`<small class="neg">${ic('alert',13)} Échéance dépassée (${monthLabel(x.date)})</small>`:mo&&rest>0?`<small class="mut">${ic('calendar',13)} ${eur(rest/mo)}/mois pendant ${mo} mois (${monthLabel(x.date)})</small>`:p>=100?`<small class="pos">Objectif atteint 🎉</small>`:''}
     ${needLine(NB[x.id],x)}${g==='common'?personSplit(x,C,cm):`<span class="contrib"><span style="color:var(--p1)">${esc(D.names.p1)} ${eur(c.p1)}</span><span style="color:var(--p2)">${esc(D.names.p2)} ${eur(c.p2)}</span>${x.saved?`<span class="mut">initial ${eur(x.saved)}</span>`:''}</span>`}</button>`}).join('')}).join('')+
  (D.goals.length?`<p class="mut note">L’épargne de chaque mois est répartie automatiquement entre les objectifs perso et communs, au prorata du besoin mensuel (reste ÷ mois restants ; pour les objectifs communs, chacun finance sa part cible : réglages ou répartition propre à l’objectif).</p>`:empty('target','Aucun objectif pour l’instant (ex. voyage, apport, voiture).'))+` ${typeof vGoalPriority==='function'?vGoalPriority():''}<p><button type="button" class="link" data-goto="projets">Simulateurs : appartement, Japon, voiture</button></p>`;
}
function splitBlock(g){const sp=g.split,mode=sp?sp.mode:'auto',S=gShares(g),pc=Math.round(goalPct(g,D.ratio));
  return `<div class="gsplit-f" id="gSplit" role="group" aria-labelledby="gSplitL" ${g.owner==='common'?'':'hidden'}><b class="split-l" id="gSplitL">Répartition de la cible</b>
   <div class="smodes" role="radiogroup" aria-label="Mode de répartition">${[['auto',`Réglages (${D.ratio}/${100-D.ratio})`],['pct','En %'],['amount','Montants fixes']].map(([k,l])=>`<label class="seg-o"><input type="radio" name="smode" value="${k}" ${mode===k?'checked':''}><span>${l}</span></label>`).join('')}</div>
   <div id="sPct" ${mode==='pct'?'':'hidden'}><label><span>Part de ${esc(D.names.p1)} : <b id="sPctV">${pc} %</b> · ${esc(D.names.p2)} : <b id="sPctV2">${100-pc} %</b></span><input type="range" name="spct" min="0" max="100" step="1" value="${pc}"></label>
    <div class="presets">${[50,60,70,80,40,30].map(v=>`<button type="button" data-spreset="${v}">${v}/${100-v}</button>`).join('')}</div></div>
   <div id="sAmt" ${mode==='amount'?'':'hidden'} class="f2"><label>${esc(D.names.p1)} (€)<input name="sa1" inputmode="decimal" value="${mode==='amount'?S.p1:''}"></label><label>${esc(D.names.p2)} (€)<input name="sa2" inputmode="decimal" value="${mode==='amount'?S.p2:''}"></label></div>
   <p class="mut" id="sSum" role="status"></p></div>`}
function goalSheet(id){const g=D.goals.find(x=>x.id===id)||{owner:'common',split:null};
  openSheet(id?'Modifier l’objectif':'Nouvel objectif',`<form id="fGoal" novalidate>
   <label>Nom<input name="name" value="${esc(g.name||'')}" placeholder="ex. Voyage" required></label>
   <div class="f2"><label>Pour<select name="owner">${ownerOpts(g.owner)}</select></label><label>Date cible<input type="month" name="date" value="${g.date||''}"></label></div>
   <div class="f2"><label>Montant cible (€)<input name="target" inputmode="decimal" value="${g.target??''}" required></label><label>Déjà économisé avant (€)<input name="saved" inputmode="decimal" value="${g.saved||''}" placeholder="0"></label></div>
   ${splitBlock(g)}<p class="neg" id="goalErr" role="alert"></p>
   <button class="btn">Enregistrer</button>${id?`<button type="button" class="btn danger" data-del="goals|${id}">${ic('trash',16)} Supprimer</button>`:''}</form>`,()=>{
   const F=$('#fGoal'),E=F.elements,mode=()=>F.querySelector('[name=smode]:checked')?.value||'auto';
   const upd=()=>{const m=mode(),T=num(E.target.value);$('#gSplit').hidden=E.owner.value!=='common';$('#sPct').hidden=m!=='pct';$('#sAmt').hidden=m!=='amount';
     const p=+E.spct.value;$('#sPctV').textContent=p+' %';$('#sPctV2').textContent=(100-p)+' %';
     let a,b;if(m==='amount'){a=num(E.sa1.value);b=num(E.sa2.value)}else{const S=goalShares({owner:'common',target:T,split:m==='pct'?{mode:'pct',p1:p}:null},D.ratio);a=S.p1;b=S.p2}
     const ok=m!=='amount'||Math.abs(a+b-T)<0.005;$('#sSum').className=ok?'mut':'neg';
     $('#sSum').textContent=`${D.names.p1} : ${eur(a)} · ${D.names.p2} : ${eur(b)}${m==='amount'?` · total ${eur(a+b)} / cible ${eur(T)}${ok?' ✓':' : la somme doit égaler la cible'}`:''}`};
   F.addEventListener('input',upd);F.addEventListener('change',upd);
   F.querySelectorAll('[data-spreset]').forEach(b=>b.addEventListener('click',()=>{E.spct.value=b.dataset.spreset;upd()}));
   F.querySelectorAll('[name=smode]').forEach(r=>r.addEventListener('change',()=>{if(mode()==='amount'&&!E.sa1.value&&!E.sa2.value){const S=goalShares({owner:'common',target:num(E.target.value),split:null},D.ratio);E.sa1.value=String(S.p1).replace('.',',');E.sa2.value=String(S.p2).replace('.',',')}upd()}));upd();
   F.addEventListener('submit',e=>{e.preventDefault();const f=fd(F),err=t=>{$('#goalErr').textContent=t};
    if(!f.name.trim())return err('Indiquez un nom.');const T=num(f.target);if(!(T>0))return err('Le montant cible doit être positif.');if(num(f.saved)<0)return err('Le montant déjà économisé ne peut pas être négatif.');
    let split=null;if(f.owner==='common'){const m=mode();if(m==='pct')split={mode:'pct',p1:Math.min(100,Math.max(0,parseInt(f.spct)||0))};
      else if(m==='amount'){const a=num(f.sa1),b=num(f.sa2);if(a<0||b<0)return err('Les montants par personne doivent être positifs.');if(Math.abs(a+b-T)>=0.005)return err(`La somme des parts (${eur(a+b)}) doit être égale à la cible (${eur(T)}).`);split={mode:'amount',p1:Math.round(a*100)/100,p2:Math.round(b*100)/100}}}
    const o={id:id||uid(),name:f.name.trim(),owner:f.owner,date:f.date,target:T,saved:num(f.saved),split};
    if(id)Object.assign(g,o);else D.goals.push(o);closeSheet();save();toast('Enregistré')})})}
/* ---------- Onglet Placements ---------- */
function chart(s){
  return interactiveChart({title:'Projection des placements sur 4 ans',type:'line',area:true,series:[{key:'total',name:'Valeur projetée',color:'#3ecf8e'},{key:'inv',name:'Versements cumulés',color:'#7c9cff'}],
   points:s.map((x,i)=>({label:i===0?"Aujourd'hui":`Mois +${i}`,short:i%12===0?`An ${i/12}`:'',values:{total:x.total,inv:x.inv},detail:`Gains estimés : ${eur(x.total-x.inv)}`}))});
}
/* ---------- Placements : types/* ---------- Placements : types, taux réglementés, enveloppes ---------- */
let RATES=null;
const PTYPES=[['livretA','Livret A','auto'],['ldds','LDDS','auto'],['lep','LEP','auto'],['cel','CEL','auto'],['pel','PEL','opening'],['livretJeune','Livret Jeune','floor'],
  ['av','Assurance vie','env'],['pea','PEA','env'],['cto','Compte-titres','env'],['per','PER','env'],['autre','Autre placement','manual']];
const ptype=k=>PTYPES.find(t=>t[0]===k)||PTYPES[PTYPES.length-1];
const frDate=s=>s?new Date(s+'T12:00').toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric'}).replace(/^1 /,'1er '):'';
const pct=v=>(+v||0).toLocaleString('fr-FR',{maximumFractionDigits:2})+' %';
function currentRate(key,at){const P=RATES?.products?.[key];if(!P)return null;const d=at||todayIso();return P.history.find(h=>h.from<=d)||null}
function pelRate(open){if(!RATES?.pel||!open)return null;return RATES.pel.byOpening.find(h=>h.from<=open)||null}
// taux réellement utilisé + explication affichée
function rateInfo(p){const t=ptype(p.type);
  if(t[2]==='auto'&&p.rateMode!=='manual'){const r=currentRate(p.type),P=RATES?.products?.[p.type];
    if(r)return{rate:r.rate,txt:`Taux réglementé ${pct(r.rate)} depuis le ${frDate(r.from)}`,src:P.source,srcName:P.sourceName,auto:true};
    return{rate:p.rate||0,txt:`Taux réglementé (dernier connu ${pct(p.rate||0)})`,auto:true}}
  if(t[2]==='opening')return{rate:p.rate||0,txt:`Taux figé à l’ouverture${p.openDate?` (${frDate(p.openDate)})`:''} : ${pct(p.rate||0)}`};
  if(t[2]==='env')return{rate:p.rate||0,txt:`Rendement estimé ${pct(p.rate||0)}/an (non garanti)`};
  if(t[2]==='floor'){const la=currentRate('livretA'),low=la&&(p.rate||0)<la.rate;return{rate:p.rate||0,txt:`Taux de la banque ${pct(p.rate||0)}${la?` · minimum légal ${pct(la.rate)}`:''}`,warn:low?'Inférieur au minimum légal : vérifiez le taux de votre banque.':''}}
  return{rate:p.rate||0,txt:`Taux ${p.rateMode==='manual'&&t[2]==='auto'?'manuel ':''}${pct(p.rate||0)}`};
}
/* Enveloppes (AV, PEA, CTO, PER) : valorisation globale saisie à la main + historique */
const isEnv=p=>ptype(p.type)[2]==='env';
const valsOf=pid=>D.valuations.filter(v=>v.pid===pid).sort((a,b)=>a.date.localeCompare(b.date)||(a.c??0)-(b.c??0));
const lastVal=pid=>{const L=valsOf(pid);return L[L.length-1]||null};
const placValue=p=>{if(isEnv(p)){const v=lastVal(p.id);if(v)return +v.value||0}return +p.capital||0};
const addYearsIso=(iso,n)=>{if(!iso)return null;const d=new Date(iso+'T12:00');d.setFullYear(d.getFullYear()+n);return localIso(d)};
function streams(){return D.placements.map(p=>{const cap=RATES?.ceilings?.[p.type]?.amount||null;
  return{pid:p.id,type:p.type,capital:placValue(p),monthly:+p.monthly||0,rate:rateInfo(p).rate,cap,
    depBase:p.type==='pea'?(+p.invested>0?+p.invested:null):placValue(p),
    depositUntil:p.type==='pel'&&p.openDate&&p.openDate>='2011-03-01'?addYearsIso(p.openDate,10):null}})}
/* Rappel mensuel de valorisation */
function lastReminderDate(today=new Date()){const day=Math.min(28,Math.max(1,D.reminderDay||1));let d=new Date(today.getFullYear(),today.getMonth(),day);if(d>today)d=new Date(today.getFullYear(),today.getMonth()-1,day);return localIso(d)}
const dueValuations=()=>{const th=lastReminderDate();return D.placements.filter(p=>isEnv(p)&&(!lastVal(p.id)||lastVal(p.id).date<th))};
function valChart(L){if(L.length<2)return'';
  return interactiveChart({title:'Évolution des valorisations',type:'line',series:[{key:'value',name:'Valorisation',color:'#6d8bff'}],points:L.map((v,i)=>({label:frDate(v.date),short:new Date(v.date+'T12:00').toLocaleDateString('fr-FR',{month:'short',year:'2-digit'}),values:{value:+v.value||0},detail:i===0?'Premier point enregistré':`Variation : ${eur(v.value-L[i-1].value)}`}))});
}
const gain=p=>{const v=placValue(p),inv=+p.invested||0;return{v,inv,d:v-inv,pc:inv?(v-inv)/inv*100:0}};
let bankF='';
function vPlacements(){
  const S=streams(),s=project(S),end=s[48],banks=[...new Set(D.placements.map(p=>p.bank||'Sans banque'))].sort((a,b)=>a.localeCompare(b,'fr'));
  if(bankF&&!banks.includes(bankF))bankF='';
  const futureOf=pid=>S.reduce((t,x,i)=>t+(x.pid===pid?end.vals?.[i]||0:0),0);
  const total=D.placements.reduce((t,p)=>t+placValue(p),0),due=dueValuations();
  const L=D.placements.filter(p=>!bankF||(p.bank||'Sans banque')===bankF);
  const reg=['livretA','ldds','lep','cel'].map(k=>[k,currentRate(k)]).filter(x=>x[1]);
  return `${typeof placementsByPersonHtml==='function'?placementsByPersonHtml():''}${D.placements.length?`<div class="card hero"><small>Encours actuel ${money(total)} · valeur projetée dans 4 ans</small><div class="hero-n">${money(end.total)}</div>
    <div class="hero-grid"><div><small>Encours + versements</small>${money(end.inv)}</div><div><small>Intérêts / gains estimés</small>${money(end.total-end.inv,'pos')}</div></div>${chart(s)}</div>
   <div class="years">${[1,2,3,4].map(y=>{const x=s[y*12];return `<div class="card yr"><small>Fin d’année ${y}</small><b>${eur(x.total)}</b><small class="pos">+${eur(x.total-x.inv)}</small></div>`}).join('')}</div>`:''}
  ${due.length?`<div class="card remind" role="status">${ic('alert',16)} ${due.length} valorisation${due.length>1?'s':''} à mettre à jour (rappel du ${D.reminderDay||1} de chaque mois). <button class="link" data-goto="accueil">Mettre à jour</button></div>`:''}
  ${sec('Placements',addBtn('addPlac'))}
  ${banks.length>1?chips('bankF',[['','Toutes les banques'],...banks.map(b=>[b,b])],bankF,'Filtrer par banque'):''}
  ${banks.filter(b=>!bankF||b===bankF).map(b=>{const G=L.filter(p=>(p.bank||'Sans banque')===b);if(!G.length)return'';const sub=G.reduce((t,p)=>t+placValue(p),0);
    return `<h3 class="group row-b"><span>${esc(b)}</span><span>${eur(sub)}</span></h3><div class="list">${G.map(p=>{const ri=rateInfo(p),t=ptype(p.type),env=isEnv(p),g=gain(p),lv=lastVal(p.id),isDue=due.includes(p);
     return `<button class="item" data-edit-plac="${esc(p.id)}"><span class="avatar" style="--pc:${COL[p.owner]}">${ic('trend',16)}</span>
     <span class="grow"><b>${esc(p.name||t[1])}</b>${typeof ctQ==='function'&&p.contract?' '+qBadge(ctQ(p),1):''}<small>${t[1]} · ${esc(N(p.owner))}${p.monthly?` · +${eur(p.monthly)}/mois`:''}</small>
     <small class="${ri.auto?'acc':''}">${esc(ri.txt)}</small>
     ${env?`<small>${lv?`Valorisé le ${new Date(lv.date+'T12:00').toLocaleDateString('fr-FR')}`:'Aucune valorisation'}${g.inv?` · <span class="${g.d>=0?'pos':'neg'}">${g.d>=0?'+':''}${eur(g.d)} (${g.pc.toFixed(1)} %)</span>`:''}</small>`:''}
     ${isDue?`<small class="warn-c">${ic('alert',12)} Valorisation à mettre à jour</small>`:''}${ri.warn?`<small class="neg">${ic('alert',12)} ${esc(ri.warn)}</small>`:''}</span>
     <span class="r">${money(placValue(p))}<small class="mut">4 ans : ${eur(futureOf(p.id))}</small></span></button>`}).join('')}</div>`}).join('')||empty('trend','Ajoute un livret, un PEL, une assurance vie… pour voir la projection sur 4 ans.')}
  ${H15('placements')}
  ${tipsSection()}
  <div class="card"><h2>${ic('calendar',18)} Taux réglementés en vigueur</h2>${reg.length?`<ul class="bal-l">${reg.map(([k,r])=>`<li><span>${RATES.products[k].name}</span><small>depuis le ${frDate(r.from)} · <a href="${RATES.products[k].source}" target="_blank" rel="noopener">${RATES.products[k].sourceName}</a></small><b>${pct(r.rate)}</b></li>`).join('')}</ul>
   <p class="mut">Mis à jour automatiquement (rates.json, vérifié le ${frDate(RATES.checked)}). PEL : taux figé à l’ouverture. Livret Jeune : taux libre de la banque, au moins égal au Livret A.</p>`:'<p class="mut">Chargement des taux…</p>'}</div>
  <p class="mut note">Projection : intérêts composés mensuellement (taux annuel ÷ 12), versements permanents en fin de mois, au taux en vigueur aujourd’hui. Les versements s’arrêtent au plafond réglementaire (PEA : total versé saisi ; livrets/PEL : solde actuel, intérêts inclus, faute d’historique des versements — approximation prudente) et, pour un PEL ouvert depuis mars 2011, après 10 ans ; l’excédent va dans une poche libre à 0 %. Rendements des assurances vie, PEA, comptes-titres et PER : estimations saisies, non garanties.</p>`;
}
function placSheet(id,draft){const p=draft||D.placements.find(x=>x.id===id)||{owner:'common',type:'livretA',rateMode:'auto',bank:''},t=ptype(p.type);
  const banks=[...new Set(D.placements.map(x=>x.bank).filter(Boolean))],env=t[2]==='env',la=currentRate('livretA'),V=id?valsOf(id):[],g=id?gain(D.placements.find(x=>x.id===id)||p):null;
  const rateBlock=t[2]==='auto'?`<div class="preview"><small>Taux fixé par l’État</small><b>${currentRate(p.type)?`${pct(currentRate(p.type).rate)} depuis le ${frDate(currentRate(p.type).from)}`:'chargement…'}</b>
     ${RATES?.products?.[p.type]?`<small>Source : <a href="${RATES.products[p.type].source}" target="_blank" rel="noopener">${RATES.products[p.type].sourceName}</a> · mis à jour automatiquement</small>`:''}</div>
     <label class="switch"><input type="checkbox" id="manualRate" ${p.rateMode==='manual'?'checked':''}><span></span>Utiliser un taux manuel</label>
     <label id="rateL" ${p.rateMode==='manual'?'':'hidden'}>Taux annuel manuel (%)<input name="rate" inputmode="decimal" value="${p.rate??''}"></label>`
   :t[2]==='opening'?`<label>Date d’ouverture du PEL<input type="date" name="openDate" id="pelDate" value="${p.openDate||''}" required max="${todayIso()}"></label>
     <label>Taux (figé pour toute la durée du plan) (%)<input name="rate" id="pelRate" inputmode="decimal" value="${p.rate??''}"></label><p class="mut" id="pelHint">${p.openDate&&pelRate(p.openDate)?`Taux officiel pour un PEL ouvert à cette date : ${pct(pelRate(p.openDate).rate)} (hors prime). Il ne sera jamais modifié.`:'Le taux officiel correspondant sera proposé selon la date d’ouverture.'}</p>`
   :t[2]==='floor'?`<label>Taux de votre banque (%)<input name="rate" inputmode="decimal" value="${p.rate??(la?la.rate:'')}"></label><p class="mut">Taux libre fixé par la banque, au moins égal au Livret A${la?` (${pct(la.rate)} actuellement)`:''}. Pas de mise à jour automatique.</p>`
   :env?`<label>Rendement annuel estimé (%)<input name="rate" inputmode="decimal" value="${p.rate??''}" placeholder="ex. 3 (fonds euros) ou 5 (UC)"></label><p class="mut">Sert uniquement à la projection. Pour un fonds euros, indiquez son taux annuel.</p>`
   :`<label>Taux annuel (%)<input name="rate" inputmode="decimal" value="${p.rate??''}"></label>`;
  const valBlock=env&&id?`<div class="sec"><h2>Valorisations</h2></div>
    ${g&&g.inv?`<div class="hero-grid"><div><small>Valorisation</small><b>${eur(g.v)}</b></div><div><small>Plus-value globale</small><b class="${g.d>=0?'pos':'neg'}">${g.d>=0?'+':''}${eur(g.d)} (${g.pc.toFixed(1)} %)</b></div></div>`:''}
    ${valChart(V)}
    <form id="fVal" class="valform"><div class="f2"><label>Date<input type="date" name="date" value="${todayIso()}" required max="${todayIso()}"></label><label>Valorisation (€)<input name="value" inputmode="decimal" required placeholder="0"></label></div><button class="btn ghost">${ic('plus',16)} Ajouter la valorisation</button></form>
    <div class="list">${[...V].reverse().map(v=>`<div class="item"><span class="grow"><b>${eur(v.value)}</b><small>${frDate(v.date)}</small></span><button type="button" class="icon-btn" data-del="valuations|${v.id}" aria-label="Supprimer la valorisation du ${frDate(v.date)}">${ic('trash',16)}</button></div>`).join('')||'<p class="mut">Aucune valorisation : ajoutez le montant affiché par votre banque ou assureur.</p>'}</div>
    ${p.archivedLines?.length?`<details><summary>Ancien détail par ligne (archivé)</summary><ul class="bal-l">${p.archivedLines.map(x=>`<li><span>${esc(x.name||x.isin||'Ligne')}</span><small>${esc(x.isin||'')}</small><b>${eur(x.kind==='euro'?x.value:(x.qty||0)*(x.price||0))}</b></li>`).join('')}</ul></details>`:''}`:'';
  openSheet(id?'Modifier le placement':'Nouveau placement',`<form id="fPlac" novalidate>
   <div class="f2"><label>Type<select name="type" id="ptype">${PTYPES.map(([k,l])=>`<option value="${k}" ${p.type===k?'selected':''}>${l}</option>`).join('')}</select></label><label>Titulaire<select name="owner">${ownerOpts(p.owner)}</select></label></div>
   <div class="f2"><label>Nom<input name="name" value="${esc(p.name||'')}" placeholder="${esc(t[1])}"></label><label>Banque<input name="bank" list="bankList" value="${esc(p.bank||'')}" placeholder="ex. Ma banque" autocomplete="off"><datalist id="bankList">${banks.map(b=>`<option value="${esc(b)}">`).join('')}</datalist></label></div>
   ${env?`<div class="f2"><label>Total versé (€)<input name="invested" inputmode="decimal" value="${p.invested??''}" placeholder="0"></label><label>Versement programmé (€/mois)<input name="monthly" inputmode="decimal" value="${p.monthly??''}" placeholder="0"></label></div>
     ${id?'':`<label>Valorisation actuelle (€)<input name="capital" inputmode="decimal" placeholder="0"></label>`}
     ${p.type==='av'?avEuroFields(p):''}`
   :`<div class="f2"><label>Capital actuel (€)<input name="capital" inputmode="decimal" value="${p.capital??''}" placeholder="0"></label><label>Versement mensuel (€)<input name="monthly" inputmode="decimal" value="${p.monthly??''}" placeholder="0"></label></div>
     ${LIVRETS_I.includes(p.type)?`<label>Jour du versement programmé<input name="payDay" type="number" min="1" max="28" value="${p.payDay||''}" placeholder="1"></label>`:''}`}
   ${rateBlock}<p class="neg" id="placErr" role="alert"></p>
   <button class="btn">Enregistrer</button>${id?`<button type="button" class="btn danger" data-del="placements|${id}">${ic('trash',16)} Supprimer</button>`:''}</form>${valBlock}${id&&env&&typeof contractBlock==='function'?contractBlock(D.placements.find(x=>x.id===id)||p):''}${id&&LIVRETS_I.includes(p.type)?livretBlock(D.placements.find(x=>x.id===id)):''}`,()=>{
   if(id)bindLivretBlock(id);if(id&&env&&typeof bindContract==='function')bindContract(id);
   const F=$('#fPlac'),cur=()=>({...p,...fd(F),rateMode:$('#manualRate')?($('#manualRate').checked?'manual':'auto'):p.rateMode});
   $('#ptype').addEventListener('change',()=>{const c=cur(),nt=ptype(c.type);c.rateMode=nt[2]==='auto'?'auto':'manual';if(nt[2]==='floor'&&la&&!num(c.rate))c.rate=la.rate;placSheet(id,c)});
   on('#manualRate','change',e=>{$('#rateL').hidden=!e.target.checked});
   on('#pelDate','change',e=>{const r=pelRate(e.target.value);if(r){$('#pelRate').value=String(r.rate).replace('.',',');$('#pelHint').textContent=`Taux officiel pour un PEL ouvert à cette date : ${pct(r.rate)} (hors prime). Il ne sera jamais modifié.`}});
   F.addEventListener('submit',e=>{e.preventDefault();const f=fd(F),nt=ptype(f.type),err=m=>{$('#placErr').textContent=m};
     if(['capital','monthly','invested','rate'].some(k=>k in f&&f[k]!==''&&(isNaN(num(f[k]))||num(f[k])<0||!/^[\d\s.,]+$/.test(f[k]))))return err('Les montants et taux doivent être des nombres positifs.');
     if(nt[2]==='opening'&&!f.openDate)return err('Indiquez la date d’ouverture du PEL.');
     const o={id:id||uid(),type:f.type,name:f.name.trim(),bank:f.bank.trim(),owner:f.owner,monthly:num(f.monthly),rateMode:nt[2]==='auto'?($('#manualRate').checked?'manual':'auto'):'manual'};
     if(nt[2]==='env'){o.invested=num(f.invested)}
     if(f.type==='av'){if(String(f.euroValue||'').trim()!==''&&(isNaN(num(f.euroValue))||num(f.euroValue)<0||(f.euroMode==='pct'&&num(f.euroValue)>100)))return err('La part fonds euros doit être un pourcentage entre 0 et 100 ou un montant positif.');o.euroMode=f.euroMode||'pct';o.euroValue=String(f.euroValue||'').trim()===''?null:num(f.euroValue)}
     if('payDay' in f){const pd=parseInt(f.payDay);o.payDay=pd>=1&&pd<=28?pd:null}
     {const old=D.placements.find(x=>x.id===id);if('capital' in f&&(!old||num(f.capital)!==+old.capital))o.capitalDate=todayIso()}
     if('capital' in f)o.capital=num(f.capital);
     if('rate' in f)o.rate=num(f.rate);else if(nt[2]==='auto'){const r=currentRate(f.type);o.rate=r?r.rate:(p.rate||0)}
     if(nt[2]==='opening'){o.openDate=f.openDate;if(!f.rate){const r=pelRate(f.openDate);o.rate=r?r.rate:0}}
     const ex=D.placements.find(x=>x.id===id);if(ex)Object.assign(ex,o);else{D.placements.push(o);if(nt[2]==='env'&&o.capital)D.valuations.push({id:uid(),pid:o.id,date:todayIso(),value:o.capital})}
     save();if(nt[2]==='env'&&!id){placSheet(o.id);toast('Enveloppe créée')}else{closeSheet();toast('Placement enregistré')}});
   on('#fVal','submit',e=>{e.preventDefault();const f=fd(e.target),v=num(f.value);if(!f.value||v<0){e.target.value.focus();return}
     D.valuations.push({id:uid(),pid:id,date:f.date,value:v});save();placSheet(id);toast('Valorisation ajoutée')})})}
/* Carte de rappel sur l'accueil */
function remindCard(){const due=dueValuations();if(!due.length)return'';
  return `<div class="card remind-card"><h2>${ic('alert',18)} Mettre à jour la valorisation</h2><p class="mut">Rappel le ${(D.reminderDay||1)==1?"1er":D.reminderDay} de chaque mois : saisissez le montant indiqué par votre banque ou assureur.</p>
   ${due.map(p=>{const lv=lastVal(p.id);return `<form class="qval" data-pid="${esc(p.id)}"><label class="grow">${esc(p.name||ptype(p.type)[1])}<small>${lv?`Dernière : ${eur(lv.value)} le ${new Date(lv.date+'T12:00').toLocaleDateString('fr-FR')}`:'Jamais valorisé'}</small>
     <input name="value" inputmode="decimal" placeholder="${lv?String(lv.value).replace('.',','):'0'}" aria-label="Nouvelle valorisation de ${esc(p.name||ptype(p.type)[1])} en euros" required></label><button class="btn small">OK</button></form>`}).join('')}</div>`}
/* ---------- Réglages ---------- */
function vReglages(){
  return `${typeof dataQualityCard==='function'?dataQualityCard():''}${typeof spaceCard==='function'?spaceCard():''}<div class="card"><h2>Prénoms & répartition</h2><form id="fNames">
   <div class="f2"><label>Personne 1<input name="p1" value="${esc(D.names.p1)}"></label><label>Personne 2<input name="p2" value="${esc(D.names.p2)}"></label></div>
   <label>Part de ${esc(D.names.p1)} dans les dépenses communes (%)<input name="ratio" type="number" min="0" max="100" value="${D.ratio}"></label>
   <p class="mut">Sert de valeur par défaut pour les nouvelles charges, les dépenses diverses communes et les objectifs communs.</p>
   <div class="f2"><label>Naissance · ${esc(D.names.p1)}<input name="b1" type="date" value="${esc(D.births?.p1||'')}"></label><label>Naissance · ${esc(D.names.p2)}<input name="b2" type="date" value="${esc(D.births?.p2||'')}"></label></div>
   <p class="mut">Âges : ${['p1','p2'].map(k=>`${esc(N(k))} ${ageOf(k)??'—'} ans`).join(' · ')}. Servent uniquement aux conseils liés à l’âge (Livret Jeune, horizon…).</p>
   <label>Jour du rappel mensuel de valorisation (assurance vie, PEA…)<input name="reminderDay" type="number" min="1" max="28" value="${D.reminderDay||1}"></label>
   <button class="btn">Enregistrer</button></form></div>
  ${installCard()}
  ${typeof displayCard==='function'?displayCard():''}
  <div class="card"><h2>${ic('edit',18)} Cet appareil</h2><p class="mut">Utilisé par <b style="color:${COL[me]||'var(--txt)'}">${me?esc(N(me)):'personne (non défini)'}</b> : vos modifications sont signées dans l’historique.</p>
   <div class="f2"><button class="btn ghost" id="chooseMe">Changer</button><button class="btn ghost" id="openHist">${ic('repeat',16)} Historique</button></div></div>
  <div class="card"><h2>${ic('cloud',18)} Synchronisation Supabase</h2><form id="fSync">
   <label>URL du projet<input name="url" placeholder="https://xxxx.supabase.co" value="${esc(cfg.url||'')}"></label>
   <label>Clé publishable ou anon (publique)<input name="key" value="${esc(cfg.key||'')}"></label>
   <label>Code d’espace partagé<input name="space" value="${esc(cfg.space||'')}" placeholder="un code long et secret"></label>
   <button class="btn">Enregistrer & synchroniser</button>
   <div class="f2"><button type="button" class="btn ghost" id="inviteBtn">${ic('link',16)} Lien d’invitation</button><button type="button" class="btn ghost" id="disconnect">Désactiver</button></div></form>
   <div id="invitePanel"></div><p class="mut" id="syncMsg" role="status">${esc(lastErr)}</p></div>
  ${typeof securityCard==='function'?securityCard():''}
  <div class="card"><h2>${ic('chart',18)} Bilan du mois</h2><p class="mut">Le 1er de chaque mois, un bilan du mois écoulé est créé et affiché sur l’accueil. <button class="link" data-goto="bilans">Voir les bilans</button></p>
   ${'Notification' in window?`<label class="switch"><input type="checkbox" id="notifRep" ${D.notify?.reports&&Notification.permission==='granted'?'checked':''}><span></span>Notification sur cet appareil</label>
   <p class="mut">${Notification.permission==='denied'?'Notifications bloquées dans les réglages du navigateur. ':''}La notification s’affiche à la première ouverture de l’appli à partir du 1er (sans serveur, aucune donnée envoyée à un service tiers).</p>`:'<p class="mut">Ce navigateur ne gère pas les notifications.</p>'}</div>
  ${remindersCard()}${backupCard()}`;
}
/* ---------- Répartition automatique ---------- */
// mois entre un mois "YYYY-MM" et une date cible "YYYY-MM" (min 1) ; sans date : 12 mois
function monthsBetween(from,to){if(!to)return 12;const [y1,m1]=from.split('-').map(Number),[y2,m2]=to.split('-').map(Number);return Math.max(1,(y2-y1)*12+m2-m1)}
// Part cible / part déjà économisée (initial) de chaque personne
const gShares=g=>goalShares(g,D.ratio);
function initRem(){const rem={};D.goals.forEach(g=>{const S=gShares(g),T=S.p1+S.p2,sv=Math.min(+g.saved||0,T),r2=x=>Math.round(x*100)/100;
  const s1=T?r2(sv*S.p1/T):0;rem[g.id]={p1:r2(Math.max(0,S.p1-s1)),p2:r2(Math.max(0,S.p2-(sv-s1)))}});return rem}
// Répartit "amount" de la personne k pour le mois "month" ; rem[gid][k] = reste de SA part (modifié)
/* Répartition au centime exact : allocCents (finance.js) distribue des centimes entiers,
   au prorata du besoin mensuel de chaque objectif, plafonné à son reste (B8) */
function allocate(k,amount,month,rem){
  const el=D.goals.filter(g=>(g.owner===k||g.owner==='common')&&rem[g.id]&&rem[g.id][k]>0.004);
  const it=el.map(g=>({id:g.id,cap:Math.round(rem[g.id][k]*100),w:rem[g.id][k]/monthsBetween(month,g.date)}));
  const r=allocCents(Math.round((+amount||0)*100),it),out={};
  it.forEach(i=>{const c=r.alloc[i.id];if(c>0){out[i.id]=c/100;rem[i.id][k]=(i.cap-c)/100}});
  return{alloc:out,unassigned:r.left/100};
}
// Rejoue tout l'historique chronologiquement → affectations par mois + contributions par objectif
let _cmp=null,_cmpKey=null;
function compute(extra){if(!extra){const k=D.updated+':'+D.months.length+':'+D.goals.length+':'+D.ratio+':'+JSON.stringify(D.goals.map(g=>[g.target,g.saved,g.split]));if(_cmpKey===k&&_cmp)return _cmp;_cmpKey=k;return _cmp=computeRaw()}return computeRaw(extra)}
function computeRaw(extra){
  const rem=initRem(),contrib={};D.goals.forEach(g=>{contrib[g.id]={p1:0,p2:0}});
  const res={},list=[...D.months].filter(m=>!extra||m.id!==extra.id);if(extra)list.push(extra);
  list.sort((a,b)=>a.month.localeCompare(b.month)).forEach(m=>{
    res[m.id]={};[['p1','a'],['p2','b']].forEach(([k,f])=>{
      let r;if(m.manual&&m.manual[k]){const al={};let s=0;
        Object.entries(m.manual[k]).forEach(([gid,v])=>{const R=rem[gid];if(R&&v>0){const o=k==='p1'?'p2':'p1',x=Math.min(v,R[k]+R[o]),own=Math.min(x,R[k]);al[gid]=Math.round(x*100)/100;R[k]=Math.round((R[k]-own)*100)/100;R[o]=Math.round((R[o]-(x-own))*100)/100;s+=x}});
        r={alloc:al,unassigned:Math.round((m[f]-s)*100)/100,manual:true}}
      else r=allocate(k,m[f]||0,m.month,rem);
      Object.entries(r.alloc).forEach(([gid,v])=>contrib[gid][k]+=v);res[m.id][k]=r})});
  return{res,contrib,saved:Object.fromEntries(D.goals.map(g=>[g.id,Math.round(((g.saved||0)+contrib[g.id].p1+contrib[g.id].p2)*100)/100]))};
}
/* ---------- Placements : projection 48 mois ---------- */
function project(list,months=48){ // intérêts composés mensuels, versement en fin de mois ; plafonds de versement et fin de période PEL respectés
  const series=[];let vals=list.map(p=>p.capital),inv=list.map(p=>p.capital),deps=list.map(p=>p.depBase!=null?+p.depBase:+p.capital||0),cash=0;
  const startMonth=localMonth();
  const monthAt=m=>{const d=new Date(+startMonth.slice(0,4),+startMonth.slice(5,7)-1+m,15);return localMonth(d)};
  series.push({total:vals.reduce((a,b)=>a+b,0),inv:inv.reduce((a,b)=>a+b,0),cash:0});
  for(let m=1;m<=months;m++){let excess=0;
    vals=vals.map((v,i)=>{const p=list[i];let dep=+p.monthly||0;
      if(p.depositUntil&&monthAt(m)>=p.depositUntil.slice(0,7))dep=0;
      if(dep>0&&p.cap&&p.depBase!=null){dep=Math.min(dep,Math.max(0,p.cap-deps[i]));deps[i]+=dep}
      excess+= (+p.monthly||0)-dep;inv[i]+= (+p.monthly||0);return v*(1+p.rate/100/12)+dep});
    cash+=excess; // poche libre non rémunérée : l'excédent n'est pas inventé en rendement
    series.push({total:vals.reduce((a,b)=>a+b,0)+cash,inv:inv.reduce((a,b)=>a+b,0),vals:[...vals],cash})}
  return series;
}
/* ---------- Supabase (REST, sans SDK) ---------- */
const sbOn=()=>cfg.url&&cfg.key&&cfg.space;
// Nouvelles clés sb_publishable_ : uniquement dans "apikey" (pas de Bearer). Anciennes clés JWT anon : apikey + Bearer.
const sbH=()=>{const h={apikey:cfg.key,'Content-Type':'application/json'};if(!cfg.key.startsWith('sb_'))h.Authorization='Bearer '+cfg.key;return h};
function normCfg(c){const url=(c.url||'').trim().replace(/\/+$/,'').replace(/\/rest\/v1$/,'');return{url:url&&!/^https?:\/\//.test(url)?'https://'+url:url,key:(c.key||'').replace(/\s+/g,''),space:(c.space||'').trim()}}
cfg=normCfg(cfg);
let lastErr='';
async function sbErr(r){let j={};try{j=await r.json()}catch{}const m=j.message||'';
  if(r.status===404||j.code==='PGRST205'||j.code==='42P01')return'Table budget_spaces introuvable : exécutez supabase/schema.sql dans le SQL Editor de Supabase.';
  if(r.status===401||/api key|apikey|JWT/i.test(m))return'Clé refusée ('+r.status+') : vérifiez la clé publishable/anon (attention aux l/I).';
  if(r.status===403||j.code==='42501')return secureMode===true?'Accès refusé par les politiques RLS : vérifiez que supabase/secure.sql est bien installé. Ne ré-exécutez pas schema.sql après secure.sql (cela rouvrirait les anciennes politiques).':'Accès refusé par les politiques RLS : exécutez supabase/schema.sql, puis supabase/secure.sql pour renforcer la sécurité. Ne ré-exécutez pas schema.sql une fois secure.sql en place.';
  if(j.code==='23514')return m&&/80 caractères/.test(m)?m:'Code d’espace trop court (8 caractères minimum).';
  if(j.code==='54000'||/volumineuses|2 Mo/i.test(m))return'Données trop volumineuses (maximum 2 Mo).';
  if(j.code==='53400'||/trop d[’']essais|trop de créations|trop d[’']écritures/i.test(m))
    return'Trop de tentatives, réessayez dans quelques minutes.';
  return'Erreur Supabase '+r.status+(m?' : '+m:'');}
function netErr(e){return e&&e.sb?e.sb:'Impossible de joindre '+(cfg.url||'Supabase')+' : vérifiez l’URL (projet .supabase.co complet) et la connexion.'}
function showErr(t){lastErr=t;const m=$('#syncMsg');if(m)m.textContent=t}
function setSync(t,on){const b=$('#syncState');b.querySelector('span').textContent=t;b.className='badge'+(on?' on':on===false?' err':'')}
/* Synchro sans perte : lecture → fusion par élément → écriture conditionnelle (updated_at inchangé), sinon on recommence */
let syncing=null,again=false;
const restUrl=(q,code=cfg.space)=>`${cfg.url}/rest/v1/budget_spaces?code=eq.${encodeURIComponent(code)}${q||''}`;
let _syncTs=null,_syncCanon=null; // dernier état synchronisé : évite de retélécharger tout le document toutes les 15 s (quota d'egress Supabase)
/* Accès distant : fonctions RPC de supabase/secure.sql si installées (sécurité renforcée), sinon accès direct à la table (ancien schéma).
   secureMode : null = inconnu, true = RPC, false = table. Détecté à la première requête puis mémorisé pour la session. */
let secureMode=null,spaceMoved=null;
// mémorise le mode détecté 12 h (évite une requête 404 de sonde à chaque ouverture tant que secure.sql n'est pas installé)
const SECM='budget-couple-secmode',secKey=()=>cfg.url+'|'+cfg.space;
try{const s=JSON.parse(localStorage.getItem(SECM)||'null');if(s&&s.k===secKey()&&Date.now()-s.t<432e5)secureMode=s.v}catch{}
function setSecureMode(v){secureMode=v;try{if(v===null)localStorage.removeItem(SECM);else localStorage.setItem(SECM,JSON.stringify({k:secKey(),v,t:Date.now()}))}catch{}}
function resetSync(){_syncTs=null;_syncCanon=null;setSecureMode(null);spaceMoved=null}
const tsEq=(a,b)=>a===b||!!(a&&b&&Date.parse(a)===Date.parse(b));
async function rpc(fn,args){const r=await fetch(`${cfg.url}/rest/v1/rpc/${fn}`,{method:'POST',headers:sbH(),cache:'no-store',body:JSON.stringify(args)});
  if(r.status===404){let j={};try{j=await r.clone().json()}catch{}if(j.code==='PGRST202'||!j.code||j.code==='42883'){if(secureMode===null)setSecureMode(false);return{missing:true}}}
  if(!r.ok)throw{sb:await sbErr(r)};if(secureMode!==true)setSecureMode(true);const t=await r.text();return{v:t?JSON.parse(t):null}}
const remote={
  async ts(code=cfg.space){if(secureMode!==false){const x=await rpc('sync_ts',{p_code:code});if(!x.missing)return x.v}
    const h=await fetch(restUrl('&select=updated_at',code),{headers:sbH(),cache:'no-store'});if(!h.ok)throw{sb:await sbErr(h)};const [hr]=await h.json();return hr?hr.updated_at:null},
  async get(code=cfg.space){if(secureMode!==false){const x=await rpc('get_space',{p_code:code});if(!x.missing)return x.v||null}
    const r=await fetch(restUrl('&select=data,updated_at',code),{headers:sbH(),cache:'no-store'});if(!r.ok)throw{sb:await sbErr(r)};const [row]=await r.json();return row||null},
  /* écriture conditionnelle : expected = updated_at lu (null = création). Renvoie {ok, updated_at} */
  async save(data,expected,code=cfg.space){if(secureMode!==false){const x=await rpc('save_space',{p_code:code,p_data:data,p_expected:expected});if(!x.missing)return x.v||{ok:false}}
    const stampNow=new Date().toISOString();
    if(expected==null){const w=await fetch(`${cfg.url}/rest/v1/budget_spaces`,{method:'POST',headers:{...sbH(),Prefer:'return=minimal'},body:JSON.stringify({code,data,updated_at:stampNow})});
      if(w.status===409)return{ok:false};if(!w.ok)throw{sb:await sbErr(w)};return{ok:true,updated_at:stampNow}}
    const w=await fetch(restUrl('&updated_at=eq.'+encodeURIComponent(expected),code),{method:'PATCH',headers:{...sbH(),Prefer:'return=representation'},body:JSON.stringify({data,updated_at:stampNow})});
    if(!w.ok)throw{sb:await sbErr(w)};const rows=await w.json();return rows.length?{ok:true,updated_at:rows[0].updated_at||null}:{ok:false}}
};
const MOVED_MSG='Cet espace a été déplacé vers un nouveau code. Demandez le nouveau code à votre partenaire (Réglages › Inviter › Code seul) et saisissez-le dans « Code d’espace ». Vos données de cet appareil seront fusionnées sans perte.';
async function syncOnce(retry){
  if(!retry&&secureMode===false){try{return await syncOnce(true)}catch(e){if(e&&e.moved)throw e;setSecureMode(null);return syncOnce(true)}} // table refusée : secure.sql vient d'être installé → bascule RPC

  if(_syncTs&&_syncCanon===canon(D)){if(tsEq(await remote.ts(),_syncTs))return}
  for(let attempt=0;attempt<6;attempt++){
    const row=await remote.get();
    if(row&&row.data&&row.data.moved){spaceMoved=row.data.moved;throw{sb:MOVED_MSG,moved:true}} // espace déplacé : on n'écrit plus et on ne fusionne rien
    if(!row){const w=await remote.save(D,null);if(!w.ok)continue;_syncTs=w.updated_at||null;_syncCanon=canon(D);return}
    const rem=migrate(row.data),merged=mergeData(D,rem);
    purgeTombstones(merged,Date.now()); // coupe des tombstones : seulement sur une synchro saine
    const changedLocal=canon(merged)!==canon(D);
    if(changedLocal){adopt(merged);animate=false;if(!document.querySelector('#sheet.open'))render()}
    if(canon(merged)===canon(mergeData(rem,rem))){_syncTs=row.updated_at;_syncCanon=canon(D);return}
    const w=await remote.save(D,row.updated_at);if(w.ok){_syncTs=w.updated_at||null;_syncCanon=canon(D);return} // sinon quelqu'un a écrit entre-temps → on refusionne
  }
  throw{sb:'Conflit de synchronisation persistant, réessayez.'};
}
async function pullRemote(){
  if(!sbOn())return setSync('Local');if(!navigator.onLine){setSync('Hors ligne',false);return showErr('Pas de connexion internet.')}
  if(syncing){again=true;return syncing}
  syncing=(async()=>{const mv0=!!spaceMoved;try{do{again=false;setSync('Synchro…',null);await syncOnce()}while(again);setSync('Synchro ✓',true);showErr('Synchronisé ✓');if(typeof refreshSecurity==='function')refreshSecurity()}
    catch(e){if(!e||!e.moved)setSecureMode(null);setSync(e&&e.moved?'Espace déplacé':'Erreur synchro',false);showErr(netErr(e));console.warn('sync',e);if(typeof refreshSecurity==='function')refreshSecurity()}finally{syncing=null;if(mv0!==!!spaceMoved&&tab==='accueil'&&!document.querySelector('#sheet.open')&&!document.activeElement?.closest?.('form'))render()}})();
  return syncing;
}
let pt;function pushRemote(){if(!sbOn())return;clearTimeout(pt);return new Promise(res=>pt=setTimeout(()=>pullRemote().then(res),250))}
/* ---------- Invitation ---------- */
const APP_URL='https://blood63.github.io/budget-couple/';
const b64u=s=>btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const unb64u=s=>new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0)));
function inviteLink(){return APP_URL+'#invite='+b64u(JSON.stringify({v:1,url:cfg.url,key:cfg.key,space:cfg.space}))}
async function handleInvite(){const clear=()=>history.replaceState(null,'',location.pathname+location.search);
  const j=location.hash.match(/^#join=([^&]+)/);
  if(j){let code='';try{code=decodeURIComponent(j[1]).trim()}catch{}clear();if(code.length<8)return alert('Code d’espace invalide.');
    if(!cfg.url||!cfg.key){go('reglages');setTimeout(()=>{const i=document.querySelector('#fSync [name=space]');if(i)i.value=code;showErr('Renseignez l’URL du projet et la clé (demandez le lien complet à votre partenaire), puis enregistrez.')},50);return}
    if(confirm('Rejoindre l’espace avec ce code ?\n\nVos données de cet appareil seront fusionnées sans perte.')){cfg={...cfg,space:code};localStorage.setItem(CFG,JSON.stringify(cfg));resetSync();go('reglages');await pullRemote()}return}
  const m=location.hash.match(/^#invite=([A-Za-z0-9_-]+)/);if(!m)return;
  let c;try{c=normCfg(JSON.parse(unb64u(m[1])))}catch{clear();alert('Lien d’invitation invalide.');return}
  if(!c.url||!c.key||!c.space){clear();alert('Lien d’invitation incomplet.');return}
  clear();inviteSheet(c,async()=>{cfg=c;localStorage.setItem(CFG,JSON.stringify(cfg));resetSync();go('reglages');await pullRemote()});}
/* ---------- Catégories ---------- */
const CAT_COL=['#6d8bff','#3ecf8e','#ffb547','#ff7ab6','#4ec9e0','#b48cff','#ff8a5c','#9bd25e','#8b94a8'];
const catList=l=>l==='fixed'?CAT_FIXED:CAT_MISC;
const catName=(l,k)=>(catList(l).find(c=>c[0]===k)||[,'Autre'])[1];
const catColor=(l,k)=>CAT_COL[Math.max(0,catList(l).findIndex(c=>c[0]===k))%CAT_COL.length];
const catOpts=(l,sel)=>catList(l).map(([k,n])=>`<option value="${k}" ${k===sel?'selected':''}>${n}</option>`).join('');
/* Puces radio : libellés et valeurs toujours échappés (prénoms, banques… viennent de la saisie) */
const chips=(name,opts,sel,label)=>`<fieldset class="chips"><legend>${esc(label)}</legend>${opts.map(([v,l,col])=>
  `<label><input type="radio" name="${esc(name)}" value="${esc(v)}" ${v===sel?'checked':''}>`+
  `<span ${col?`style="--cc:${esc(col)}"`:''}>${esc(l)}</span></label>`).join('')}</fieldset>`;
const paidOpts=()=>[['joint','Compte commun'],['p1',D.names.p1],['p2',D.names.p2]];
const forOpts=()=>[['common','Nous deux'],['p1',D.names.p1],['p2',D.names.p2]];
const paidName=k=>k==='joint'?'Compte commun':N(k);
/* Donut SVG accessible */
function donut(parts,total,center){const R=52,C=2*Math.PI*R,id='donut-'+Math.random().toString(36).slice(2,8);let off=0;const P=parts.filter(p=>p.v>0).sort((a,b)=>b.v-a.v);
  const segs=P.map(p=>{const len=p.v/total*C,s=`<circle class="donut-seg" data-name="${esc(p.name)}" r="${R}" cx="70" cy="70" fill="none" stroke="${p.col}" stroke-width="18" stroke-dasharray="${Math.max(0,len-2)} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 70 70)"/>`;off+=len;return s}).join('');
  return `<figure class="donut-w" data-donut-chart="${id}"><svg viewBox="0 0 140 140" width="140" height="140" role="img" aria-label="${esc(P.map(p=>`${p.name} ${eur(p.v)}`).join(', '))}"><circle r="${R}" cx="70" cy="70" fill="none" stroke="rgba(255,255,255,.06)" stroke-width="18"/>${segs}
   <text x="70" y="67" text-anchor="middle" style="fill:var(--mut)" font-size="10">${esc(center)}</text><text x="70" y="84" text-anchor="middle" style="fill:var(--txt)" font-size="15" font-weight="700">${eur(total).replace(/,\d\d/,'')}</text></svg>
   <figcaption class="sr-only">Répartition par catégorie, total ${eur(total)}</figcaption>
   <ul class="legend-l">${P.map((p,i)=>`<li class="${i===0?'sel':''}"><button type="button" data-donut data-name="${esc(p.name)}" data-value="${p.v}" data-pct="${(p.v/total*100).toFixed(1).replace('.',',')}" aria-pressed="${i===0}" aria-label="Afficher le détail ${esc(p.name)}"><i style="background:${p.col}"></i><span>${esc(p.name)}</span><b>${eur(p.v)}</b><small>${(p.v/total*100).toFixed(0)} %</small></button></li>`).join('')}</ul>
   <div class="donut-detail" aria-live="polite">${P[0]?`<b>${esc(P[0].name)}</b><span>${eur(P[0].v)} · ${(P[0].v/total*100).toFixed(1).replace('.',',')} % du total</span>`:'Aucune donnée'}</div></figure>`;
}
function catBreakdown(l,items){const m={};items.forEach(x=>m[x.category||'autre']=(m[x.category||'autre']||0)+x.amount);
  return Object.entries(m).map(([k,v])=>({key:k,name:catName(l,k),v,col:catColor(l,k)}))}
/* ---------- Équilibre : qui doit combien à qui (mois donné) ---------- */
// valeur positive = la personne 2 doit à la personne 1
function balance(m){const lines=[];let net=0;
  const owe=(payer,amount,forWho,split,label)=>{if(payer!=='p1'&&payer!=='p2')return;const other=payer==='p1'?'p2':'p1';
    const part=amount*(forWho==='common'?share(other,split):forWho===other?1:0);if(part<0.005)return;net+=payer==='p1'?part:-part;lines.push({label,from:other,to:payer,v:part})};
  D.fixed.forEach(f=>owe(f.paidBy,f.amount,'common',f.split,f.label));
  D.misc.filter(x=>x.date.startsWith(m)).forEach(x=>owe(x.paidBy,x.amount,x.for||'common',D.ratio,x.label));
  const pay=(from,to,v,label)=>{if(!v)return;net+=from==='p2'?-v:v;lines.push({label,from,to,v,pay:true})};
  if(D.transfer.amount)pay(D.transfer.from,D.transfer.from==='p1'?'p2':'p1',D.transfer.amount,D.transfer.label||'Virement');
  D.settlements.filter(s=>s.month===m).forEach(s=>pay(s.from,s.to,s.amount,'Règlement'));
  return{net:r2(net),lines};
}
function balanceCard(m){const b=balance(m),abs=Math.abs(b.net),from=b.net>0?'p2':'p1',to=b.net>0?'p1':'p2';
  return `<div class="card bal" aria-live="polite"><div class="row-b"><h2>${ic('swap',18)} Équilibre · ${monthLabel(m)}</h2></div>
   ${abs<0.01?`<p class="ok-t">Vous êtes à l’équilibre ce mois-ci.</p>${typeof debtTotals==='function'&&Math.abs(debtTotals().net)>=0.005?`<p class="mut debt-note">Hors « Dettes entre nous » : ${esc(debtSentence(debtTotals().net))}.</p>`:''}`:`<p class="bal-t"><b style="color:${COL[from]}">${esc(N(from))}</b> doit <b class="num" data-v="${abs}">${eur(abs)}</b> à <b style="color:${COL[to]}">${esc(N(to))}</b></p>
   ${typeof debtTotals==='function'&&Math.abs(debtTotals().net)>=0.005?`<p class="mut debt-note">Hors « Dettes entre nous » (${esc(debtSentence(debtTotals().net))}), réglées à part. Total tout compris : ${esc(debtSentence(r2(b.net+debtTotals().net)))}.</p>`:''}
   <button class="btn ghost" id="settle" data-month="${m}" data-from="${from}" data-to="${to}" data-amount="${abs}">Marquer comme réglé</button>`}
   ${b.lines.length?`<details><summary>Détail du calcul</summary><ul class="bal-l">${b.lines.map(l=>`<li><span>${esc(l.label)}</span><small>${l.pay?'payé':'part due'} ${esc(N(l.from))} → ${esc(N(l.to))}</small><b>${eur(l.v)}</b></li>`).join('')}</ul></details>`:'<p class="mut">Indique « Payé par » sur les charges et dépenses pour calculer l’équilibre.</p>'}</div>`}
function safeSpendCard(){const m=curMonth(),bud=D.budget[m]||0,spent=D.misc.filter(x=>x.date.startsWith(m)).reduce((s,x)=>s+x.amount,0),now=new Date(),ss=safeToSpend({budget:bud,spent,day:now.getDate(),daysInMonth:new Date(now.getFullYear(),now.getMonth()+1,0).getDate()});
  const head=`<div class="row-b"><h2 id="safeSpendH">${ic('wallet',18)} Reste à dépenser par jour</h2><button type="button" class="link" data-goto="budget" data-seg-to="diverses">Dépenses</button></div>`;
  if(ss.status==='no-budget')return `<section class="card safe-spend" aria-labelledby="safeSpendH">${head}<p class="mut">Définissez un budget de dépenses diverses du mois pour connaître votre reste à dépenser par jour.</p></section>`;
  if(ss.status==='over')return `<section class="card safe-spend over" aria-labelledby="safeSpendH">${head}<div class="ss-n neg">Budget dépassé de ${eur(ss.over)}</div><p class="neg" role="alert">${ic('alert',14)} Budget de ${eur(ss.budget)} déjà dépassé : ${eur(ss.spent)} dépensés. Projection de fin de mois au rythme actuel : ${eur(ss.projection)}.</p></section>`;
  return `<section class="card safe-spend" aria-labelledby="safeSpendH">${head}<div class="ss-n">${eur(ss.perDay)}<small> / jour</small></div>
   <p class="mut">Reste ${eur(ss.remaining)} à répartir sur ${ss.daysLeft} jour${ss.daysLeft>1?'s':''}, aujourd’hui inclus (${eur(ss.spent)} dépensés sur ${eur(ss.budget)}).</p>
   ${ss.status==='risk'?`<p class="warn-t">${ic('alert',14)} Au rythme actuel, projection de fin de mois : ${eur(ss.projection)}, au-dessus du budget de ${eur(ss.budget)}.</p>`:`<p class="mut">Projection de fin de mois au rythme actuel : ${eur(ss.projection)}.</p>`}</section>`}
/* ---------- Plafonds par catégorie (v13) ---------- */
const capsOf=(m,day,dim)=>categoryCaps(D.misc,m,D.catBudget,day,dim);
const CAP_TXT={over:'dépassé',risk:'rythme trop élevé',near:'presque atteint',ok:'dans les clous'};
function catCapsCard(m,day,dim){const L=capsOf(m,day,dim),isCur=m===curMonth();
  return `<section class="card" aria-labelledby="capsH"><div class="row-b"><h2 id="capsH">${ic('target',18)} Plafonds par catégorie</h2><button type="button" class="link" id="editCaps">${L.length?'Modifier':'Définir'}</button></div>
   ${L.length?`<div class="list caps">${L.map(c=>`<div class="item col cap-${c.status}"><span class="row-b"><b>${esc(catName('misc',c.key))}</b><span class="${c.status==='over'?'neg':c.status==='ok'?'mut':'warn-t'}">${CAP_TXT[c.status]}</span></span>
     ${bar(Math.min(100,c.pct),c.status==='over'?'over':'')}
     <small>${eur(c.spent)} sur ${eur(c.cap)} · ${c.left>=0?`reste ${eur(c.left)}${isCur?` · ${eur(c.perDay)}/jour`:''}`:`<span class="neg">dépassé de ${eur(-c.left)}</span>`}${isCur&&c.status==='risk'?` · projection ${eur(c.projection)}`:''}</small></div>`).join('')}</div>`
   :'<p class="mut">Facultatif : fixez un plafond mensuel pour une catégorie (ex. Restaurants) et l’appli vous alerte avant de le dépasser.</p>'}</section>`}
function capsSheet(){openSheet('Plafonds par catégorie',`<form id="fCaps"><p class="mut">Montant mensuel par catégorie de dépenses diverses. Laissez vide pour aucun plafond. Les plafonds valent pour tous les mois.</p>
   <div class="f2">${CAT_MISC.map(([k,n])=>`<label>${esc(n)} (€)<input name="${k}" inputmode="decimal" value="${+D.catBudget?.[k]>0?D.catBudget[k]:''}" placeholder="—"></label>`).join('')}</div>
   <button class="btn">Enregistrer</button></form>`,()=>$('#fCaps').addEventListener('submit',e=>{e.preventDefault();const f=fd(e.target),o={};CAT_MISC.forEach(([k])=>{const v=num(f[k]);if(v>0)o[k]=Math.round(v*100)/100});D.catBudget=o;closeSheet();save();toast('Plafonds enregistrés')}))}
function catAlertCard(){const now=new Date(),L=capsOf(curMonth(),now.getDate(),new Date(now.getFullYear(),now.getMonth()+1,0).getDate()).filter(c=>c.status!=='ok');if(!L.length)return'';
  return `<section class="card alert-card" aria-labelledby="capAlH"><div class="row-b"><h2 id="capAlH">${ic('alert',18)} Plafonds de catégorie</h2><button type="button" class="link" data-goto="budget" data-seg-to="diverses">Voir</button></div>
   <ul class="plain-list">${L.slice(0,3).map(c=>`<li><b>${esc(catName('misc',c.key))}</b> : ${c.status==='over'?`<span class="neg">dépassé de ${eur(-c.left)}</span> (${eur(c.spent)} / ${eur(c.cap)})`:c.status==='risk'?`reste ${eur(c.left)} (${eur(c.perDay)}/jour), projection ${eur(c.projection)} pour ${eur(c.cap)}`:`reste ${eur(c.left)} sur ${eur(c.cap)} (${eur(c.perDay)}/jour)`}</li>`).join('')}</ul></section>`}
/* ---------- Tableau de bord ---------- */
function nextCharges(n=5){if(typeof upcomingDebits==='function')return upcomingDebits(D,new Date(),n);
  const t=new Date(),today=t.getDate(),last=new Date(t.getFullYear(),t.getMonth()+1,0).getDate();
  return D.fixed.filter(f=>f.day).map(f=>{const q=nextChargeInDays(f.day,today,last);return{...f,day:q.day,inDays:q.inDays}}).sort((a,b)=>a.inDays-b.inDays).slice(0,n)}
function onboarding(){const steps=[[D.incomes.length,'Ajouter vos revenus','budget','revenus'],[D.fixed.length,'Ajouter vos charges fixes','budget','fixes'],[D.goals.length,'Créer un objectif','objectifs'],[sbOn(),'Synchroniser vos deux téléphones','reglages']];
  if(steps.every(x=>x[0]))return'';return `<div class="card"><h2>Pour bien démarrer</h2><ol class="steps">${steps.map(([ok,l,t,sg])=>`<li class="${ok?'done':''}"><button class="link" data-goto="${t}" ${sg?`data-seg-to="${sg}"`:''}>${ok?'✓ ':''}${l}</button></li>`).join('')}</ol></div>`}
function vAccueil(){
  const m=curMonth(),S=typeof coupleSummary==='function'?coupleSummary(m):null,a=S?S.a:summary('p1',m),b=S?S.b:summary('p2',m),rest=S?S.c.rest:a.rest+b.rest,rev=a.rev+b.rev,ep=a.ep+b.ep,bud=D.budget[m]||0,spent=D.misc.filter(x=>x.date.startsWith(m)).reduce((s,x)=>s+x.amount,0),C=compute();
  const goals=[...D.goals].map(g=>({g,p:g.target?Math.min(100,C.saved[g.id]/g.target*100):0})).sort((x,y)=>y.p-x.p).slice(0,4);
  const nc=nextCharges();
  // au plus 3 actions prioritaires en tête (découvert, plafonds, échéances d'assurance, valorisations, intérêts, bilan) ; le reste dans « Plus »
  const acts=[annualLateCard(),reminderCard(),accountAlertCard(),catAlertCard(),insRemindCard(),remindCard(),interestCard(),reportCard()].filter(Boolean),top=acts.slice(0,3),rest3=acts.slice(3);
  const moreBits=[rest3.length?`${rest3.length} autre${rest3.length>1?'s':''} action${rest3.length>1?'s':''}`:'','équilibre','prélèvements','objectifs','activité'].filter(Boolean);
  return `<p class="hello">${me?`Bonjour ${esc(N(me))}`:'Bonjour'} · ${new Date().toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'})}</p>
  <div class="card hero"><small>Reste à vivre du couple · ${monthLabel(m)}</small><div class="hero-n">${money(rest,rest<0?'neg':'')}</div>
   <div class="hero-grid"><div><small>Revenus</small>${money(rev)}</div><div><small>Épargné ce mois</small>${money(ep)}</div>
   <div><small>Dépenses diverses</small>${money(spent)}${bud?`<small> / ${eur(bud)}</small>`:''}</div><div><small>Taux d’épargne</small><span class="num">${rev?(ep/rev*100).toFixed(0):0} %</span></div></div>
   ${S&&typeof ravHeroDetail==='function'?ravHeroDetail(S.c):''}
   ${bud?bar(spent/bud*100,spent>bud?'over':''):''}</div>
  ${safeSpendCard()}
  <button class="btn wide" id="quickAdd">${ic('plus',18)} Ajouter une dépense</button>
  ${spaceMoved?`<div class="card"><p class="neg">${esc(MOVED_MSG)}</p><button class="btn ghost" data-goto="reglages">Réglages</button></div>`:''}
  ${onboarding()}${top.join('')}
  <details class="more" id="homeMore" ${homeMoreOpen?'open':''}><summary><span>Plus</span><small>${moreBits.join(' · ')}</small></summary>
  ${rest3.join('')}${tipsCard()}
  ${D.fixed.length||D.misc.length||D.settlements.length||D.transfer.amount?balanceCard(m):''}
  ${typeof debtCard==='function'?debtCard():''}
  ${sec('Prochains prélèvements',`<button class="link" data-goto="budget" data-seg-to="fixes">Tout voir</button>`)}
  <div class="list">${nc.map(f=>{const when=f.inDays===0?'Aujourd’hui':f.inDays===1?'Demain':`Dans ${f.inDays} jours`;
    const who=f.kind==='annual'?'échéance annuelle':f.kind==='loan'?(f.inFixed?'crédit (déjà en charges)':'crédit'):(typeof paidName==='function'?paidName(f.paidBy):'');
    return `<div class="item"><span class="day" aria-hidden="true">${f.day}</span><span class="grow"><b>${esc(f.label)}</b><small>${when}${who?` · ${esc(who)}`:''}</small></span>${money(f.amount)}</div>`}).join('')||empty('calendar','Ajoute des charges avec un jour de prélèvement.')}</div>
  ${sec('Objectifs',`<button class="link" data-goto="objectifs">Tout voir</button>`)}
  <div class="list">${goals.map(({g,p})=>`<button class="item col" data-edit-goal="${esc(g.id)}"><span class="row-b"><b>${esc(g.name)}</b><span class="pct" style="--pc:${COL[g.owner]}">${p.toFixed(0)} %</span></span>${bar(p,p>=100?'done':'')}<small>${eur(C.saved[g.id])} sur ${eur(g.target)}</small></button>`).join('')||empty('target','Aucun objectif pour l’instant.')}</div>
  <nav class="shortcuts" aria-label="Raccourcis"><button data-goto="assurances">${ic('shield',18)}<span>Assurances</span></button><button data-goto="epargne" data-scroll="sec-interets">${ic('trend',18)}<span>Intérêts</span></button><button data-goto="bilans">${ic('chart',18)}<span>Bilans</span></button><button data-goto="budget" data-seg-to="comptes">${ic('wallet',18)}<span>Comptes</span></button><button data-goto="patrimoine">${ic('home',18)}<span>Patrimoine</span></button><button data-goto="annuel">${ic('piggy',18)}<span>Bilan annuel</span></button><button data-goto="projets">${ic('target',18)}<span>Projets</span></button></nav>
  ${sec('Activité récente',`<button class="link" data-goto="activite">Historique</button>`)}
  <div class="list">${D.history.slice(0,4).map(histItem).join('')||empty('repeat','Les modifications apparaîtront ici.')}</div></details>`;
}
/* ---------- Historique ---------- */
const KIND={months:'Épargne',goals:'Objectif',fixed:'Charge',misc:'Dépense',placements:'Placement',accounts:'Compte',insurances:'Assurance',interests:'Intérêts',movements:'Mouvement',debts:'Dette',imports:'Relevé',reports:'Bilan',tripExp:'Dépense voyage',dismissed:'Conseil masqué',valuations:'Valorisation',incomes:'Revenu',settlements:'Règlement',names:'Prénoms',births:'Dates de naissance',tax:'Situation fiscale',ratio:'Répartition',transfer:'Virement',budget:'Budget'};
const OP={add:'a ajouté',edit:'a modifié',del:'a supprimé'};
function ago(t){const s=(Date.now()-t)/1000;if(s<60)return'à l’instant';if(s<3600)return`il y a ${Math.floor(s/60)} min`;if(s<86400)return`il y a ${Math.floor(s/3600)} h`;return new Date(t).toLocaleDateString('fr-FR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}
function histItem(h){const lab=h.kind==='budget'?monthLabel(h.label):['names','ratio','transfer'].includes(h.kind)?'':h.kind==='months'?monthLabel(h.label):h.label;
  return `<div class="item"><span class="avatar" style="--pc:${COL[h.by]||'var(--mut)'}">${ic(h.op==='del'?'trash':h.op==='add'?'plus':'edit',16)}</span><span class="grow"><b>${esc(h.by?N(h.by):'Quelqu’un')} ${OP[h.op]} ${esc((KIND[h.kind]||'').toLowerCase())}</b><small>${esc(lab)}${lab?' · ':''}${ago(h.t)}</small></span></div>`}
let histF={who:'',q:''};
function vActivite(){const q=histF.q.toLowerCase(),L=D.history.filter(h=>(!histF.who||h.by===histF.who)&&(!q||(h.label+' '+KIND[h.kind]).toLowerCase().includes(q)));
  return `<div class="filters" role="search"><label class="search">${ic('search',16)}<input type="search" id="histQ" placeholder="Rechercher" value="${esc(histF.q)}" aria-label="Rechercher dans l’historique"></label>
   ${chips('histWho',[['','Tous'],['p1',D.names.p1],['p2',D.names.p2]],histF.who,'Auteur')}</div>
  <p class="mut" aria-live="polite">${L.length} modification${L.length>1?'s':''}</p><div class="list">${L.slice(0,200).map(histItem).join('')||empty('repeat','Aucune modification.')}</div>`}
/* ---------- Évolution de l'épargne ---------- */
function savingsChart(){const L=[...D.months].sort((a,b)=>a.month.localeCompare(b.month)).slice(-12);if(L.length<1)return'';
  let cum=0;const pts=L.map(x=>{const total=x.a+x.b;cum+=total;return{label:monthLabel(x.month),short:new Date(x.month+'-01T12:00').toLocaleDateString('fr-FR',{month:'short'}),values:{p1:x.a,p2:x.b,cum},detail:`Total du mois : ${eur(total)} · cumul sur la période : ${eur(cum)}`}});
  return `<div class="card"><h2>${ic('trend',18)} Évolution de l’épargne</h2>${interactiveChart({title:'Évolution de l’épargne mensuelle',type:'bars',series:[{key:'p1',name:N('p1'),color:'#4ea8ff'},{key:'p2',name:N('p2'),color:'#ff7ab6'}],lineSeries:[{key:'cum',name:'Cumul',color:'#3ecf8e'}],points:pts})}</div>`;
}
/* ---------- Choix de la personne/* ---------- Choix de la personne sur cet appareil ---------- */
function whoSheet(){openSheet('Qui utilise cet appareil ?',`<p class="mut">Sert à signer vos modifications dans l’historique. Modifiable dans Réglages.</p>
  <div class="two">${['p1','p2'].map(k=>`<button class="card who" data-me="${k}" style="--pc:${COL[k]}"><span class="avatar big">${esc(N(k)[0]||'?')}</span><b>${esc(N(k))}</b></button>`).join('')}</div>`)}

/* ---------- Navigation, feuilles modales, animations ---------- */
/* ---------- Âge & impôt (estimations) ---------- */
function ageOf(k,at=new Date()){const b=D.births?.[k];if(!b)return null;const d=new Date(b+'T12:00');let a=at.getFullYear()-d.getFullYear();if(at.getMonth()<d.getMonth()||(at.getMonth()===d.getMonth()&&at.getDate()<d.getDate()))a--;return a}
function annualIncome(k){const y=String(new Date().getFullYear());let sal=0,other=0;D.incomes.filter(i=>i.person===k).forEach(i=>{const v=i.recurring?i.amount*12:(i.month||'').startsWith(y)?i.amount:0;if(i.type==='autre')other+=v;else sal+=v});return{sal,other}}
function taxNow(){const P=RATES?.incomeTax;if(!P)return null;const inc={p1:annualIncome('p1'),p2:annualIncome('p2')};if(!(inc.p1.sal+inc.p1.other+inc.p2.sal+inc.p2.other))return null;
  const t=taxEstimate(inc,D.tax||{},P);t.inc=inc;t.mode=D.tax?.mode||'separe';t.tmi={p1:t.mode==='commune'?t.com.tmi:t.sep.p1.tmi,p2:t.mode==='commune'?t.com.tmi:t.sep.p2.tmi};return t}
const TAX_DISC='Estimation approximative à partir des revenus saisis ici (montants supposés nets imposables). Ne tient pas compte des prélèvements sociaux, des réductions et crédits d’impôt, des revenus du patrimoine ni des cas particuliers. Pour un calcul exact, utilisez le simulateur officiel ou votre avis d’impôt.';
function taxCard(){const P=RATES?.incomeTax;if(!P)return'';const t=taxNow(),x=D.tax||{};
  const form=`<form id="fTax" class="f2"><label>Situation<select name="mode"><option value="separe" ${x.mode!=='commune'?'selected':''}>Célibataires</option><option value="commune" ${x.mode==='commune'?'selected':''}>Pacsés / mariés</option></select></label>
   <label>Enfants à charge<input name="children" type="number" min="0" max="10" inputmode="numeric" value="${+x.children||0}"></label>
   ${x.mode!=='commune'&&+x.children?`<label>Enfants rattachés à<select name="childOf">${ownerOpts(x.childOf||'p1',false)}</select></label>`:''}</form>`;
  if(!t)return `<div class="card tax-card"><h2>${ic('calc',18)} Impôt sur le revenu (estimation)</h2>${form}<p class="mut">Ajoutez des revenus pour voir l’estimation.</p></div>`;
  const row=(lab,r)=>`<li><span>${lab}<small>${eur(r.R)} imposables · ${String(r.parts).replace('.',',')} part${r.parts>1?'s':''} · TMI ${r.tmi} %${r.decote?` · décote ${eur(r.decote)}`:''}</small></span><b>${eur(r.net)}<small>${r.avg.toFixed(1).replace('.',',')} % moyen</small></b></li>`;
  const best=Math.abs(t.diff)<1?'Les deux situations donnent le même impôt estimé.':t.diff>0?`L’imposition commune serait plus légère d’environ ${eur(t.diff)} par an.`:`Deux déclarations séparées seraient plus légères d’environ ${eur(-t.diff)} par an.`;
  return `<div class="card tax-card"><h2>${ic('calc',18)} Impôt sur le revenu ${P.year} (estimation)</h2>${form}
   <div class="hero-grid"><div><small>Impôt estimé (${t.mode==='commune'?'commune':'séparée'})</small><span class="num">${eur(t.mode==='commune'?t.com.net:t.sep.total)}</span></div><div><small>Soit par mois</small><span class="num">${eur((t.mode==='commune'?t.com.net:t.sep.total)/12)}</span></div></div>
   <h3>Imposition séparée vs commune</h3><ul class="bal-l">${row(esc(N('p1'))+' seul(e)',t.sep.p1)}${row(esc(N('p2'))+' seul(e)',t.sep.p2)}<li><span><b>Total séparé</b></span><b>${eur(t.sep.total)}</b></li>${row('Imposition commune',t.com)}</ul>
   <p>${best} <small class="mut">Le choix du PACS ou du mariage ne se résume pas à l’impôt.</small></p>
   <details><summary>Détail du calcul</summary><p class="mut">Revenus annuels = revenus mensuels récurrents × 12 + revenus ponctuels de l’année. Abattement de ${P.proDeduction.rate} % pour frais professionnels sur salaires et primes (min ${eur(P.proDeduction.min)}, max ${eur(P.proDeduction.max)} par personne), barème progressif ${P.year} sur les revenus ${P.incomeYear} (${P.brackets.map(b=>b.rate+' %').join(', ')}), quotient familial plafonné (${eur(P.qfCapPerHalfPart)} par demi-part), décote. TMI = taux marginal d’imposition. Source : <a href="${P.source}" target="_blank" rel="noopener">${P.sourceName}</a>.</p></details>
   <p class="disclaimer" role="note">${ic('info',14)} ${TAX_DISC} <a href="https://simulateur-ir-ifi.impots.gouv.fr/" target="_blank" rel="noopener">Simulateur impots.gouv.fr</a></p></div>`}
document.addEventListener('change',e=>{const f=e.target.closest('#fTax');if(!f)return;const v=fd(f);D.tax={mode:v.mode==='commune'?'commune':'separe',children:Math.max(0,Math.min(10,parseInt(v.children)||0)),childOf:v.childOf||D.tax?.childOf||'p1'};save();toast('Situation fiscale enregistrée')});
function ageTips(add){const AR=RATES?.ageRules,y=new Date().getFullYear();if(!AR)return;const t=taxNow();
  ['p1','p2'].forEach(k=>{const age=ageOf(k);if(age==null)return;const nm=N(k),by=+D.births[k].slice(0,4),own=type=>D.placements.some(p=>p.type===type&&p.owner===k),lj=AR.livretJeune,endY=by+lj.closeYearOfAge;
    // Livret Jeune 12-25 ans
    const LJ=D.placements.find(p=>p.type==='livretJeune'&&p.owner===k);
    if(LJ){if(y>endY)add('lj-over-'+k,'warn',`Livret Jeune de ${nm} : plus éligible`,'Le Livret Jeune est réservé aux 12-25 ans ; il doit être clôturé au plus tard le 31 décembre de l’année des 25 ans. Contactez votre banque pour savoir où l’argent sera versé.',`${nm} a ${age} ans (25 ans en ${by+25}).`,lj.source);
      else if(y>=endY-1)add('lj-end-'+k,y===endY?'warn':'info',`Livret Jeune de ${nm} : fin le 31/12/${endY}`,'Le Livret Jeune est clôturé au plus tard le 31 décembre de l’année des 25 ans. Anticipez la destination de cette épargne (un autre livret disponible, par exemple).',`${nm} a ${age} ans, ${eur(placValue(LJ))} sur le livret ; clôture au plus tard le 31 décembre ${endY}.`,lj.source)}
    else if(age>=lj.minAge&&y<=endY)add('lj-elig-'+k,'info',`${nm} peut encore ouvrir un Livret Jeune`,`Réservé aux 12-25 ans, il est plafonné à ${eur(RATES.ceilings?.livretJeune?.amount||1600)}, son taux est au moins celui du Livret A et ses intérêts sont exonérés d’impôt.`,`${nm} a ${age} ans : éligible jusqu’au 31 décembre ${endY}.`,lj.source);
    // Prendre date : PEA (5 ans) et assurance vie (8 ans)
    if(age>=18&&!own('pea'))add('pea-date-'+k,'info','Prendre date avec un PEA',`Les gains d’un PEA sont exonérés d’impôt sur le revenu (hors prélèvements sociaux) après ${AR.pea.years} ans de détention, délai qui court dès l’ouverture. Certains l’ouvrent donc tôt avec un petit versement, sans obligation d’investir davantage. Un PEA est investi en actions : risque de perte en capital. Le choix des supports se fait avec votre banque.`,`${nm} a ${age} ans et n’a pas de PEA enregistré : ouvert aujourd’hui, le délai de ${AR.pea.years} ans serait atteint en ${y+AR.pea.years}.`,AR.pea.source);
    if(age>=18&&!D.placements.some(p=>p.type==='av'&&(p.owner===k||p.owner==='common')))add('av-date-'+k,'info','Prendre date avec une assurance vie',`Après ${AR.av.years} ans, les gains retirés d’une assurance vie bénéficient d’un abattement annuel d’impôt sur le revenu. L’antériorité compte à partir du premier versement. Selon les supports choisis (fonds euros ou unités de compte), le capital peut être garanti ou non : à voir avec votre banque ou assureur.`,`${nm} a ${age} ans et n’a pas d’assurance vie enregistrée : ouverte aujourd’hui, elle aurait ${AR.av.years} ans en ${y+AR.av.years}.`,AR.av.source);
    // PER : économie d'impôt estimée selon la TMI
    const PR=RATES.per;if(t&&PR){const tmi=t.tmi[k],inc=t.inc[k],netPro=Math.max(0,inc.sal-proDeduct(inc.sal,RATES.incomeTax)),plaf=Math.round(Math.min(PR.max,Math.max(PR.min,netPro*PR.rate/100))),per=D.placements.find(p=>p.type==='per'&&p.owner===k),
      v=per&&per.monthly?Math.min(plaf,per.monthly*12):Math.min(plaf,1200),eco=Math.round(v*tmi/100),yrs=Math.max(0,AR.retirementAge-age);
      if(tmi>=30)add('per-'+k,'info',`PER : avantage fiscal pour ${nm} (TMI ${tmi} %)`,`Les versements sur un PER sont déductibles du revenu imposable dans la limite d’un plafond ; l’économie d’impôt est d’environ versement × TMI. En contrepartie, l’argent est bloqué jusqu’à la retraite (sauf cas de déblocage anticipé, comme l’achat de la résidence principale) et il est imposé à la sortie. C’est surtout intéressant à partir d’une TMI de 30 %. Le choix du contrat et des supports se fait avec votre banque ou un conseiller.`,
        `TMI estimée ${tmi} %. Pour ${eur(v)} versés sur l’année, économie d’impôt estimée ≈ ${eur(eco)}. Plafond estimé à partir de vos revenus actuels : ${eur(plaf)} (10 % des revenus d’activité nets saisis, entre ${eur(PR.min)} et ${eur(PR.max)}). Le plafond fiscal réel est calculé sur les revenus d’activité de l’année précédente, figure sur votre avis d’impôt et peut inclure les reliquats des 3 années précédentes${t.mode==='commune'?' ; en imposition commune, les plafonds non utilisés peuvent être mutualisés entre conjoints (à vérifier sur l’avis)':''}. À ${age} ans, l’épargne serait bloquée environ ${yrs} ans.`,PR.source);
      else if(per&&per.monthly)add('per-low-'+k,'info',`PER de ${nm} : avantage fiscal limité à TMI ${tmi} %`,`À une TMI de ${tmi} %, la déduction des versements fait économiser peu d’impôt, alors que l’argent reste bloqué jusqu’à la retraite et qu’il est imposé à la sortie. Faites le point avec votre banque ou un conseiller.`,
        `${eur(per.monthly*12)} versés par an : économie estimée ≈ ${eur(Math.round(Math.min(plaf,per.monthly*12)*tmi/100))} (plafond estimé sur vos revenus actuels ; le plafond réel, sur l’avis d’impôt, dépend des revenus de l’année précédente). À ${age} ans, blocage environ ${yrs} ans.`,PR.source);
      // Horizon long terme
      if(yrs>=25&&age>=18&&!['av','pea','per','cto'].some(own))add('horizon-'+k,'info',`Horizon long terme pour ${nm}`,'Plus l’horizon est long, plus une épargne de long terme a le temps de traverser les variations des marchés. Les livrets restent adaptés à l’épargne de précaution et aux projets proches. Pour définir une répartition adaptée à votre situation et à votre tolérance au risque, parlez-en à votre banque ou à un conseiller.',`${nm} a ${age} ans, soit environ ${yrs} ans avant l’âge légal de départ en retraite (${AR.retirementAge} ans) ; toute son épargne enregistrée est sur des livrets.`)}})}
/* ---------- Conseils pédagogiques (génériques, jamais de conseil en investissement personnalisé) ---------- */
const SP='https://www.service-public.gouv.fr/particuliers/vosdroits/';
const LIVRETS=['livretA','ldds','lep','livretJeune','cel'];
const TIP_DISCLAIMER='Informations pédagogiques générales calculées à partir de vos saisies. Ce ne sont pas des conseils en investissement : pour choisir un placement (fonds, actions, ETF, répartition…), adressez-vous à votre banque ou à un conseiller financier.';
const yearsSince=d=>{const a=new Date(d+'T12:00'),n=new Date();return (n-a)/(365.25*864e5)};
function avgMisc(n=3){const m=curMonth(),[y,mo]=m.split('-').map(Number),L=[];for(let i=1;i<=n;i++){const d=new Date(y,mo-1-i,15),k=localMonth(d);L.push(D.misc.filter(x=>x.date.startsWith(k)).reduce((s,x)=>s+x.amount,0))}
  const used=L.filter(v=>v>0);return{avg:used.length?used.reduce((a,b)=>a+b,0)/used.length:0,months:used.length}}
function tips(){const T=[],m=curMonth(),a=summary('p1',m),b=summary('p2',m),rev=a.rev+b.rev,ep=a.ep+b.ep,rest=a.rest+b.rest,
  fixed=D.fixed.reduce((s,f)=>s+f.amount,0),spent=D.misc.filter(x=>x.date.startsWith(m)).reduce((s,x)=>s+x.amount,0),am=avgMisc(),monthly=fixed+am.avg,CE=RATES?.ceilings||{};
  const add=(key,level,title,text,why,link)=>T.push({key,level,title,text,why,link});
  // 1. Épargne de précaution
  const precau=D.placements.filter(p=>LIVRETS.includes(p.type)).reduce((s,p)=>s+placValue(p),0);
  if(monthly>0){const mo=precau/monthly;
    if(mo<3)add('precaution-low','warn','Épargne de précaution à constituer','Un repère souvent cité est de garder l’équivalent de 3 à 6 mois de dépenses sur des livrets disponibles à tout moment, pour faire face aux imprévus.',
      `Vos livrets totalisent ${eur(precau)}, soit ${mo.toFixed(1).replace('.',',')} mois de dépenses (${eur(monthly)}/mois de charges fixes${am.months?' et dépenses diverses moyennes':''}). Objectif indicatif : ${eur(monthly*3)} à ${eur(monthly*6)}.`);
    else if(mo<=6)add('precaution-ok','ok','Épargne de précaution en place','Votre réserve disponible se situe dans la fourchette habituelle de 3 à 6 mois de dépenses.',`${eur(precau)} sur vos livrets, soit ${mo.toFixed(1).replace('.',',')} mois de dépenses (${eur(monthly)}/mois).`);
    else add('precaution-high','info','Réserve de précaution au-delà de 6 mois','Au-delà de 6 mois de dépenses, une partie de cette épargne pourrait servir vos projets à plus long terme. Pour savoir comment, parlez-en à votre banque ou à un conseiller.',
      `${eur(precau)} sur vos livrets, soit ${mo.toFixed(1).replace('.',',')} mois de dépenses (${eur(monthly)}/mois) ; 6 mois représentent ${eur(monthly*6)}.`)}
  // 2-3. Plafonds réglementaires
  D.placements.forEach(p=>{const c=CE[p.type];if(!c||p.type==='pea')return;const v=placValue(p),nm=p.name||ptype(p.type)[1],who=N(p.owner);
    if(v>=c.amount)add('ceil-full-'+p.id,'warn',`${nm} : solde au plafond de versement`,`Le plafond réglementaire de ${eur(c.amount)} s’apprécie sur les versements, hors intérêts capitalisés : votre solde peut donc le dépasser grâce aux intérêts, sans que cela bloque leur versement. En revanche, un nouveau versement qui ferait dépasser le plafond des dépôts sera refusé par la banque${p.monthly?' : votre versement mensuel risque de ne plus passer':''}. L’application compare le solde (intérêts inclus) à ce plafond, faute d’historique complet des versements : considérez cette alerte comme un signal à vérifier auprès de la banque.`,
      `Solde ${eur(v)} sur ce placement (${esc(who)})${p.monthly?`, versement prévu ${eur(p.monthly)}/mois`:''}.`,c.source);
    else if(v>=c.amount*0.9||(p.monthly>0&&(c.amount-v)/p.monthly<=6))add('ceil-near-'+p.id,'info',`${nm} : plafond de versement bientôt atteint`,`Le plafond de versement est de ${eur(c.amount)} (hors intérêts capitalisés, qui peuvent le dépasser). Pensez à prévoir où iront vos versements ensuite.`,
      `Solde ${eur(v)} aujourd’hui (intérêts inclus), soit ${eur(c.amount-v)} sous le plafond${p.monthly>0?` : environ ${Math.max(1,Math.ceil((c.amount-v)/p.monthly))} mois au rythme de ${eur(p.monthly)}/mois`:''}.`,c.source)});
  // PEA : plafond de 150 000 € sur les versements (pas sur la valorisation, qui peut le dépasser avec les gains)
  D.placements.filter(p=>p.type==='pea').forEach(p=>{const c=CE.pea;if(!c)return;const inv=+p.invested||0;if(!(inv>0))return;const nm=p.name||ptype(p.type)[1],who=N(p.owner);
    if(inv>=c.amount)add('ceil-full-'+p.id,'warn',`${nm} : plafond de versements PEA atteint`,`Les versements en espèces sur un PEA sont plafonnés à ${eur(c.amount)} au total (les gains peuvent faire dépasser cette somme en valorisation, ce n’est pas un dépassement). Aucun nouveau versement en espèces n’est possible.`,
      `Total versé saisi : ${eur(inv)} (${esc(who)}), valorisation ${eur(placValue(p))}.`,c.source);
    else if(inv>=c.amount*0.9||(p.monthly>0&&(c.amount-inv)/p.monthly<=6))add('ceil-near-'+p.id,'info',`${nm} : plafond de versements PEA bientôt atteint`,`Les versements en espèces sur un PEA sont plafonnés à ${eur(c.amount)} au total ; la valorisation peut dépasser ce montant avec les gains.`,
      `Total versé saisi : ${eur(inv)}, reste ${eur(c.amount-inv)} de versements possibles${p.monthly>0?` : environ ${Math.max(1,Math.ceil((c.amount-inv)/p.monthly))} mois à ${eur(p.monthly)}/mois`:''}.`,c.source)});
  // Compte courant : argent non affecté chaque mois
  if(rev>0){const left=rest-spent;if(left>rev*0.25&&left>300)add('idle-'+m,'info','De l’argent reste sur le compte courant','Un compte courant ne rapporte rien. Si ce surplus se répète chaque mois, vous pouvez l’affecter à un objectif ou à un livret disponible.',
    `Ce mois-ci : ${eur(rev)} de revenus, ${eur(fixed)} de charges, ${eur(ep)} épargnés et ${eur(spent)} de dépenses diverses : il reste ${eur(left)} non affectés (${Math.round(left/rev*100)} % des revenus).`)}
  // 4. LEP sous conditions de revenus
  const LI=RATES?.lepIncome,txL=LI&&typeof taxNow==='function'?taxNow():null;
  ['p1','p2'].forEach(k=>{if(D.placements.some(p=>p.type==='lep'&&p.owner===k))return;const inc=incomeOf(k,m);if(!inc)return;
    // Éligibilité estimée : RFR du foyer approché à partir des revenus saisis. On n'affiche le conseil que s'il est proche ou sous le plafond.
    let est=null,ceil=null;
    if(txL&&RATES?.incomeTax){const R=x=>Math.max(0,x.sal-proDeduct(x.sal,RATES.incomeTax))+x.other;
      if(txL.mode==='commune'){est=R(txL.inc.p1)+R(txL.inc.p2);ceil=txL.com.parts<=1.5?LI.rfr1part:LI.rfr2parts}
      else{est=R(txL.inc[k]);ceil=txL.sep[k].parts<=1.5?LI.rfr1part:LI.rfr2parts}}
    if(est!=null&&ceil&&est>ceil*1.1)return; // revenu estimé nettement au-dessus du plafond : pas de conseil LEP
    add('lep-'+k,'info',`LEP : ${N(k)} y a peut-être droit`,`Le Livret d’épargne populaire est réservé aux revenus modestes. Son taux (${currentRate('lep')?pct(currentRate('lep').rate):'—'}) est fixé par l’État et il est plafonné à ${eur(CE.lep?.amount||10000)}. L’éligibilité dépend du revenu fiscal de référence du foyer (avis d’imposition, revenus N-2 ou N-1) : c’est la banque qui la vérifie.`,
      `${N(k)} n’a pas de LEP enregistré.${est!=null&&ceil?` Revenu fiscal estimé à partir de vos revenus saisis : environ ${eur(est)}, proche ou sous le plafond ${LI.year} de ${eur(ceil)} utilisé ici (${LI.rfr1part===ceil?'1 part':'2 parts'} ; le plafond exact dépend de vos parts et figure sur l’avis).`:''} Plafonds ${LI?.year||''} en métropole : ${LI?eur(LI.rfr1part):'—'} de revenu fiscal de référence pour 1 part, ${LI?eur(LI.rfr2parts):'—'} pour 2 parts.`,LI?.source||SP+'F2367')});
  // 5. Ordre de remplissage des livrets par taux
  ['p1','p2'].forEach(k=>{const mine=D.placements.filter(p=>p.owner===k&&LIVRETS.includes(p.type)).map(p=>({p,r:rateInfo(p).rate||0,room:CE[p.type]?CE[p.type].amount-placValue(p):Infinity}));
    mine.filter(x=>x.p.monthly>0).forEach(lo=>{const hi=mine.filter(x=>x.r>lo.r+0.001&&x.room>0).sort((a,b)=>b.r-a.r)[0];if(!hi)return;
      add(`order-${lo.p.id}-${hi.p.id}`,'info','Ordre de remplissage des livrets',`À disponibilité équivalente, les livrets réglementés se remplissent souvent du taux le plus élevé au plus faible, dans la limite de chaque plafond.`,
        `${N(k)} verse ${eur(lo.p.monthly)}/mois sur ${esc(lo.p.name||ptype(lo.p.type)[1])} (${pct(lo.r)}) alors que ${esc(hi.p.name||ptype(hi.p.type)[1])} rapporte ${pct(hi.r)} et n’est pas plein (${hi.room===Infinity?'pas de plafond':`encore ${eur(hi.room)}`}).`)})});
  // 6. PEL de plus de 10 / 15 ans
  const PR=RATES?.pelRules||{noDepositAfterYears:10,endAfterYears:15,endFrom:'2011-03-01'};
  D.placements.filter(p=>p.type==='pel'&&p.openDate).forEach(p=>{const y=yearsSince(p.openDate),nm=p.name||'PEL';
    if(y>=PR.endAfterYears&&p.openDate>=PR.endFrom)add('pel15-'+p.id,'warn',`${nm} : plus de 15 ans`,'Au bout de 15 ans, un PEL ouvert depuis mars 2011 devient un livret d’épargne ordinaire, rémunéré au taux libre de la banque et non plus au taux du contrat. Renseignez-vous auprès de votre banque sur le nouveau taux.',
      `Ouvert le ${frDate(p.openDate)} (${Math.floor(y)} ans), taux du contrat ${pct(p.rate||0)}.`,PR.source);
    else if(y>=PR.noDepositAfterYears)add('pel10-'+p.id,'info',`${nm} : plus de 10 ans`,`Après 10 ans, il n’est plus possible de verser sur un PEL ; il continue de produire des intérêts au taux du contrat${p.openDate>=PR.endFrom?` jusqu’à ses 15 ans (${frDate(String(+p.openDate.slice(0,4)+15)+p.openDate.slice(4))})`:''}.`,
      `Ouvert le ${frDate(p.openDate)} (${Math.floor(y)} ans)${p.monthly?`, versement prévu ${eur(p.monthly)}/mois qui ne pourra plus être fait`:''}.`,PR.source)});
  // 7. Taux d'épargne faible
  if(rev>0&&ep/rev<0.1)add('rate-'+m,'info','Taux d’épargne faible ce mois-ci','Mettre de côté une part fixe des revenus dès leur arrivée (épargne « automatique ») aide à épargner régulièrement, même un petit montant.',
    `${eur(ep)} épargnés sur ${eur(rev)} de revenus en ${monthLabel(m)}, soit ${(ep/rev*100).toFixed(1).replace('.',',')} %. Repère courant : 10 % ou plus.`);
  // 8. Objectif en retard
  const C=compute(),[cy,cm]=m.split('-').map(Number);
  D.goals.filter(g=>g.date&&g.target).forEach(g=>{const left=g.target-(C.saved[g.id]||0);if(left<=0)return;const [gy,gm]=g.date.split('-').map(Number),n=(gy-cy)*12+gm-cm;
    const last=[...D.months].sort((x,y)=>y.month.localeCompare(x.month)).slice(0,3),pace=last.length?last.reduce((s,mo)=>s+['p1','p2'].reduce((t,k)=>t+(C.res[mo.id]?.[k]?.alloc?.[g.id]||0),0),0)/last.length:0;
    if(n<=0)add('goal-late-'+g.id,'warn',`« ${g.name} » : échéance dépassée`,'L’échéance est passée sans que l’objectif soit atteint. Vous pouvez la repousser ou ajuster le montant visé.',`Il manque ${eur(left)} sur ${eur(g.target)} (échéance ${monthLabel(g.date)}).`);
    else{const need=left/n;if(pace<need*0.9)add('goal-slow-'+g.id,'info',`« ${g.name} » : rythme insuffisant`,'Au rythme actuel, l’objectif ne sera pas atteint à la date prévue. Augmenter l’épargne mensuelle, repousser la date ou revoir le montant permet de le rendre atteignable.',
      `Il manque ${eur(left)} en ${n} mois, soit ${eur(need)}/mois ; ces derniers mois : ${eur(pace)}/mois en moyenne.`)}});
  // 9. Reste à vivre négatif
  if(rev>0&&rest<0)add('rest-'+m,'warn','Reste à vivre négatif','Vos charges fixes et votre épargne prévue dépassent vos revenus du mois. Revoir les charges ou réduire temporairement l’épargne évite le découvert.',
    `Revenus ${eur(rev)} − charges ${eur(fixed)} − épargne ${eur(ep)} = ${eur(rest)}.`);
  // 10. Charges en hausse
  if(am.months>=2&&am.avg>0&&spent>am.avg*1.2&&spent-am.avg>50)add('misc-up-'+m,'info','Dépenses diverses en hausse','Vos dépenses diverses de ce mois dépassent nettement votre moyenne récente. Un coup d’œil aux catégories permet de repérer ce qui a changé.',
    `${eur(spent)} en ${monthLabel(m)} contre ${eur(am.avg)} en moyenne sur les ${am.months} mois précédents (+${Math.round((spent/am.avg-1)*100)} %).`);
  const recent=D.fixed.filter(f=>f.c>Date.now()-31*864e5&&f.c>1e12);if(recent.length&&D.fixed.length>recent.length){const s=recent.reduce((t,f)=>t+f.amount,0);
    add('fixed-up-'+recent.map(f=>f.id).join('-'),'info','Charges fixes en hausse','De nouvelles charges récurrentes pèsent sur chaque mois à venir. Vérifiez qu’elles sont toutes nécessaires (abonnements, assurances…).',
      `${recent.length} charge${recent.length>1?'s':''} ajoutée${recent.length>1?'s':''} ce mois-ci : +${eur(s)}/mois, soit ${Math.round(s/Math.max(1,fixed-s)*100)} % de plus.`)}
  ageTips(add);
  const order={warn:0,info:1,ok:2};return T.sort((x,y)=>order[x.level]-order[y.level])}
const hiddenTips=()=>new Set(D.dismissed.map(x=>x.id));
const visibleTips=()=>{const h=hiddenTips();return tips().filter(t=>!h.has(t.key))};
const tipIc={warn:'alert',info:'info',ok:'check'};
function tipHtml(t){return `<li class="tip tip-${t.level}"><div class="row-b"><b>${ic(tipIc[t.level]||'info',16)} ${esc(t.title)}</b><button class="icon-btn small" data-hide-tip="${esc(t.key)}" aria-label="Masquer le conseil « ${esc(t.title)} »">${ic('x',16)}</button></div>
  <p>${esc(t.text)}</p><p class="why"><span>Pourquoi :</span> ${esc(t.why)}</p>${t.link?`<a href="${esc(t.link)}" target="_blank" rel="noopener">En savoir plus sur service-public.gouv.fr</a>`:''}</li>`}
const disclaimer=()=>`<p class="disclaimer" role="note">${ic('info',14)} ${TIP_DISCLAIMER}</p>`;
function tipsCard(){if(!RATES)return'';const V=visibleTips();if(!V.length)return'';
  return `<div class="card tips-card"><div class="sec"><h2>${ic('bulb',18)} Conseils</h2><button class="link" data-goto="placements" data-scroll="tips">Tout voir (${V.length})</button></div><ul class="tips">${V.slice(0,2).map(tipHtml).join('')}</ul>${disclaimer()}</div>`}
function tipsSection(){if(!RATES)return'';const V=visibleTips(),h=tips().length-V.length;
  return `<section id="tips" aria-labelledby="tipsH">${sec(`<span id="tipsH">${ic('bulb',18)} Conseils</span>`)}${disclaimer()}
  ${V.length?`<ul class="tips">${V.map(tipHtml).join('')}</ul>`:'<p class="mut">Aucun conseil pour le moment.</p>'}
  ${h?`<button class="link" id="showTips">Réafficher ${h} conseil${h>1?'s':''} masqué${h>1?'s':''}</button>`:''}</section>`}
document.addEventListener('click',e=>{const h=e.target.closest('[data-hide-tip]');if(h){const k=h.dataset.hideTip,t=tips().find(x=>x.key===k);D.dismissed.push({id:k,title:t?t.title:'Conseil',date:todayIso()});save();toast('Conseil masqué');return}
  if(e.target.closest('#showTips')){D.dismissed=[];save();toast('Conseils réaffichés');return}
  const s=e.target.closest('[data-scroll]');if(s)setTimeout(()=>{const el=document.getElementById(s.dataset.scroll);if(el)el.scrollIntoView({block:'start'})},50)});
const TABS=[['accueil','Accueil','grid',vAccueil],['budget','Budget','wallet',vBudget],['epargne','Épargne','piggy',vEpargne],['objectifs','Objectifs','target',vObjectifs],['placements','Placements','trend',vPlacements]];
const views=Object.fromEntries(TABS.map(t=>[t[0],t[3]]));views.reglages=vReglages;views.activite=vActivite;views.assurances=vAssurances;views.bilans=vBilans;views.patrimoine=vPatrimoine;views.annuel=vAnnuel;views.projets=vProjets;views.appart=vAppart;views.japon=vJapon;views.voiture=vVoiture;
const titles={...Object.fromEntries(TABS.map(t=>[t[0],t[1]])),reglages:'Réglages',activite:'Historique',assurances:'Assurances',bilans:'Bilans du mois',patrimoine:'Patrimoine',annuel:'Bilan de l’année',projets:'Projets du couple',appart:'Apport appartement',japon:'Voyage au Japon',voiture:'Projet voiture'};
function buildNav(){const n=$('#tabs');n.setAttribute('role','tablist');n.innerHTML=TABS.map(([k,l,i])=>`<button role="tab" data-tab="${k}" aria-controls="view" id="tab-${k}">${ic(i,22)}<span>${l}</span>${k==='placements'?'<i class="tab-badge" hidden></i>':''}</button>`).join('')+'<span class="tab-ind" aria-hidden="true"></span>';
  n.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight'].includes(e.key))return;const b=[...n.querySelectorAll('button')],i=b.indexOf(document.activeElement);if(i<0)return;const j=(i+(e.key==='ArrowRight'?1:-1)+b.length)%b.length;b[j].focus();b[j].click()})}
function go(t){if(t===tab&&$('#view').childElementCount){animate=false;render(0);scrollTo({top:0});return}const order=Object.keys(views),dir=order.indexOf(t)>=order.indexOf(tab)?1:-1;tab=t;animate=true;render(dir);scrollTo({top:0})}
function render(dir=0){
  $('#title').textContent=titles[tab];$('#gear').classList.toggle('on',tab==='reglages');
  const i=TABS.findIndex(t=>t[0]===tab);document.querySelectorAll('#tabs button').forEach(b=>{const on=b.dataset.tab===tab;b.classList.toggle('active',on);b.setAttribute('aria-selected',on);b.tabIndex=on||(i<0&&b.dataset.tab==='accueil')?0:-1});$('#view').setAttribute('aria-labelledby',i>=0?'tab-'+tab:'title');
  const ind=$('.tab-ind');ind.style.opacity=i<0?0:1;if(i>=0)ind.style.transform=`translateX(${i*100}%)`;
  const ae=document.activeElement,keep=ae&&ae.id&&ae.matches('#view input')?{id:ae.id,s:ae.selectionStart}:null;
  const nd=dueValuations().length,tb=$('#tab-placements .tab-badge');if(tb){tb.hidden=!nd;tb.textContent=nd;$('#tab-placements').setAttribute('aria-label',nd?`Placements, ${nd} valorisation${nd>1?'s':''} à mettre à jour`:'Placements')}
  const v=$('#view');v.dataset.view=tab;v.dataset.seg=tab==='budget'?budgetSeg:'';v.innerHTML=views[tab]();
  if(keep){const el=document.getElementById(keep.id);if(el){el.focus();try{el.setSelectionRange(keep.s,keep.s)}catch{}}}
  if(animate&&!reduced()){v.classList.remove('enter-l','enter-r');void v.offsetWidth;v.classList.add(dir<0?'enter-l':'enter-r');countUp(v)}
  requestAnimationFrame(()=>requestAnimationFrame(()=>v.querySelectorAll('.bar i[data-w]').forEach(b=>b.style.width=b.dataset.w+'%')));
  animate=false;
}
function countUp(root){root.querySelectorAll('.num[data-v]').forEach(el=>{const to=+el.dataset.v;if(!to)return;const t0=performance.now(),d=650;
  const step=t=>{const p=Math.min(1,(t-t0)/d),e=1-Math.pow(1-p,3);el.textContent=eur(to*e);if(p<1)requestAnimationFrame(step);else el.textContent=eur(to)};requestAnimationFrame(step)})}
let sheetReturn=null;
function openSheet(title,html,bind){if($('#sheet').hidden){sheetReturn=document.activeElement;try{history.pushState({sheet:1},'')}catch{}}$('#sheetTitle').textContent=title;$('#sheetBody').innerHTML=html;const w=$('#sheet');w.hidden=false;
  requestAnimationFrame(()=>w.classList.add('open'));document.body.classList.add('locked');bind&&bind();
  const first=w.querySelector('input:not([type=radio]):not([type=checkbox]):not([type=range])');if(first&&!first.value&&matchMedia('(pointer:fine)').matches)first.focus()}
function closeSheet(fromPop){const w=$('#sheet');if(w.hidden)return;if(!fromPop&&history.state&&history.state.sheet)history.back();w.classList.remove('open');if(sheetReturn&&document.contains(sheetReturn))sheetReturn.focus();sheetReturn=null;document.body.classList.remove('locked');setTimeout(()=>{if(!w.classList.contains('open'))w.hidden=true},reduced()?0:260)}
// glisser vers le bas pour fermer
(()=>{let y0=null,dy=0;const s=()=>$('.sheet-panel');document.addEventListener('touchstart',e=>{if(e.target.closest('.grab'))y0=e.touches[0].clientY},{passive:true});
  document.addEventListener('touchmove',e=>{if(y0===null)return;dy=Math.max(0,e.touches[0].clientY-y0);s().style.transform=`translateY(${dy}px)`},{passive:true});
  document.addEventListener('touchend',()=>{if(y0===null)return;s().style.transform='';if(dy>90)closeSheet();y0=null;dy=0})})();
/* ---------- Événements (délégation) ---------- */
document.addEventListener('click',e=>{
  const t=e.target.closest('button,[data-edit-income],[data-edit-fixed],[data-edit-month],[data-edit-goal],[data-edit-plac]');if(!t)return;
  if(t.matches('.btn,.chip-btn,.item,#tabs button,.seg button,.icon-btn,.goal,[data-preset]'))haptic();
  const d=t.dataset;
  if(d.tab)return go(d.tab);
  if(t.id==='miscReset'){miscF={q:'',cat:'',who:'',sort:'date',source:''};return render()}
  if(t.dataset.miscCat!==undefined){miscF.cat=t.dataset.miscCat;return render()}
  if(t.id==='expMisc'){const L=miscFiltered(D.misc.filter(x=>x.date.startsWith(D.miscMonth||curMonth()))),q=v=>'"'+String(v??'').replace(/"/g,'""')+'"',csv='\ufeff'+[['date','libellé','catégorie','montant','payé par','pour'].join(';'),...L.map(x=>[x.date,x.label||catName('misc',x.category),catName('misc',x.category),String(x.amount).replace('.',','),paidName(x.paidBy),N(x.for||'common')].map(q).join(';'))].join('\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='depenses.csv';a.click();return}
  if(d.goto){if(d.segTo)budgetSeg=d.segTo;closeSheet();go(d.goto);if(d.scroll)setTimeout(()=>{const el=document.getElementById(d.scroll);if(el){el.scrollIntoView({block:'start'});el.querySelector('h2,h3')?.focus?.()}},60);return}
  if(d.me){me=d.me;localStorage.setItem(ME,me);closeSheet();render();return toast(`Appareil associé à ${N(me)}`)}
  if(t.id==='settle'){const v=+d.amount;if(confirm(`Enregistrer un règlement de ${eur(v)} de ${N(d.from)} à ${N(d.to)} ?`)){D.settlements.push({id:uid(),month:d.month,from:d.from,to:d.to,amount:r2(v),date:todayIso()});save();toast('Règlement enregistré')}return}
  if(t.id==='gear'||t.closest('#syncState'))return go('reglages');
  if(d.del){const [l,id]=d.del.split('|'),it=(D[l]||[]).find(x=>x.id===id),nm=it?(it.label||it.name||(it.month?monthLabel(it.month):'')||(it.date?frDate(it.date):'')):'';if(confirm(`Supprimer ${nm?'« '+nm+' »':'cet élément'} ?${l==='placements'?' Son historique de valorisations sera aussi supprimé.':''}${l==='accounts'&&t.dataset.used?` ${t.dataset.used} charge(s) ou revenu(s) n’auront plus de compte associé.`:''}`))del(l,id);return}
  if(d.seg){budgetSeg=d.seg;animate=true;return render()}
  if(t.closest('#sheet .sheet-close')||t.id==='sheetBackdrop')return closeSheet();
  if(d.editIncome)return incomeSheet(d.editIncome);if(d.editFixed)return fixedSheet(d.editFixed);if(d.editMonth)return monthSheet(d.editMonth);
  if(d.editGoal)return goalSheet(d.editGoal);if(d.editPlac)return placSheet(d.editPlac);
  ({addIncome:()=>incomeSheet(),addFixed:()=>fixedSheet(),editTransfer:transferSheet,addMisc:miscSheet,quickAdd:miscSheet,openHist:()=>go('activite'),chooseMe:whoSheet,addMonth:()=>monthSheet(),addGoal:()=>goalSheet(),addPlac:()=>placSheet(),
    inviteBtn:()=>showInvite(),changeCode:changeSpaceCode,editCaps:capsSheet,clearOld:clearOldSpace,disconnect:()=>{cfg={};localStorage.removeItem(CFG);resetSync();lastErr='';render();setSync('Local')},
    expCsv:()=>{const q=v=>{const t=String(v??'');return /[";\n]/.test(t)?'"'+t.replace(/"/g,'""')+'"':t},R=[['type','date/mois','libellé','catégorie','montant','payé par']];
      D.misc.forEach(x=>R.push(['dépense',x.date,x.label||'',x.category||'',String(x.amount).replace('.',','),paidName(x.paidBy)]));D.fixed.forEach(f=>R.push(['charge fixe','jour '+(f.day||''),f.label,f.category||'',String(f.amount).replace('.',','),paidName(f.paidBy)]));
      D.incomes.forEach(i=>R.push(['revenu',i.recurring?'mensuel':i.month,i.label||i.type,i.type,String(i.amount).replace('.',','),N(i.person)]));D.months.forEach(m=>R.push(['épargne',m.month,'','',String((m.a||0)+(m.b||0)).replace('.',','),'']));D.annuals.forEach(a=>R.push(['charge annuelle','mois '+a.month,a.label,a.category||'',String(a.amount).replace('.',','),'']));D.loans.forEach(l=>R.push(['crédit',l.start,l.label,'',String(l.principal).replace('.',','),N(l.owner==='p1'||l.owner==='p2'?l.owner:'common')]));
      const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+R.map(r=>r.map(q).join(';')).join('\n')],{type:'text/csv'}));a.download='budget-couple.csv';a.click()},
    exp:backupExport,
    reset:()=>{if(confirm(sbOn()?'Vider le cache de cet appareil et recharger depuis Supabase ?':'Effacer toutes les données de cet appareil ?')){adopt(blank());render();pullRemote()}}
  }[t.id]||(()=>{}))();
});
$('#sheetBackdrop').addEventListener('click',()=>closeSheet());
addEventListener('popstate',()=>closeSheet(true));
let _searchTimers={};
document.addEventListener('input',e=>{const t=e.target;
  const searches={fixQ:v=>fixF.q=v,miscQ:v=>miscF.q=v,histQ:v=>histF.q=v};
  if(searches[t.id]){searches[t.id](t.value); // ne pas recréer le DOM à chaque frappe : debounce ~120 ms puis focus restauré
    clearTimeout(_searchTimers[t.id]);const id=t.id;
    _searchTimers[id]=setTimeout(()=>{const pos=document.getElementById(id)?.selectionStart;render();const n=document.getElementById(id);if(n){n.focus();try{n.setSelectionRange(pos,pos)}catch{}}},120);return}
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeSheet();if(e.key==='Enter'&&e.target.id==='budgetIn')e.target.blur();
  if(e.key==='Tab'&&!$('#sheet').hidden){const f=[...$('#sheet').querySelectorAll('button,input,select,textarea,[tabindex]:not([tabindex="-1"])')].filter(x=>!x.disabled&&x.offsetParent);if(!f.length)return;
    const first=f[0],last=f[f.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}});
function toast(t){let el=$('#toast');if(!el){el=document.createElement('div');el.id='toast';el.className='toast';el.setAttribute('role','status');document.body.appendChild(el)}el.classList.add('show');el.textContent=t;clearTimeout(el._t);el._t=setTimeout(()=>el.classList.remove('show'),2200)}
document.addEventListener('change',async e=>{const t=e.target;
  if(t.id==='fixCat'){fixF.cat=t.value;render()}if(t.id==='miscSort'){miscF.sort=t.value;render()}if(t.id==='miscSource'){miscF.source=t.value;render()}if(t.id==='miscCat'){miscF.cat=t.value;render()}if(t.id==='miscWho'){miscF.who=t.value;render()}
  if(t.name==='bankF'){bankF=t.value;render()}if(t.name==='histWho'){histF.who=t.value;render()}if(t.name==='goalWho'){goalF=t.value;render()}
  if(t.id==='revMonth'){revMonth=t.value||curMonth();render()}
  if(t.id==='miscMonth'){D.miscMonth=t.value||curMonth();persist();render()}
  if(t.id==='budgetIn'){const v=Math.min(AMOUNT_MAX,Math.max(0,roundCents(num(t.value))));
    D.budget[D.miscMonth||curMonth()]=v;save()}
  if(t.id==='notifRep'){if(!('Notification' in window))return;if(t.checked){const p=await Notification.requestPermission().catch(()=>'denied');if(p!=='granted'){t.checked=false;toast('Notifications refusées par le navigateur');return}}D.notify={...(D.notify||{}),reports:t.checked};save();toast(t.checked?'Notification activée':'Notification désactivée');return}
  if(t.id==='imp'){const f=t.files[0];t.value='';try{await backupImport(f)}catch(err){console.error(err);alert('Fichier invalide')}}
});
// validation commune : champs numériques positifs
document.addEventListener('submit',e=>{const bad=[...e.target.querySelectorAll('input[inputmode=decimal]:not([data-signed])')].find(i=>i.value.trim()&&(!/^[\d\s]*[.,]?\d*$/.test(i.value.trim())||isNaN(num(i.value))));
  if(bad){e.preventDefault();e.stopImmediatePropagation();bad.setCustomValidity('Saisissez un nombre positif (ex. 12,50)');bad.reportValidity();bad.addEventListener('input',()=>bad.setCustomValidity(''),{once:true})}},true);
document.addEventListener('submit',async e=>{const f=e.target;
  if(f.classList.contains('qval')){e.preventDefault();const v=num(f.value.value);if(!f.value.value.trim()||v<0)return f.value.focus();
    D.valuations.push({id:uid(),pid:f.dataset.pid,date:todayIso(),value:v});save();toast('Valorisation enregistrée');return}
  if(f.id==='fNames'){e.preventDefault();const v=fd(f);D.names={p1:v.p1||'Personne 1',p2:v.p2||'Personne 2'};D.ratio=Math.min(100,Math.max(0,num(v.ratio)));D.reminderDay=Math.min(28,Math.max(1,parseInt(v.reminderDay)||1));const okd=x=>/^\d{4}-\d{2}-\d{2}$/.test(x||'')&&x<=todayIso();D.births={p1:okd(v.b1)?v.b1:'',p2:okd(v.b2)?v.b2:''};save();toast('Réglages enregistrés')}
  if(f.id==='fSync'){e.preventDefault();const v=fd(f);cfg=normCfg(v);if(cfg.space&&cfg.space.length<8){$('#syncMsg').textContent='Code d’espace trop court (8 caractères minimum).';return}
    resetSync();localStorage.setItem(CFG,JSON.stringify(cfg));$('#syncMsg').textContent='Connexion…';await pullRemote()}
});
/* ---------- Connexion ---------- */
function netBanner(){$('#offline').hidden=navigator.onLine}
addEventListener('online',()=>{netBanner();pullRemote()});addEventListener('offline',()=>{netBanner();setSync('Hors ligne',false)});
/* ---------- Démarrage ---------- */
delete D.miscMonth; // Dépenses rouvre sur le mois courant à chaque nouvelle session
persist(); // enregistre la migration locale (sans horodater)
buildNav();render();netBanner();
fetch('rates.json',{cache:'no-cache'}).then(r=>r.ok?r.json():null).then(j=>{if(j){RATES=j;if(!document.querySelector('#sheet.open'))render()}}).catch(()=>{});
function tickReports(){const r=ensureReports(),n=nwAuto();if(r||n)save();if(r)reportNotify(r);remTick()}
addEventListener('hashchange',()=>{if(/^#(invite|join)=/.test(location.hash))handleInvite()});
if(/^#(invite|join)=/.test(location.hash))handleInvite();else Promise.resolve(pullRemote()).finally(()=>setTimeout(tickReports,50));
if(!me&&!/^#invite=/.test(location.hash))setTimeout(whoSheet,400);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')Promise.resolve(pullRemote()).finally(tickReports)});
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
/* Installation : bouton dédié quand Chrome propose l'installation */
var installEvt=null;function standalone(){return matchMedia('(display-mode: standalone)').matches||navigator.standalone===true}
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvt=e;if(tab==='reglages')render()});
addEventListener('appinstalled',()=>{installEvt=null;toast('Application installée');if(tab==='reglages')render()});
function installCard(){if(standalone())return'';
  return `<div class="card"><h2>${ic('plus',18)} Installer l’application</h2>${installEvt?`<button class="btn wide" id="installBtn">Installer sur cet appareil</button>`:
  `<p class="mut">Android / Chrome : menu ⋮ › « Installer l’application » (ou « Ajouter à l’écran d’accueil »). Si l’option n’apparaît pas, l’appli est peut-être déjà installée : cherchez « Budget » dans vos applications. iPhone / Safari : bouton Partager › « Sur l’écran d’accueil ».</p>`}</div>`}
document.addEventListener('click',async e=>{if(!e.target.closest('#installBtn')||!installEvt)return;installEvt.prompt();try{await installEvt.userChoice}catch{}installEvt=null;render()});
// rafraîchissement régulier tant que l'appli est visible (récupère les modifications de l'autre téléphone)
setInterval(()=>{if(document.visibilityState==='visible'&&!document.querySelector('#sheet.open'))pullRemote()},15000);
if(typeof restoreFromIdb==='function')restoreFromIdb().then(()=>{if(document.visibilityState==='visible')render()});
/* v18 (B7) : garde-fou commun sur tous les montants en euros (champs inputmode=decimal, hors taux).
   Phase de capture : s'exécute avant le gestionnaire du formulaire et peut l'arrêter.
   Infini ou > 100 000 000 € → refusé avec message ; sinon arrondi au centime dans le champ.
   Dépense ou revenu mensuel > 10 000 € → confirmation. */
const BIG_CONFIRM={fMisc:'cette dépense',fIncome:'ce revenu'};
document.addEventListener('submit',e=>{const f=e.target;if(!(f instanceof HTMLFormElement))return;
  for(const el of f.querySelectorAll('input[inputmode=decimal]')){if(/rate|ratio|taux/i.test(el.name))continue;
    const r=amountCheck(el.value);el.setCustomValidity('');
    if(!r.ok){el.setCustomValidity(r.err);el.reportValidity();
      el.addEventListener('input',()=>el.setCustomValidity(''),{once:true});
      e.preventDefault();e.stopImmediatePropagation();toast(r.err);return}
    if(r.value!==null&&!Number.isNaN(r.value))el.value=String(r.value).replace('.',',')}
  const what=BIG_CONFIRM[f.id],a=f.elements.amount&&amountCheck(f.elements.amount.value).value;
  if(what&&a>10000&&!confirm(`Montant de ${eur(a)} pour ${what} : est-ce bien correct ?`)){
    e.preventDefault();e.stopImmediatePropagation()}
},true);
