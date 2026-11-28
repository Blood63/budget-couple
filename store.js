'use strict';
/* Budget Couple — modèle de données, migrations et fusion (fonctions pures, testables). */
const DATA_VERSION=16;
const LISTS=['months','goals','fixed','misc','placements','incomes','settlements','positions','valuations','dismissed','accounts','insurances','interests','movements','reports','imports','catrules','debts','annuals','loans','networth','subsoff','tripExp'];
const SCAL=['names','ratio','transfer','reminderDay','births','tax','notify','catBudget','aptSim','tripSim','carSim'];
const CAT_FIXED=[['logement','Logement'],['energie','Énergie'],['transport','Transport'],['assurance','Assurances'],['abonnement','Abonnements'],['credit','Crédit'],['sante','Santé'],['autre','Autre']];
const CAT_MISC=[['courses','Courses'],['resto','Restaurants'],['loisirs','Loisirs'],['shopping','Shopping'],['transport','Transport'],['sante','Santé'],['maison','Maison'],['cadeaux','Cadeaux'],['autre','Autre']];
/* v13 : aucune donnée personnelle par défaut (nouveaux espaces vides) */
const NAMES0={p1:'Personne 1',p2:'Personne 2'},BIRTHS={p1:'',p2:''},TAX0={mode:'separe',children:0,childOf:'p1'};
const blankData=()=>({debts:[],annuals:[],loans:[],networth:[],subsoff:[],imports:[],catrules:[],accounts:[],insurances:[],interests:[],movements:[],reports:[],notify:{reports:false},births:{...BIRTHS},tax:{...TAX0},tripExp:[],aptSim:{},tripSim:{},carSim:{},dismissed:[],version:DATA_VERSION,names:{...NAMES0},catBudget:{},ratio:50,months:[],goals:[],fixed:[],transfer:{from:'p2',amount:0,label:''},reminderDay:1,
  budget:{},misc:[],placements:[],incomes:[],settlements:[],deleted:{},su:{},suk:{},
  budgetU:{},history:[],updated:0,tombCut:0});
/* Migrations : chaque étape prend les données de la version précédente.
   v1 (sans version)/v2 → v3 : charges avec split (% payé par la personne 1), revenus.
   v3 → v4 : horodatage par élément (u, c), suppressions (tombstones), catégories, payeur réel/bénéficiaire, historique. */
/* Comptes courants créés à la migration v8 : identifiants déterministes (deux appareils qui migrent chacun de leur côté obtiennent les mêmes comptes) */
const ACC_ID={joint:'acc-joint',p1:'acc-p1',p2:'acc-p2'};
const MIGRATIONS={
  /* v8 → v9 : relevés importés (imports) et catégories apprises (catrules, id déterministe kw-<marchand>) ; aucune donnée existante modifiée */
  9(d){['imports','catrules'].forEach(k=>{if(!Array.isArray(d[k]))d[k]=[]});return d},
  /* v7 → v8 : comptes courants (une charge = un compte de prélèvement, un revenu = un compte de réception), assurances, intérêts, mouvements de livrets, bilans mensuels */
  8(d){const t=d.updated||0,names=Object.assign({...NAMES0},d.names);d.accounts=Array.isArray(d.accounts)?d.accounts:[];
    const used=new Set();(d.fixed||[]).forEach(f=>used.add(f.paidBy==='p1'||f.paidBy==='p2'?f.paidBy:'joint'));(d.incomes||[]).forEach(i=>used.add(i.person==='p2'?'p2':'p1'));
    (d.misc||[]).forEach(m=>used.add(m.paidBy==='p1'||m.paidBy==='p2'?m.paidBy:'joint'));if(d.transfer&&d.transfer.amount){used.add('p1');used.add('p2')}
    ['joint','p1','p2'].forEach((o,i)=>{if(used.has(o)&&!d.accounts.some(a=>a.id===ACC_ID[o]))d.accounts.push({id:ACC_ID[o],label:o==='joint'?'Compte joint':'Compte '+names[o],bank:'',owner:o,u:t,c:i})});
    (d.fixed||[]).forEach(f=>{if(!f.account)f.account=ACC_ID[f.paidBy==='p1'||f.paidBy==='p2'?f.paidBy:'joint']});
    (d.incomes||[]).forEach(i=>{if(!i.account)i.account=ACC_ID[i.person==='p2'?'p2':'p1']});
    ['insurances','interests','movements','reports'].forEach(k=>{if(!Array.isArray(d[k]))d[k]=[]});if(!d.notify||typeof d.notify!=='object')d.notify={reports:false};return d},
  7:d=>{if(!Array.isArray(d.dismissed))d.dismissed=[]; // v7 : conseils masqués (liste synchronisée), dates de naissance, situation fiscale
    if(!d.births||typeof d.births!=='object')d.births={...BIRTHS};if(!d.tax||typeof d.tax!=='object')d.tax={...TAX0};return d},
  3(d){d.fixed=(d.fixed||[]).map(f=>{if(typeof f.split!=='number')f.split=f.payer==='p1'?100:f.payer==='p2'?0:(typeof d.ratio==='number'?d.ratio:50);return f});d.incomes=d.incomes||[];return d},
  4(d){const t=d.updated||0;
    LISTS.forEach(l=>{d[l]=(d[l]||[]).map((x,i)=>Object.assign({u:t,c:i},x))});
    d.fixed.forEach(f=>{f.category=f.category||'autre';if(!f.paidBy)f.paidBy=f.split>=100?'p1':f.split<=0?'p2':'joint'});
    d.misc.forEach(m=>{m.category=m.category||'autre';if(!m.paidBy){m.paidBy=m.payer==='p1'?'p1':m.payer==='p2'?'p2':'joint';m.for=m.payer==='p1'?'p1':m.payer==='p2'?'p2':'common'}});
    d.deleted=d.deleted||{};d.su=d.su||{};d.budgetU=d.budgetU||{};d.history=d.history||[];d.settlements=d.settlements||[];return d},
  /* v4 → v5 : type de placement, banque, mode de taux ; lignes d'enveloppe (positions) */
  5(d){d.placements=(d.placements||[]).map(p=>Object.assign({type:'autre',bank:'',rateMode:'manual'},p));d.positions=d.positions||[];return d},
  /* v5 → v6 : les enveloppes (AV, PEA, CTO, PER) sont suivies par valorisation globale. Les lignes deviennent une valorisation
     (somme des lignes, aucune perte), un total versé (somme des prix de revient), un versement et un rendement agrégés ; le détail est archivé. */
  6(d){const ENV=['av','pea','cto','per'],val=x=>x.kind==='euro'?(+x.value||0):(+x.qty||0)*(+x.price||0),cost=x=>x.kind==='euro'?(+x.invested||0):(+x.qty||0)*(+x.pru||0);
    d.valuations=d.valuations||[];d.archive=d.archive||{};const t=d.updated||0;
    (d.placements||[]).forEach(p=>{const L=(d.positions||[]).filter(x=>x.pid===p.id);if(!ENV.includes(p.type)||!L.length)return;
      const v=Math.round(L.reduce((s,x)=>s+val(x),0)*100)/100,c=Math.round(L.reduce((s,x)=>s+cost(x),0)*100)/100;
      p.capital=v;p.invested=c;p.monthly=Math.round(((+p.monthly||0)+L.reduce((s,x)=>s+(+x.monthly||0),0))*100)/100;
      p.rate=v?Math.round(L.reduce((s,x)=>s+val(x)*(+x.rate||0),0)/v*100)/100:(+p.rate||0);
      const _md=new Date(t||Date.now()),date=L.map(x=>x.priceDate).filter(Boolean).sort().pop()||`${_md.getFullYear()}-${String(_md.getMonth()+1).padStart(2,'0')}-${String(_md.getDate()).padStart(2,'0')}`;
      d.valuations.push({id:'mig-'+p.id,pid:p.id,date,value:v,u:t,c:t});
      p.archivedLines=L.map(x=>{const {u,by,fu,c,...r}=x;return r})});
    if((d.positions||[]).length)d.archive.positions=(d.archive.positions||[]).concat(d.positions);
    d.positions=[];if(typeof d.reminderDay!=='number')d.reminderDay=1;return d},
  /* v10 : fiche contrat (frais) sur les enveloppes, profil/personnes sur les assurances — aucun champ existant modifié */
  10:d=>{(d.placements||[]).forEach(p=>{if(['av','pea','cto','per'].includes(p.type)&&!('contract' in p))p.contract=null});
    (d.insurances||[]).forEach(i=>{if(i.type==='sante'&&!(+i.persons>0))i.persons=1;if(i.type==='habitation'&&!i.profile)i.profile=/propri/i.test(i.label+' '+(i.object||''))?'proprietaire':'locataire'});return d},
  /* v11 : répartition de la cible par objectif commun (null = réglages) — additif */
  11:d=>{(d.goals||[]).forEach(g=>{if(!('split' in g))g.split=null});return d},
  /* v12 : dettes entre nous — nouvelle liste vide, rien d'existant n'est modifié */
  12:d=>{if(!Array.isArray(d.debts))d.debts=[];return d},
  /* v13 : plafond optionnel par catégorie de dépenses diverses ({categorie: montant}) — additif */
  13:d=>{if(!d.catBudget||typeof d.catBudget!=='object'||Array.isArray(d.catBudget))d.catBudget={};return d},
  14:d=>{['annuals','loans','networth','subsoff','tripExp'].forEach(k=>{if(!Array.isArray(d[k]))d[k]=[]});return d},
  /* v15 : mois de suivi des charges annuelles (permet l'état « en retard ») — additif, jamais d'écrasement */
  /* v16 : horodatage par sous-clé des réglages (suk = {'names.p1': t, …}) — additif */
  /* v16 : horodatage par sous-clé (suk). Table créée si besoin ; les sous-clés manquantes
     reprennent su[k] (additif : aucune valeur réelle n'est créée ni écrasée). */
  16:d=>{if(!d.suk||typeof d.suk!=='object'||Array.isArray(d.suk))d.suk={};
    const seed=(k,obj)=>{const t=+(d.su&&d.su[k])||0;if(!t||!obj||typeof obj!=='object'||Array.isArray(obj))return;
      Object.keys(obj).forEach(s=>{const q=k+'.'+s;if(!(q in d.suk))d.suk[q]=t})};
    ['names','births','tax','notify','transfer','catBudget'].forEach(k=>seed(k,d[k]));return d},
  15:d=>{const t=new Date(),m=t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0');(d.annuals||[]).forEach(a=>{if(a&&!a.since)a.since=m});return d}
};
function migrateData(raw){
  let d=JSON.parse(JSON.stringify(raw||{}));const v=d.version||1;
  for(let t=v+1;t<=DATA_VERSION;t++)if(MIGRATIONS[t])d=MIGRATIONS[t](d);
  const b=blankData();d=Object.assign(b,d);d.names=Object.assign(blankData().names,d.names);d.version=Math.max(DATA_VERSION,v);
  LISTS.forEach(k=>{if(!Array.isArray(d[k]))d[k]=[]});
  ['deleted','su','suk','budgetU','budget'].forEach(k=>{if(!d[k]||typeof d[k]!=='object')d[k]={}});
  if(!Array.isArray(d.history))d.history=[];
  if(typeof d.tombCut!=='number'||d.tombCut<0)d.tombCut=0;
  d.fixed.forEach(f=>f.payer=f.split>=100?'p1':f.split<=0?'p2':'common'); // compatibilité anciennes versions
  d.misc.forEach(m=>{if(!m.payer)m.payer=m.for==='p1'?'p1':m.for==='p2'?'p2':'common'});
  return d;
}
/* ISIN : 2 lettres pays + 9 caractères alphanumériques + 1 chiffre de contrôle (Luhn sur la conversion lettres→nombres) */
function isinValid(raw){const s=String(raw||'').toUpperCase().replace(/\s/g,'');if(!/^[A-Z]{2}[A-Z0-9]{9}[0-9]$/.test(s))return false;
  const digits=s.split('').map(c=>/[A-Z]/.test(c)?String(c.charCodeAt(0)-55):c).join('');let sum=0,dbl=true;
  for(let i=digits.length-2;i>=0;i--){let n=+digits[i];if(dbl){n*=2;if(n>9)n-=9}sum+=n;dbl=!dbl}
  return (10-sum%10)%10===+digits[digits.length-1]}
/* Signature d'un élément (sans métadonnées) pour détecter les modifications */
const META=new Set(['u','by','fu','c']);
const QUIET=new Set(['reports','notify','catrules','networth']); // générés automatiquement / propres à l'appareil : pas d'historique
const sig=x=>{const {u,by,fu,...r}=x;return JSON.stringify(r)};
const itemLabel=(l,x)=>l==='dismissed'?(x.title||'Conseil'):l==='interests'?`Intérêts ${x.year}`:l==='movements'?(x.label||'Mouvement'):l==='imports'?`Relevé ${x.file||''}`.trim():x.label||x.name||(x.month?x.month:'')||(l==='settlements'?'Règlement':'')||'élément';
function snapshot(d){const s={};LISTS.forEach(l=>d[l].forEach(x=>s[l+'\u0001'+x.id]={sig:sig(x),label:itemLabel(l,x),obj:JSON.parse(JSON.stringify(x))}));SCAL.forEach(k=>s['$'+k]={sig:JSON.stringify(d[k])});
  Object.keys(d.budget).forEach(m=>s['b\u0001'+m]={sig:String(d.budget[m])});return s}
/* Compare l'état courant à l'instantané : horodate les éléments modifiés, crée les tombstones et l'historique */
function stamp(d,snap,now,me){
  const seen=new Set(),hist=[];const H=(op,kind,label)=>QUIET.has(kind)||hist.push({id:Math.random().toString(36).slice(2,10)+now.toString(36),t:now,by:me||null,op,kind,label});
  LISTS.forEach(l=>d[l].forEach((x,i)=>{const k=l+'\u0001'+x.id;seen.add(k);const p=snap[k];
    if(!p){x.u=now;x.by=me||null;if(x.c===undefined)x.c=now+i/1000;H('add',l,itemLabel(l,x))}
    else if(p.sig!==sig(x)){x.u=now;x.by=me||null;x.fu=Object.assign({},x.fu);new Set([...Object.keys(x),...Object.keys(p.obj)]).forEach(f=>{if(!META.has(f)&&JSON.stringify(x[f])!==JSON.stringify(p.obj[f]))x.fu[f]=now});H('edit',l,itemLabel(l,x))}}));
  Object.keys(snap).forEach(k=>{const [l,id]=k.split('\u0001');if(LISTS.includes(l)&&!seen.has(k)){d.deleted[id]=now;H('del',l,snap[k].label)}});
  SCAL.forEach(k=>{if(!snap['$'+k]||snap['$'+k].sig!==JSON.stringify(d[k])){if(snap['$'+k]){d.su[k]=now;H('edit',k,k);
    // v18 : réglage objet (prénoms, plafonds…) → on horodate aussi chaque sous-clé modifiée
    const o=JSON.parse(snap['$'+k].sig||'null'),n=d[k];
    if(isObj(o)&&isObj(n)){if(!isObj(d.suk))d.suk={};
      new Set([...Object.keys(o),...Object.keys(n)]).forEach(s=>{
        if(JSON.stringify(o[s])!==JSON.stringify(n[s]))d.suk[k+'.'+s]=now});
      d.suk=sortKeys(d.suk)}}}});
  Object.keys(d.budget).forEach(m=>{const p=snap['b\u0001'+m];if(!p||p.sig!==String(d.budget[m])){d.budgetU[m]=now;H('edit','budget',m)}});
  if(hist.length){d.history=hist.concat(d.history).slice(0,500);d.updated=now}
  return hist.length;
}
/* ---------- v18 : horloge logique (B3), réglages par sous-clé (B4), purge des tombstones (S5) ---------- */
const isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
/* Clés triées : forme canonique stable (comparaisons canon() entre appareils) */
const sortKeys=o=>Object.fromEntries(Object.entries(o||{}).sort(([x],[y])=>x<y?-1:x>y?1:0));
/* Plus grand horodatage connu dans les données (éléments, champs, suppressions, réglages, budgets) */
function maxTs(d){let m=+d.updated||0;const up=t=>{t=+t||0;if(t>m)m=t};
  LISTS.forEach(l=>(d[l]||[]).forEach(x=>{up(x.u);if(x.fu)for(const k in x.fu)up(x.fu[k])}));
  [d.deleted,d.su,d.suk,d.budgetU].forEach(o=>{if(isObj(o))for(const k in o)up(o[k])});return m}
/* Horodatage d'une modification : jamais inférieur à ce que l'appareil a déjà vu (+1 ms).
   Un téléphone dont l'horloge retarde ne perd plus ses modifications. */
/* lastSeenTs est le max persisté dans le document (maxTs). nextTs = max(horloge, lastSeen+1).
   Si un horodatage distant dépasse l'horloge de plus de 24 h, on reste monotone et futureSkew()
   permet d'afficher un avertissement non bloquant dans Réglages. */
const SKEW_WARN=864e5;
const nextTs=(d,now)=>Math.max(Math.floor(+now||0),maxTs(d)+1);
const futureSkew=(d,now)=>{const m=maxTs(d),n=+now||Date.now();return m>n+SKEW_WARN?m-n:0};
/* Horodatage effectif d'une sous-clé d'un réglage objet sur un côté de la fusion.
   Si su[k] dépasse toutes les sous-clés, l'objet a été réécrit en bloc (ancienne version de l'appli ou données
   antérieures à v16) : toutes ses sous-clés prennent alors su[k]. */
function subTs(x,k,s){const su=+(x.su?.[k])||0,pre=k+'.',own=+(x.suk?.[pre+s])||0;let mx=0;
  if(isObj(x.suk))for(const q in x.suk)if(q.startsWith(pre))mx=Math.max(mx,+x.suk[q]||0);
  return su>mx?Math.max(own,su):own}
/* Fusion clé par clé d'un réglage objet : la sous-clé la plus récente gagne ; à égalité, une valeur réelle
   l'emporte toujours sur une valeur vide ou par défaut. */
function mergeKeys(r,a,b,k,B0){const A=a[k],B=b[k],o={},def=B0[k]||{};let su=Math.max(+(a.su?.[k])||0,+(b.su?.[k])||0);
  const empty=(s,v)=>v===undefined||v===null||v===''||JSON.stringify(v)===JSON.stringify(def[s]);
  new Set([...Object.keys(A),...Object.keys(B)]).forEach(s=>{const ta=subTs(a,k,s),tb=subTs(b,k,s),va=A[s],vb=B[s];
    let w;if(tb>ta)w='b';else if(ta>tb)w='a';
    else{const ea=empty(s,va),eb=empty(s,vb);
      w=ea&&!eb?'b':eb&&!ea?'a':JSON.stringify(vb??null)>JSON.stringify(va??null)?'b':'a'}
    const v=w==='b'?vb:va;if(v!==undefined)o[s]=JSON.parse(JSON.stringify(v));
    const t=Math.max(ta,tb);if(t&&(a.suk?.[k+'.'+s]||b.suk?.[k+'.'+s]))r.suk[k+'.'+s]=t});
  r[k]=o;if(su)r.su[k]=su}
/* Limite de conservation des suppressions : 365 jours.
   tombCut (stocké dans le document) est la coupe déjà appliquée : un appareil hors ligne plus
   d'un an ne peut pas ressusciter un élément dont la pierre tombale a été purgée. Inversement,
   une saisie jamais synchronisée et plus vieille que la coupe de l'autre appareil peut être
   écartée — d'où l'intérêt de laisser la synchro se faire régulièrement. */
const TOMB_DAYS=365;
const tombstoneCutoff=now=>{const t=now-TOMB_DAYS*864e5,d=new Date(t);
  return Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate())};
/* Retire les tombstones plus vieilles que la limite et avance tombCut. Aucun élément vivant
   n'est touché. À n'appeler que lors d'une sauvegarde / synchro saine (pas à l'ouverture d'un
   très vieux fichier). */
function purgeTombstones(d,now){const cut=tombstoneCutoff(now);let n=0;
  if(isObj(d.deleted))for(const id of Object.keys(d.deleted))if(+d.deleted[id]<cut){delete d.deleted[id];n++}
  d.tombCut=Math.max(+d.tombCut||0,cut);return n}
/* Un élément absent d'un côté dont la coupe dépasse son horodatage a été supprimé puis purgé. */
const purgedBy=(side,x)=>!side.list.has(x.id)&&(+side.cut||0)>(+x.u||0);
/* Fusion par élément : le plus récent gagne par id ; une suppression plus récente que l'élément le retire. Commutative. */
/* Valeur par défaut d'un réglage (absente, nulle ou égale à celle d'un espace neuf) : partagé par la fusion
   et la restauration de sauvegarde (une valeur par défaut n'écrase jamais une vraie valeur). */
function isDefaultValue(k,v){return v===undefined||v===null||JSON.stringify(v)===JSON.stringify(blankData()[k])}
function mergeData(a,b){
  const r=JSON.parse(JSON.stringify(a));r.deleted={...a.deleted};
  Object.entries(b.deleted||{}).forEach(([id,t])=>{if(!(r.deleted[id]>=t))r.deleted[id]=t});
  // fusion champ par champ : pour chaque champ, la valeur modifiée le plus récemment gagne
  // Horodatage de champ = fu[f] uniquement (pas la date de création c : elle ferait perdre un champ présent d'un seul côté).
  const ft=(x,f)=>(x.fu&&x.fu[f])||0;
  const pick=(x,y)=>{if(!x)return y;if(!y)return x;const base=(y.u>x.u||(y.u===x.u&&sig(y)>sig(x)))?y:x,o=base===x?y:x,r=JSON.parse(JSON.stringify(base));
    r.fu=Object.assign({},o.fu,base.fu);
    new Set([...Object.keys(x),...Object.keys(y)]).forEach(f=>{if(META.has(f))return;const to=ft(o,f),tb=ft(base,f);
      if(to>tb){if(f in o)r[f]=JSON.parse(JSON.stringify(o[f]));else delete r[f];r.fu[f]=to}});
    r.u=Math.max(x.u||0,y.u||0);if(!Object.keys(r.fu).length)delete r.fu;return r};
  r.tombCut=Math.max(+a.tombCut||0,+b.tombCut||0);
  LISTS.forEach(l=>{const m=new Map();(a[l]||[]).concat(b[l]||[]).forEach(x=>m.set(x.id,pick(m.get(x.id),x)));
    const A={list:new Set((a[l]||[]).map(x=>x.id)),cut:a.tombCut},
      B={list:new Set((b[l]||[]).map(x=>x.id)),cut:b.tombCut};
    r[l]=[...m.values()].filter(x=>!(r.deleted[x.id]>=x.u)&&!purgedBy(A,x)&&!purgedBy(B,x))
      .sort((x,y)=>(x.c??0)-(y.c??0)||(x.id<y.id?-1:1))});
  if(isObj(r.deleted))for(const id of Object.keys(r.deleted))if(+r.deleted[id]<r.tombCut)delete r.deleted[id];
  // À horodatage égal, une valeur par défaut (appareil qui vient de rejoindre) ne remplace jamais une valeur réelle ; un champ absent non plus.
  const B0=blankData(),isDef=isDefaultValue;
  r.su={...a.su};r.suk={...(a.suk||{})};
  SCAL.forEach(k=>{const ta=a.su?.[k]||0,tb=b.su?.[k]||0,da=isDef(k,a[k]),db=isDef(k,b[k]);
    if(b[k]===undefined)return;
    if(isObj(a[k])&&isObj(b[k])){mergeKeys(r,a,b,k,B0);return}
    if(tb>ta||(tb===ta&&(da&&!db||da===db&&JSON.stringify(b[k])>JSON.stringify(a[k])))){
      r[k]=JSON.parse(JSON.stringify(b[k]));r.su[k]=tb}});
  r.budget={...a.budget};r.budgetU={...a.budgetU};Object.keys(b.budget||{}).forEach(mo=>{const ta=a.budgetU?.[mo]||0,tb=b.budgetU?.[mo]||0;if(!(mo in a.budget)||tb>ta||(tb===ta&&b.budget[mo]>a.budget[mo])){r.budget[mo]=b.budget[mo];r.budgetU[mo]=tb}});
  const hm=new Map();(a.history||[]).concat(b.history||[]).forEach(h=>hm.set(h.id,h));r.history=[...hm.values()].sort((x,y)=>y.t-x.t||(x.id<y.id?-1:1)).slice(0,500);
  r.suk=sortKeys(r.suk);
  r.updated=Math.max(a.updated||0,b.updated||0);r.version=Math.max(a.version||0,b.version||0);
  return r;
}
/* Forme canonique (sans état d'interface) pour comparer deux états */
const canon=d=>{const {miscMonth,...r}=d;return JSON.stringify(r)};
/* Impôt sur le revenu : estimation pure (barème progressif, quotient familial plafonné, décote). P = rates.incomeTax */
function irBrut(R,parts,P){const q=R/parts;let t=0,lo=0;for(const b of P.brackets){const hi=b.upTo==null?Infinity:b.upTo;if(q>lo)t+=(Math.min(q,hi)-lo)*b.rate/100;lo=hi}return t*parts}
function tmiOf(R,parts,P){const q=R/parts;let lo=0;for(const b of P.brackets){const hi=b.upTo==null?Infinity:b.upTo;if(q<=hi)return b.rate;lo=hi}return 45}
const proDeduct=(sal,P)=>sal>0?Math.min(sal,Math.min(P.proDeduction.max,Math.max(P.proDeduction.min,sal*P.proDeduction.rate/100))):0;
const childParts=n=>n<=0?0:n===1?0.5:n===2?1:1+(n-2);
function irCompute(R,base,children,P){R=Math.max(0,R);const parts=base+childParts(children);let brut=irBrut(R,parts,P);
  if(parts>base){const capped=irBrut(R,base,P)-(parts-base)*2*P.qfCapPerHalfPart;if(capped>brut)brut=capped}
  const D=base===2?P.decote.couple:P.decote.single;let decote=0;if(brut<D.threshold)decote=Math.min(brut,Math.max(0,D.base-brut*P.decote.rate/100));
  let net=Math.max(0,brut-decote);if(net<P.minCollected)net=0;net=Math.round(net);
  return{R:Math.round(R),parts,brut:Math.round(brut),decote:Math.round(decote),net,tmi:tmiOf(R,parts,P),avg:R?net/R*100:0}}
/* incomes = {p1:{sal,other},p2:{...}} revenus annuels ; tax = {mode,children,childOf} */
function taxEstimate(inc,tax,P){const R=k=>Math.max(0,inc[k].sal-proDeduct(inc[k].sal,P))+inc[k].other,n=+tax.children||0,co=tax.childOf||'p1';
  const sep={p1:irCompute(R('p1'),1,co==='p1'?n:0,P),p2:irCompute(R('p2'),1,co==='p2'?n:0,P)};sep.total=sep.p1.net+sep.p2.net;
  const com=irCompute(R('p1')+R('p2'),2,n,P);return{sep,com,diff:sep.total-com.net,net:{p1:R('p1'),p2:R('p2')}}}
if(typeof module!=='undefined')module.exports={maxTs,nextTs,futureSkew,SKEW_WARN,subTs,
  purgeTombstones,tombstoneCutoff,TOMB_DAYS,ACC_ID,irCompute,taxEstimate,proDeduct,isinValid,
  DATA_VERSION,LISTS,migrateData,mergeData,isDefaultValue,stamp,snapshot,canon,blankData};
