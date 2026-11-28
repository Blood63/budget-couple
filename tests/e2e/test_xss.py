"""Sécurité : aucune chaîne saisie (prénoms, banques, comptes, libellés, objectifs, assurances, relevé CSV)
n'est interprétée comme du HTML. 14 écrans + feuilles de saisie, clair et sombre. Données fictives,
réseau externe bloqué (aucun Supabase réel)."""
import subprocess,time,json,os,sys,copy,tempfile
from playwright.sync_api import sync_playwright
import sys,os;sys.path.insert(0,os.path.dirname(__file__))
import pwpatch
ROOT=os.path.join(os.path.dirname(__file__),'..','..');PORT=18776
srv=subprocess.Popen(['python3','-m','http.server',str(PORT)],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
URL=f'http://localhost:{PORT}/'
P1='<i>test</i>';P2='<img src=x onerror="window.__xss=1">';P3='"><svg onload="window.__xss=2">'
PAY=P1+P2+P3
KEYS=('label','name','bank','insurer','guarantees','note','notes','title','file','keyword','merchant','detail')
def poison(o):
  if isinstance(o,dict):
    for k,v in list(o.items()):
      if k in KEYS and isinstance(v,str):o[k]=v+' '+PAY
      else:poison(v)
  elif isinstance(o,list):
    for v in o:poison(v)
  return o
BASE={"version":15,"names":{"p1":"Alice","p2":"Bruno"},"ratio":55,"reminderDay":5,"births":{"p1":"1994-03-12","p2":"1993-07-02"},
 "accounts":[{"id":"acc-joint","label":"Compte joint fictif","bank":"Banque Fictive","owner":"joint","balance":1840.5,"balanceDate":"2026-11-20"},
             {"id":"acc-p1","label":"Compte Alice","bank":"Autre Banque","owner":"p1","balance":920,"balanceDate":"2026-11-20"}],
 "incomes":[{"id":"i1","person":"p1","type":"salaire","amount":2400,"recurring":True,"label":"Salaire fictif","account":"acc-p1"}],
 "fixed":[{"id":"f1","label":"Loyer fictif","amount":950,"day":5,"split":55,"category":"logement","paidBy":"joint","account":"acc-joint"},
          {"id":"f2","label":"Électricité fictive","amount":78.4,"day":12,"split":50,"category":"energie","paidBy":"p1","account":"acc-p1"}],
 "misc":[{"id":"m1","date":"2026-11-02","label":"Courses fictives","amount":86.3,"category":"courses","paidBy":"p1","for":"common"},
         {"id":"s1","date":"2026-09-04","label":"PRLV STREAM FICTIF","amount":13.49,"category":"loisirs","paidBy":"joint","for":"common","source":"import"},
         {"id":"s2","date":"2026-10-04","label":"PRLV STREAM FICTIF","amount":13.49,"category":"loisirs","paidBy":"joint","for":"common","source":"import"},
         {"id":"s3","date":"2026-11-04","label":"PRLV STREAM FICTIF","amount":13.49,"category":"loisirs","paidBy":"joint","for":"common","source":"import"}],
 "budget":{"2026-11":600},"catBudget":{"courses":300},"months":[{"id":"s10","month":"2026-10","a":420,"b":320}],
 "goals":[{"id":"g1","name":"Voyage fictif","owner":"common","target":6000,"saved":1800,"date":"2027-09"},
          {"id":"g2","name":"Apport fictif","owner":"p1","target":30000,"saved":8200,"date":"2029-06"},{"id":"g3","name":"Voiture fictive","owner":"p2","target":8000,"saved":100,"date":"2028-03"}],
 "placements":[{"id":"la","type":"livretA","name":"Livret A fictif","owner":"p1","bank":"Banque Fictive","capital":9500,"capitalDate":"2026-10-20"},
               {"id":"av","type":"av","name":"AV fictive","owner":"p1","bank":"Assureur Fictif","capital":5000,"rateMode":"manual","rate":3,"openDate":"2021-05-01"}],
 "insurances":[{"id":"in1","type":"habitation","label":"Habitation fictive","insurer":"Assureur Fictif","premium":180,"premiumFreq":"an","guarantees":"RC fictive"}],
 "annuals":[{"id":"an1","label":"Taxe fictive","amount":720,"month":10,"split":50,"saved":200,"since":"2026-01"}],
 "loans":[{"id":"lo1","label":"Prêt fictif","owner":"p2","principal":12000,"rate":4.2,"months":48,"start":"2025-01"}],
 "debts":[{"id":"d1","from":"p2","to":"p1","amount":150,"label":"Billets fictifs","date":"2026-11-10","repaid":None}],
 "transfer":{"from":"p2","amount":100,"label":"Virement fictif"},"updated":1000}
D=poison(copy.deepcopy(BASE));D['names']={'p1':'Alice '+PAY,'p2':'Bruno '+P1}
VIEWS=[('accueil',None),('budget','revenus'),('budget','fixes'),('budget','comptes'),('budget','diverses'),('epargne',None),('objectifs',None),
       ('placements',None),('patrimoine',None),('annuel',None),('assurances',None),('bilans',None),('activite',None),('reglages',None)]
SEL=['[data-edit-goal]','[data-edit-plac]','[data-edit-ins]','[data-edit-fixed]','[data-edit-income]','[data-edit-month]','[data-edit-misc]',
     '[data-edit-acc]','[data-debt-edit]','[data-loan]','[data-ann-edit]','[id^=add]']
csv=os.path.join(tempfile.mkdtemp(),'releve-xss-fictif.csv')
open(csv,'w',encoding='utf-8').write('Date opération;Libellé court;Type opération;Libellé opération;Montant opération\n'
  '05/11/2026;CB;CB;CB MAGASIN FICTIF '+P1+P2+';-42,10\n06/11/2026;CB;CB;CB AUTRE FICTIF '+P3+';-10,00\n')
errs=[];bad=[]
try:
 with sync_playwright() as p:
  b=p.chromium.launch()
  for theme in ('dark','light'):
    c=b.new_context(viewport={'width':390,'height':860},locale='fr-FR',timezone_id='Europe/Paris',color_scheme=theme)
    c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(URL) else r.abort())
    c.add_init_script("sessionStorage.setItem('budget-couple-more','1');if(!sessionStorage.s){localStorage.setItem('budget-couple-data',"+json.dumps(json.dumps(D))+
      ");localStorage.setItem('budget-couple-me','p1');localStorage.setItem('budget-couple-reminders',JSON.stringify({on:true}));sessionStorage.s=1}")
    pg=c.new_page();pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('dialog',lambda d:d.dismiss())
    pg.clock.install(time='2026-11-28T10:00:00+01:00');pg.goto(URL);pg.wait_for_function('typeof RATES!=="undefined"');pg.wait_for_timeout(600)
    lit=0
    def chk(where):
      global lit
      x=pg.evaluate("window.__xss");n=pg.evaluate("document.querySelectorAll('#view img[src=x],#sheet img[src=x],#view svg[onload],#sheet svg[onload],#view i:not([class]):not([style]),#sheet i:not([class]):not([style])').length")
      if x or n:bad.append(f'{theme} {where}: __xss={x} balises={n}')
      if '<i>test</i>' in pg.evaluate("document.body.innerText"):lit+=1
    for v,seg in VIEWS:
      js=(f"budgetSeg='{seg}';" if seg else '')+f"go('{v}')";pg.evaluate(js);pg.wait_for_timeout(250);chk(v+(seg or ''))
      for s in SEL:
        pg.evaluate(js);pg.wait_for_timeout(100);el=pg.locator('#view '+s).first
        if not el.count():continue
        try:el.click(timeout=1500)
        except Exception:continue
        pg.wait_for_timeout(200)
        if pg.evaluate("!!document.querySelector('#sheet.open')"):chk(f'{v} feuille {s}');pg.evaluate("closeSheet()");pg.wait_for_timeout(120)
    pg.evaluate("whoSheet()");pg.wait_for_timeout(200);chk('feuille personne');pg.evaluate("closeSheet()");pg.wait_for_timeout(150)
    # relevé CSV piégé
    pg.evaluate("budgetSeg='diverses';go('budget')");pg.wait_for_timeout(200);pg.click('#impStmt');pg.select_option('#impAcc','acc-joint')
    pg.set_input_files('#impFile',csv);pg.wait_for_selector('#rvList',timeout=20000);chk('revue relevé');pg.click('#rvOk');pg.wait_for_timeout(300);chk('récap import')
    pg.evaluate("closeSheet();budgetSeg='diverses';go('budget')");pg.wait_for_timeout(250);chk('dépenses après import')
    assert lit>10,('texte littéral trop rare',lit)
    print(theme,'écrans et feuilles OK, texte littéral visible',lit,'fois')
    c.close()
  b.close()
finally:srv.kill()
print('\n'.join(bad) or 'AUCUNE INJECTION');print('ERREURS',errs[:5])
assert not bad and not errs
print('XSS OK')
