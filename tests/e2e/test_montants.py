"""Montants (B7, B8, B12) : plafond 100 000 000 €, arrondi au centime à la saisie, confirmation au-delà
de 10 000 € pour une dépense, mêmes chiffres dans Budget › Charges et Budget › Revenus.
Données fictives, réseau externe bloqué."""
import subprocess,time,json,os
from playwright.sync_api import sync_playwright
import sys,os;sys.path.insert(0,os.path.dirname(__file__))
import pwpatch
ROOT=os.path.join(os.path.dirname(__file__),'..','..');PORT=18779
srv=subprocess.Popen(['python3','-m','http.server',str(PORT)],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
URL=f'http://localhost:{PORT}/'
D={"version":15,"names":{"p1":"Alice","p2":"Bruno"},"ratio":55,
 "incomes":[{"id":"i1","person":"p1","type":"salaire","amount":2400,"recurring":True,"label":"Salaire fictif"},
            {"id":"i2","person":"p2","type":"salaire","amount":2600,"recurring":True,"label":"Salaire fictif"}],
 "fixed":[{"id":"f1","label":"Loyer fictif","amount":950,"day":5,"split":55,"category":"logement","paidBy":"joint"},
          {"id":"f2","label":"Énergie fictive","amount":78.4,"day":5,"split":50,"category":"energie","paidBy":"joint"},
          {"id":"f3","label":"Box fictive","amount":34.99,"day":5,"split":50,"category":"telecom","paidBy":"joint"},
          {"id":"f4","label":"Sport fictif","amount":88.8,"day":5,"split":100,"category":"loisirs","paidBy":"p1"},
          {"id":"f5","label":"Mutuelle fictive","amount":52,"day":5,"split":0,"category":"sante","paidBy":"p2"}],
 "misc":[],"months":[],"updated":1000}
errs=[];dlg=[]
def misc_add(pg,val,accept=None):
  pg.evaluate("go('budget');budgetSeg='diverses';render()");pg.wait_for_timeout(300)
  pg.evaluate("miscSheet()");pg.wait_for_selector('#fMisc .amount-in',state='visible')
  pg.fill('#fMisc .amount-in',val);
  pg.click('#fMisc button.btn:not(.ghost):not(.danger)');pg.wait_for_timeout(400)
try:
 with sync_playwright() as p:
  b=p.chromium.launch()
  c=b.new_context(viewport={'width':390,'height':860},locale='fr-FR',timezone_id='Europe/Paris')
  c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(URL) else r.abort())
  c.add_init_script("if(!sessionStorage.s){localStorage.setItem('budget-couple-data',"+json.dumps(json.dumps(D))+
    ");localStorage.setItem('budget-couple-me','p1');sessionStorage.s=1}")
  pg=c.new_page();pg.on('pageerror',lambda e:errs.append(str(e)))
  ACC=[False]
  pg.on('dialog',lambda d:(dlg.append(d.message),d.accept() if ACC[0] else d.dismiss()))
  pg.clock.install(time='2026-11-28T10:00:00+01:00');pg.goto(URL);pg.wait_for_function('typeof RATES!=="undefined"')
  n0=lambda:pg.evaluate("D.misc.length")
  # 1) 99 999 999 999 € refusé, rien d'enregistré, la feuille reste ouverte
  misc_add(pg,'99999999999',False);assert n0()==0,'montant énorme enregistré'
  assert pg.locator('#fMisc').is_visible();assert 'trop élevé' in pg.evaluate("$('#toast').textContent")
  assert pg.evaluate("$('#fMisc .amount-in').validationMessage").startswith('Montant trop élevé')
  pg.evaluate("closeSheet()");pg.wait_for_timeout(300)
  # 2) 0,005 € → 0,01 €
  misc_add(pg,'0,005',False);assert pg.evaluate("D.misc.map(x=>x.amount)")==[0.01],pg.evaluate("D.misc.map(x=>x.amount)")
  # 3) 15 000 € : confirmation refusée → rien ; acceptée → enregistrée
  ACC[0]=False;misc_add(pg,'15000',False);assert n0()==1 and dlg and '15' in dlg[-1],dlg
  pg.evaluate("closeSheet()");pg.wait_for_timeout(300)
  ACC[0]=True;misc_add(pg,'15000',True);assert n0()==2
  # 4) 12,345 € → 12,35 € ; 9 999 € sans confirmation
  k=len(dlg);ACC[0]=False;misc_add(pg,'12,345',False);misc_add(pg,'9999',False);assert len(dlg)==k,dlg[k:]
  assert pg.evaluate("D.misc.map(x=>x.amount)")[-2:]==[12.35,9999]
  # 5) mêmes chiffres : Charges vs Revenus, somme des parts = total
  pg.evaluate("budgetSeg='fixes';go('budget')");pg.wait_for_timeout(500);t1=pg.inner_text('#view')
  pg.evaluate("budgetSeg='revenus';go('budget')");pg.wait_for_timeout(500);t2=pg.inner_text('#view')
  for s in ('668,00','536,19'):assert s in t1 and s in t2,(s,'668,00' in t1,'668,00' in t2)
  assert '667,99' not in t1+t2
  c.close();b.close()
finally:srv.kill()
assert not errs,errs
print('MONTANTS OK')
