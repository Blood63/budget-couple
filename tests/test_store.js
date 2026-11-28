// Tests unitaires : migrations, fusion sans perte, ISIN. Lancer : node tests/test_store.js
const S=require('../store.js'),a=require('assert'),cl=o=>JSON.parse(JSON.stringify(o));
['US0378331005','FR0000120271','IE00B4L5Y983','LU0290358497','FR0010315770'].forEach(i=>a.ok(S.isinValid(i),i));
['US0378331006','FR000012027','1R0000120271','IE00B4L5Y984',''].forEach(i=>a.ok(!S.isinValid(i),i));
let b=S.migrateData({version:2,ratio:60,fixed:[{id:'f1',label:'Loyer',amount:900,payer:'common'}],misc:[{id:'x',date:'2026-10-01',label:'C',amount:10,payer:'common'}],placements:[{id:'p',name:'L',capital:1,monthly:0,rate:1}],updated:100});
a.equal(b.version,S.DATA_VERSION);a.equal(b.fixed[0].split,60);a.equal(b.fixed[0].paidBy,'joint');a.equal(b.misc[0].for,'common');a.equal(b.placements[0].type,'autre');a.equal(b.placements[0].u,100);
let A=cl(b),B=cl(b),sA=S.snapshot(A),sB=S.snapshot(B);
A.fixed[0].amount=950;A.misc.push({id:'a1',date:'2026-10-02',label:'A',amount:5});S.stamp(A,sA,200,'p1');
B.misc=B.misc.filter(x=>x.id!=='x');B.misc.push({id:'b1',date:'2026-10-03',label:'B',amount:7});B.ratio=55;B.fixed[0].label='Loyer+';S.stamp(B,sB,210,'p2');
const m1=S.mergeData(A,B),m2=S.mergeData(B,A);a.equal(S.canon(m1),S.canon(m2));
a.equal(m1.fixed[0].amount,950);a.equal(m1.fixed[0].label,'Loyer+');a.deepEqual(m1.misc.map(x=>x.id).sort(),['a1','b1']);a.equal(m1.ratio,55);
let C=cl(m1),E=cl(m1);C.fixed=[];S.stamp(C,S.snapshot(m1),300,'p1');E.fixed[0].amount=1000;S.stamp(E,S.snapshot(m1),310,'p2');
a.equal(S.mergeData(C,E).fixed[0].amount,1000);let F=cl(E);F.fixed=[];S.stamp(F,S.snapshot(E),400,'p1');a.equal(S.mergeData(E,F).fixed.length,0);
a.equal(S.canon(S.mergeData(m1,m1)),S.canon(m1));console.log('OK');
// v7 : impôt sur le revenu (barème 2026, revenus 2025) et migration
{const P=require('../rates.json').incomeTax;
 a.equal(S.irCompute(30000,1,0,P).net,2104);a.equal(S.irCompute(30000,1,0,P).tmi,30);
 const d=S.irCompute(20000,1,0,P);a.equal(d.brut,924);a.equal(d.decote,479);a.equal(d.net,445);
 a.equal(S.irCompute(60000,2,0,P).net,4208);a.equal(S.irCompute(5000,1,0,P).net,0);
 const q=S.irCompute(150000,2,2,P),noCap=S.irCompute(150000,2,0,P);a.ok(noCap.net-q.net<=2*2*1807+1,'quotient familial plafonné');
 a.equal(S.proDeduct(3000,P),509);a.equal(S.proDeduct(30000,P),3000);a.equal(S.proDeduct(200000,P),14555);
 const t=S.taxEstimate({p1:{sal:30000,other:0},p2:{sal:24000,other:0}},{mode:'separe',children:0},P);a.equal(t.sep.total,2265);a.equal(t.com.net,2575);
 const m=S.migrateData({version:6,placements:[]});a.equal(m.version,16);a.deepEqual(m.births,{p1:'',p2:''});a.equal(m.tax.mode,'separe');a.deepEqual(m.dismissed,[]);
 const m2=S.migrateData(JSON.parse(JSON.stringify(m)));a.equal(S.canon(m2),S.canon(m));console.log('OK impôt + migration v7')}
/* v8 : comptes courants, assurances, intérêts, bilans */
{const a=require('assert'),S=require('../store.js');
 const v7={version:7,names:{p1:'Paul',p2:'Lucie'},ratio:50,fixed:[{id:'f1',label:'Loyer',amount:900,day:5,split:50,paidBy:'joint'},{id:'f2',label:'Mobile',amount:20,day:8,split:100,paidBy:'p1'}],
   incomes:[{id:'i1',person:'p1',type:'salaire',amount:2000,recurring:true},{id:'i2',person:'p2',type:'salaire',amount:1800,recurring:true}],misc:[],months:[],goals:[],placements:[],transfer:{amount:0}};
 const m=S.migrateData(JSON.parse(JSON.stringify(v7)));a.equal(m.version,16);
 a.deepEqual(m.accounts.map(x=>x.id).sort(),['acc-joint','acc-p1','acc-p2']);a.equal(m.fixed[0].account,'acc-joint');a.equal(m.fixed[1].account,'acc-p1');a.equal(m.incomes[1].account,'acc-p2');
 ['insurances','interests','movements','reports'].forEach(k=>a.deepEqual(m[k],[]));
 // deux appareils migrent indépendamment → données identiques ; la fusion ne duplique rien
 const m2=S.migrateData(JSON.parse(JSON.stringify(v7)));a.equal(S.canon(m),S.canon(m2));const mg=S.mergeData(m,m2);a.equal(mg.accounts.length,3);
 a.equal(S.canon(S.migrateData(JSON.parse(JSON.stringify(m)))),S.canon(m),'migration idempotente');
 // toutes les versions de départ
 for(const v of [undefined,1,2,3,4,5,6,7,8,9,10,11,12,13,14]){const d=S.migrateData({version:v,fixed:[{id:'x',label:'A',amount:10,day:3,split:50}],misc:[],goals:[]});a.equal(d.version,16,'depuis v'+v);a.ok(Array.isArray(d.accounts)&&Array.isArray(d.reports)&&Array.isArray(d.imports)&&Array.isArray(d.catrules),'listes v'+v);a.equal(d.fixed.length,1)}
 // données vides
 const e=S.migrateData({});a.equal(e.version,16);a.equal(e.accounts.length,0);
 // pas d'historique pour les bilans automatiques
 const snap=S.snapshot(e);e.reports.push({id:'rep-2026-09',month:'2026-09'});S.stamp(e,snap,1000,'p1');a.equal(e.history.length,0);
 console.log('OK migration v8 (toutes versions, 2 appareils)')}
{const m=S.migrateData({version:9,placements:[{id:'a',type:'av'},{id:'l',type:'livretA'}],insurances:[{id:'s',type:'sante'},{id:'h',type:'habitation',label:'Habitation maison propriétaire'}]});
 a.equal(m.version,16);a.equal(m.placements[0].contract,null);a.ok(!('contract' in m.placements[1]));a.equal(m.insurances[0].persons,1);a.equal(m.insurances[1].profile,'proprietaire');console.log('migration v9→v10 OK')}
{const g={id:'g',owner:'common',target:1000,name:'X'},m=S.migrateData({version:10,goals:[g,{id:'h',owner:'p1',target:5}],months:[{id:'m',month:'2026-01',a:10,b:5}]});
 a.equal(m.version,16);a.strictEqual(m.goals[0].split,null);a.equal(m.goals[0].target,1000);a.equal(m.months[0].a,10);console.log('migration v10→v11 OK')}
{const src={version:11,misc:[{id:'x',date:'2026-10-01',label:'A',amount:5,paidBy:'p1',payer:'common',for:'common'}],settlements:[{id:'s',month:'2026-09',from:'p2',to:'p1',amount:12}]},m=S.migrateData(JSON.parse(JSON.stringify(src)));
 a.equal(m.version,16);a.deepEqual(m.debts,[]);a.deepEqual(m.misc[0],src.misc[0]);a.deepEqual(m.settlements[0],src.settlements[0]);
 const k=S.migrateData({version:11,debts:[{id:'d',from:'p1',to:'p2',amount:3}]});a.equal(k.debts.length,1);console.log('migration v11→v12 OK')}

/* v13 : plafonds par catégorie (additif) et aucune donnée personnelle par défaut */
{const src={version:12,names:{p1:'Alice',p2:'Bruno'},births:{p1:'1990-01-02',p2:''},misc:[{id:'x',date:'2026-10-01',label:'A',amount:5,paidBy:'p1',for:'common',category:'courses'}],budget:{'2026-10':300}};
 const m=S.migrateData(JSON.parse(JSON.stringify(src)));a.equal(m.version,16);a.deepEqual(m.catBudget,{});a.deepEqual(m.names,src.names);a.deepEqual(m.births,src.births);a.equal(m.budget['2026-10'],300);a.equal(m.misc[0].amount,5);
 const k=S.migrateData({version:12,catBudget:{courses:250}});a.deepEqual(k.catBudget,{courses:250});
 const b=S.blankData();a.deepEqual(b.names,{p1:'Personne 1',p2:'Personne 2'});a.deepEqual(b.births,{p1:'',p2:''});
 a.ok(!/Emilien|Julie|2000-06|2002-03|Virement loyer/.test(JSON.stringify(b)),'aucune donnée personnelle par défaut');a.equal(b.transfer.label,'');console.log('migration v12→v13 + blankData OK')}
/* Fusion : un appareil vierge qui rejoint n'écrase jamais des réglages existants */
{const remote=S.migrateData({version:12,names:{p1:'Alice',p2:'Bruno'},births:{p1:'1990-01-02',p2:'1991-03-04'},ratio:60,reminderDay:5,transfer:{from:'p1',amount:400,label:'Loyer'},catBudget:{courses:250}});
 remote.su={};const blank=S.migrateData(S.blankData());
 for(const [x,y] of [[blank,remote],[remote,blank]]){const r=S.mergeData(x,y);a.deepEqual(r.names,remote.names);a.deepEqual(r.births,remote.births);a.equal(r.ratio,60);a.equal(r.reminderDay,5);a.equal(r.transfer.amount,400);a.deepEqual(r.catBudget,{courses:250})}
 // ancien document sans champ catBudget : jamais supprimé ni remplacé par undefined
 const old={...remote};delete old.catBudget;const r2=S.mergeData(remote,old);a.deepEqual(r2.catBudget,{courses:250});
 // une vraie modification récente garde la priorité
 const edited=JSON.parse(JSON.stringify(blank));edited.names={p1:'Alice',p2:'Chloé'};edited.su={names:5};a.equal(S.mergeData(remote,edited).names.p2,'Chloé');a.equal(S.mergeData(edited,remote).names.p2,'Chloé');
 console.log('fusion appareil vierge OK')}
{const S=require('../store.js'),a=require('assert');
 for(const v of [12,13]){const src={version:v,names:{p1:'Emilien',p2:'Julie'},goals:[{id:'g1',name:'Voyage',target:2000,u:1}],fixed:[{id:'f1',label:'Loyer',amount:800}],catBudget:{courses:300},loans:'bad'};
  const m=S.migrateData(JSON.parse(JSON.stringify(src)));a.equal(m.version,16);a.equal(m.goals[0].name,"Voyage");a.equal(m.goals[0].target,2000);a.equal(m.fixed[0].amount,800);a.deepEqual(m.catBudget,src.catBudget);a.deepEqual(m.names,src.names);
  ['annuals','loans','networth','subsoff'].forEach(k=>a.deepEqual(m[k],[]))}
 const A=S.migrateData({version:14,annuals:[{id:'an1',label:'Taxe foncière',amount:900,u:5}]}),B=S.migrateData({version:13,goals:[{id:'g',u:2}]});
 const r=S.mergeData(A,B);a.equal(r.annuals.length,1);a.equal(r.goals.length,1);
 const r2=S.mergeData(B,A);a.equal(r2.annuals.length,1);console.log('migration v12/v13→v14 + fusion OK')}
{ // v14→v15 : « since » ajouté sans rien écraser ; idempotent ; valeur existante conservée
 const src={version:14,annuals:[{id:'a1',label:'Taxe',amount:900,month:9,saved:100,paidYear:2025,split:50},{id:'a2',label:'Auto',amount:480,month:3,since:'2025-01'}],networth:[],loans:[],subsoff:[]};
 const m=S.migrateData(JSON.parse(JSON.stringify(src)));a.equal(m.version,16);a.match(m.annuals[0].since,/^\d{4}-(0[1-9]|1[0-2])$/);a.equal(m.annuals[1].since,'2025-01');
 ['label','amount','month','saved','paidYear','split'].forEach(k=>a.deepEqual(m.annuals[0][k],src.annuals[0][k]));
 const m2=S.migrateData(JSON.parse(JSON.stringify(m)));a.deepEqual(m2.annuals,m.annuals);console.log('migration v14→v15 OK')}

{ // fusion champ par champ : ft n'utilise que fu[f] (pas c). Un champ présent d'un seul côté avec fu est conservé ; une valeur réelle n'est pas écrasée par un défaut.
 const S=require('../store.js'),a=require('assert');
 const base=S.migrateData({version:15,misc:[{id:'m1',date:'2026-11-02',label:'Courses',amount:10,paidBy:'p1',for:'common',category:'courses',u:100,c:100}]});
 const A=JSON.parse(JSON.stringify(base)),B=JSON.parse(JSON.stringify(base));
 A.misc[0]={...A.misc[0],notes:'garder',u:100,c:100,fu:{notes:100}};
 B.misc[0]={...B.misc[0],amount:25,label:'Courses',u:200,c:100,fu:{amount:200}};
 delete B.misc[0].notes;
 const r1=S.mergeData(A,B),r2=S.mergeData(B,A);
 a.equal(S.canon(r1),S.canon(r2));
 a.equal(r1.misc[0].amount,25,'le montant le plus récemment modifié gagne');
 a.equal(r1.misc[0].notes,'garder','le champ seul d\'un côté (avec fu) n\'est pas perdu');
 a.equal(r1.misc[0].label,'Courses');
 const remote=S.migrateData({version:15,names:{p1:'Alice',p2:'Bruno'},transfer:{from:'p1',amount:400,label:'Loyer'}});
 remote.su={};const blank=S.migrateData(S.blankData());
 a.equal(blank.transfer.label,'');
 a.equal(S.mergeData(blank,remote).transfer.label,'Loyer');
 a.equal(S.mergeData(remote,blank).transfer.label,'Loyer');
 console.log('fusion ft + valeur réelle conservée OK')}
// v18 — horloge logique (B3) : un appareil dont l'horloge retarde ne perd plus ses modifications
{const base=S.migrateData({version:15,names:{p1:'Alice',p2:'Bruno'},fixed:[{id:'f',label:'Loyer',amount:800,split:50,u:1000,c:1}]});
 const T=1_800_000_000_000,lag=10*60*1000;                         // B a 10 min de retard
 const A=JSON.parse(JSON.stringify(base)),sa=S.snapshot(A);A.fixed[0].amount=850;S.stamp(A,sa,S.nextTs(A,T),'p1');
 let B=S.mergeData(JSON.parse(JSON.stringify(base)),A);           // B reçoit la modif de A…
 const sb=S.snapshot(B);B.fixed[0].amount=900;const tB=S.nextTs(B,T+60000-lag);S.stamp(B,sb,tB,'p2'); // …puis corrige 1 min après
 a.ok(tB>T,'horodatage de B au-delà de ce qu\'il a vu');a.equal(tB,T+1);
 const m1=S.mergeData(A,B),m2=S.mergeData(B,A);a.equal(m1.fixed[0].amount,900);a.equal(S.canon(m1),S.canon(m2));
 // sans horloge logique, la modification de B (horodatée T-9 min) aurait perdu
 const B2=S.mergeData(JSON.parse(JSON.stringify(base)),A),sb2=S.snapshot(B2);B2.fixed[0].amount=900;S.stamp(B2,sb2,T+60000-lag,'p2');
 a.equal(S.mergeData(A,B2).fixed[0].amount,850,'démonstration du bug corrigé');
 a.equal(S.nextTs({updated:5,deleted:{x:50},su:{names:40},suk:{'names.p1':70},budgetU:{},fixed:[{u:60,fu:{amount:65}}]},10),71);
 a.equal(S.nextTs(S.blankData(),1234.7),1234);
 // suppression par un appareil en retard : elle gagne aussi sur l'élément qu'il a vu
 const C=S.mergeData(JSON.parse(JSON.stringify(base)),A),sc=S.snapshot(C);C.fixed=[];S.stamp(C,sc,S.nextTs(C,T-lag),'p2');
 a.equal(S.mergeData(A,C).fixed.length,0);console.log('horloge logique OK')}
// v18 — réglages fusionnés par sous-clé (B4)
{const base=S.migrateData({version:15,names:{p1:'Alice',p2:'Bruno'},catBudget:{courses:300,resto:100},su:{names:10,catBudget:10}});
 a.deepEqual(base.suk,{'names.p1':10,'names.p2':10,'catBudget.courses':10,'catBudget.resto':10},'migration v16 : su recopié');
 a.equal(base.version,16);
 const A=JSON.parse(JSON.stringify(base)),sa=S.snapshot(A);A.names.p1='Alicia';A.catBudget.courses=350;S.stamp(A,sa,1000,'p1');
 const B=JSON.parse(JSON.stringify(base)),sb=S.snapshot(B);B.names.p2='Bruno-Paul';delete B.catBudget.resto;B.catBudget.loisirs=50;S.stamp(B,sb,2000,'p2');
 a.equal(A.suk['names.p1'],1000);a.equal(B.suk['catBudget.resto'],2000);
 const m=S.mergeData(A,B),n=S.mergeData(B,A);
 a.deepEqual(m.names,{p1:'Alicia',p2:'Bruno-Paul'},'les deux prénoms sont gardés');a.deepEqual(m.catBudget,{courses:350,loisirs:50});
 a.equal(S.canon(m),S.canon(n),'commutatif');a.equal(m.su.names,2000);
 // ancienne version de l'appli : réécrit l'objet en bloc (su seul, suk périmé conservé) → l'objet entier est plus récent
 const O=JSON.parse(JSON.stringify(m));O.names={p1:'Al',p2:'Bru'};O.su.names=3000;
 a.deepEqual(S.mergeData(m,O).names,{p1:'Al',p2:'Bru'});a.deepEqual(S.mergeData(O,m).names,{p1:'Al',p2:'Bru'});
 // données sans suk des deux côtés : comportement historique (bloc le plus récent)
 const X={...S.blankData(),names:{p1:'X1',p2:'X2'},su:{names:5}},Y={...S.blankData(),names:{p1:'Y1',p2:'Y2'},su:{names:9}};
 a.deepEqual(S.mergeData(X,Y).names,{p1:'Y1',p2:'Y2'});a.deepEqual(S.mergeData(Y,X).names,{p1:'Y1',p2:'Y2'});
 // appareil vierge (valeurs par défaut, horodatage égal) : ne remplace jamais une valeur réelle
 const R={...S.blankData(),names:{p1:'Alice',p2:'Bruno'},su:{names:0}},V=S.blankData();
 a.deepEqual(S.mergeData(V,R).names,{p1:'Alice',p2:'Bruno'});a.deepEqual(S.mergeData(R,V).names,{p1:'Alice',p2:'Bruno'});
 const R2={...S.blankData(),names:{p1:'Alice',p2:'Personne 2'},suk:{'names.p1':7},su:{names:7}},V2={...S.blankData(),names:{p1:'Personne 1',p2:'Bob'},suk:{'names.p2':7},su:{names:7}};
 a.deepEqual(S.mergeData(R2,V2).names,{p1:'Alice',p2:'Bob'});a.deepEqual(S.mergeData(V2,R2).names,{p1:'Alice',p2:'Bob'});
 console.log('réglages par sous-clé OK')}
// v18 — purge des tombstones (S5) + coupe persistée anti-résurrection
{const now=Date.UTC(2026,10,28),cut=now-365*864e5;
 const d={deleted:{vieux:now-366*864e5,limite:cut,recent:now-864e5},fixed:[{id:'f'}]};
 a.equal(S.purgeTombstones(d,now),1);a.deepEqual(Object.keys(d.deleted).sort(),['limite','recent']);
 a.deepEqual(d.fixed,[{id:'f'}]);a.equal(d.tombCut,S.tombstoneCutoff(now));
 a.ok(d.tombCut<=cut&&cut-d.tombCut<864e5,'coupe alignée au jour UTC');
 a.equal(S.purgeTombstones({},now),0);
 // 3 000 tombstones de 14 mois + quelques récentes
 const big={deleted:{},fixed:[{id:'live',u:now,c:1}]};
 for(let i=0;i<3000;i++)big.deleted['old'+i]=now-425*864e5; // ~14 mois
 for(let i=0;i<5;i++)big.deleted['new'+i]=now-30*864e5;
 const before=JSON.stringify(big.deleted).length;a.equal(S.purgeTombstones(big,now),3000);
 a.equal(Object.keys(big.deleted).length,5);a.ok(JSON.stringify(big.deleted).length*10<before);
 a.equal(big.fixed[0].id,'live');
 // vieil appareil qui présente encore l'élément : la coupe de l'autre côté l'empêche de ressusciter
 const fresh=S.migrateData({version:15,fixed:[]});fresh.tombCut=cut;
 const stale=S.migrateData({version:15,fixed:[{id:'gone',label:'Ancien',amount:1,u:cut-864e5,c:1}]});
 a.equal(S.mergeData(fresh,stale).fixed.length,0);a.equal(S.mergeData(stale,fresh).fixed.length,0);
 // élément encore vivant des deux côtés, même vieux : conservé
 const both=S.migrateData({version:15,fixed:[{id:'keep',label:'Loyer',amount:1,u:cut-864e5,c:1}]});
 const other=JSON.parse(JSON.stringify(both));other.tombCut=cut;
 a.equal(S.mergeData(both,other).fixed[0].id,'keep');
 console.log('purge des tombstones OK')}
// v18 — cas exact de l'audit (B4) : Alice Courses = 300 €, Bruno Restaurants = 80 € → les deux sont gardés
{const base=S.migrateData({version:15,catBudget:{courses:200},su:{catBudget:10}});
 a.ok(base.suk['catBudget.courses']===10,'migration : su recopié sur la sous-clé');
 const A=JSON.parse(JSON.stringify(base)),sa=S.snapshot(A);A.catBudget={courses:300};S.stamp(A,sa,1000,'p1');
 const B=JSON.parse(JSON.stringify(base)),sb=S.snapshot(B);B.catBudget={courses:200,resto:80};S.stamp(B,sb,2000,'p2');
 const m=S.mergeData(A,B);a.deepEqual(m.catBudget,{courses:300,resto:80});
 a.equal(S.canon(m),S.canon(S.mergeData(B,A)));
 // associativité + idempotence de la fusion
 const C=JSON.parse(JSON.stringify(base));C.names={p1:'Alicia',p2:'Bruno'};C.su={...C.su,names:1500};C.suk={'names.p1':1500,'names.p2':1500};
 const x=S.mergeData(S.mergeData(A,B),C),y=S.mergeData(A,S.mergeData(B,C));a.equal(S.canon(x),S.canon(y));
 a.equal(S.canon(S.mergeData(x,x)),S.canon(x));
 a.equal(S.futureSkew({updated:Date.now()+25*36e5},Date.now())>0,true);
 a.equal(S.futureSkew({updated:Date.now()+60e3},Date.now()),0);
 console.log('fusion audit B4 + associativité + dérive horloge OK')}
