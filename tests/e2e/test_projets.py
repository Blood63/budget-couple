"""Phase 3 : simulateurs appartement / Japon / voiture, priorités, bilan N vs N-1.
Données 100 % fictives, aucun réseau externe, Playwright + axe (320/390/1280, clair/sombre)."""
import subprocess,time,json,os,sys
from playwright.sync_api import sync_playwright
sys.path.insert(0,os.path.dirname(__file__))
from axeutil import add_axe
ROOT=os.path.join(os.path.dirname(__file__),'..','..')
OUT=os.environ.get('OUT','/workspace/captures/v18-phase3');os.makedirs(OUT,exist_ok=True)
PORT=18782
srv=subprocess.Popen(['python3','-m','http.server',str(PORT)],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
URL=f'http://localhost:{PORT}/'
AX="axe.run(document,{runOnly:['wcag2a','wcag2aa']}).then(r=>r.violations.map(v=>v.id+':'+v.nodes.length+' '+v.nodes[0].target.join(' ')))"
SEED={"version":16,"names":{"p1":"Alice","p2":"Bruno"},"ratio":55,"reminderDay":1,
 "incomes":[{"id":"i1","person":"p1","type":"salaire","amount":2400,"recurring":True,"label":"Salaire fictif"},
            {"id":"i2","person":"p2","type":"salaire","amount":2600,"recurring":True,"label":"Salaire fictif"}],
 "fixed":[{"id":"f1","label":"Loyer fictif","amount":950,"day":5,"split":55,"category":"logement","paidBy":"joint"}],
 "months":[{"id":"s1","month":"2026-10","a":400,"b":400},{"id":"s0","month":"2025-11","a":80,"b":40}],
 "goals":[{"id":"g-jap","name":"Voyage au Japon","owner":"common","target":4000,"saved":1800,"date":"2027-06","priority":1},
          {"id":"g-car","name":"Voiture","owner":"common","target":8000,"saved":1000,"date":"2028-06","priority":2},
          {"id":"g-apt","name":"Apport appartement","owner":"common","target":50000,"saved":40000,"date":"2028-12","priority":3}],
 "annuals":[{"id":"a1","label":"Taxe fictive","amount":900,"month":10,"split":50,"paidYear":2026}],
 "loans":[{"id":"l1","label":"Prêt fictif","owner":"common","principal":12000,"rate":4.2,"months":48,"start":"2025-01","insurance":0}],
 "misc":[{"id":"m1","date":"2026-03-10","label":"Restaurant fictif","amount":40,"category":"resto","paidBy":"joint","for":"common"}],
 "placements":[],"accounts":[],"updated":1000}
norm=lambda s:s.replace('\u202f',' ').replace('\xa0',' ').replace('\u202f',' ')
errs=[];axe_bad=[];alerts=[]
noise=lambda s:('Failed to load resource' in s) or s.startswith('Failed to load')
try:
 with sync_playwright() as p:
  b=p.chromium.launch()
  def dev(scheme='dark',w=390,h=900,seed=SEED,view=None,more=True):
    c=b.new_context(viewport={'width':w,'height':h},locale='fr-FR',timezone_id='Europe/Paris',color_scheme=scheme)
    c.add_init_script("if(!sessionStorage.s){localStorage.setItem('budget-couple-data',"+json.dumps(json.dumps(seed))+
      ");localStorage.setItem('budget-couple-me','p1');"+("sessionStorage.setItem('budget-couple-more','1');" if more else "")+"sessionStorage.s=1}")
    c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(URL) else r.abort())
    pg=c.new_page();pg.clock.install(time='2026-11-28T10:00:00+01:00')
    pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.on('console',lambda m:m.type=='error' and not noise(m.text) and errs.append(m.text))
    pg.on('dialog',lambda d:(alerts.append(d.message),d.accept()))
    pg.goto(URL);pg.wait_for_function('typeof RATES!=="undefined"');pg.wait_for_timeout(200)
    if view:pg.evaluate(view);pg.wait_for_timeout(250)
    return c,pg
  # --- fonctionnel ---
  c,pg=dev(view="go('accueil')")
  acc=norm(pg.locator('#view').inner_text())
  assert 'Reste à vivre' in acc
  assert 'provision annuelle' in acc.lower() or 'échéance annuelle' in acc.lower() or 'crédit' in acc.lower()
  # appartement
  pg.evaluate("go('appart')");pg.wait_for_timeout(250)
  pg.fill('#fApt [name=price]','250000')
  pg.select_option('#fApt [name=kind]','ancien')
  pg.fill('#fApt [name=extras]','2000')
  pg.fill('#fApt [name=deposit]','40000')
  pg.fill('#fApt [name=depositTarget]','50000')
  pg.fill('#fApt [name=rate]','3.5')
  pg.fill('#fApt [name=insurance]','0.34')
  pg.select_option('#fApt [name=years]','25')
  pg.fill('#fApt [name=effort]','800')
  pg.fill('#fApt [name=netIncome]','5000')
  pg.fill('#fApt [name=existingLoan]','272.02')
  pg.select_option('#fApt [name=buyAt]','now')
  pg.click('#fApt .btn')
  pg.wait_for_timeout(400)
  t=norm(pg.locator('#aptResult').inner_text())
  print('APT',t.replace('\n',' | ')[:400])
  assert '18 750,00 €' in t or '18750,00 €' in t,t
  assert '270 750,00 €' in t or '270750,00 €' in t
  assert '230 750,00 €' in t or '230750,00 €' in t   # achat maintenant : apport actuel 40 000 €
  pg.select_option('#fApt [name=buyAt]','target')
  pg.click('#fApt .btn')
  pg.wait_for_timeout(400)
  t=norm(pg.locator('#aptResult').inner_text())
  assert '220 750,00 €' in t,t                      # achat à l'apport cible 50 000 €
  assert 'Conforme' in t or 'Dépassement' in t
  assert '2027' in t
  d=pg.evaluate('JSON.parse(localStorage.getItem("budget-couple-data"))')
  assert d.get('aptSim',{}).get('price')==250000,d.get('aptSim')
  # japon
  pg.evaluate("go('japon')");pg.wait_for_timeout(250)
  pg.fill('#fTrip [name=rate]','165')
  pg.fill('#fTrip [name=budgetEur]','4000')
  pg.click('#fTrip .btn');pg.wait_for_timeout(300)
  pg.fill('#fTripExp [name=label]','Dîner fictif Tokyo')
  pg.fill('#fTripExp [name=amount]','16500')
  pg.select_option('#fTripExp [name=currency]','JPY')
  pg.select_option('#fTripExp [name=cat]','repas')
  pg.uncheck('#fTripExp [name=inBudget]') if pg.locator('#fTripExp [name=inBudget]').is_checked() else None
  pg.click('#fTripExp .btn');pg.wait_for_timeout(300)
  td=norm(pg.locator('#tripDash').inner_text())
  print('TRIP',td.replace('\n',' | ')[:400])
  assert '100,00 €' in td or '100,00' in norm(pg.locator('#view').inner_text())
  assert '660 000' in td or '660000' in td
  # voiture
  pg.evaluate("go('voiture')");pg.wait_for_timeout(250)
  pg.fill('#fCar [name=price]','20000')
  pg.select_option('#fCar [name=hold]','48')
  pg.fill('#fCar [name=resale]','8000')
  pg.fill('#fCar [name=opp]','2')
  pg.fill('#fCar [name=down]','4000')
  pg.fill('#fCar [name=rate]','5.5')
  pg.fill('#fCar [name=loanIns]','0.8')
  pg.fill('#fCar [name=loaUpfront]','2000')
  pg.fill('#fCar [name=loaRent]','280')
  pg.fill('#fCar [name=loaOption]','7000')
  pg.select_option('#fCar [name=loaBuy]','1')
  pg.click('#fCar .btn');pg.wait_for_timeout(300)
  cr=norm(pg.locator('#carResult').inner_text())
  print('CAR',cr.replace('\n',' | ')[:400])
  assert '13 600,00 €' in cr or '13600,00 €' in cr
  assert 'Comptant' in cr and 'Crédit' in cr and 'LOA' in cr
  c.close()
  # priorités
  c,pg=dev(view="go('objectifs')")
  assert pg.locator('#goalPrio').count()==1
  first=pg.locator('.prio-row b').first.inner_text()
  assert first=='Voyage au Japon',first
  pg.locator('[data-prio="dn"][data-id="g-jap"]').click();pg.wait_for_timeout(300)
  names=[x.inner_text() for x in pg.locator('.prio-row b').all()]
  print('PRIO',names)
  assert names[0]=='Voiture' and names[1]=='Voyage au Japon',names
  # bilan
  pg.evaluate("go('annuel')");pg.wait_for_timeout(300)
  an=norm(pg.locator('#view').inner_text())
  assert 'Revenus cumulés' in an and 'Comparaison' in an
  assert 'Charges annuelles' in an
  c.close()
  # axe + visuel
  for theme in ('dark','light'):
    for w in (320,390,1280):
      c,pg=dev(scheme=theme,w=w,h=900 if w<1280 else 800,view="go('projets')")
      for view,cmd in (('projets',"go('projets')"),('appart',"go('appart')"),('japon',"go('japon')"),('voiture',"go('voiture')"),('objectifs',"go('objectifs')"),('annuel',"go('annuel')")):
        pg.evaluate(cmd);pg.wait_for_timeout(250)
        if view=='appart' and w==390 and theme=='dark':
          pg.fill('#fApt [name=price]','250000');pg.click('#fApt .btn');pg.wait_for_timeout(200)
        if view=='voiture' and w==390 and theme=='dark':
          pg.fill('#fCar [name=price]','20000');pg.fill('#fCar [name=loaRent]','280');pg.click('#fCar .btn');pg.wait_for_timeout(200)
        pg.screenshot(path=os.path.join(OUT,f'{theme}-{w}-{view}.png'),full_page=True)
        add_axe(pg)
        v=pg.evaluate(AX)
        if v:axe_bad.append((theme,w,view,v))
      c.close()
  b.close()
finally:
  srv.kill()
assert not errs,errs
assert not axe_bad,axe_bad
print('PROJETS OK',OUT)
