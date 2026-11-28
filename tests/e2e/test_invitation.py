"""Invitation #invite= : le serveur Supabase est affiché en clair ; un lien vers un AUTRE projet exige une case
« Je reconnais ce serveur » (risque S3). Faux Supabase uniquement, données fictives."""
import subprocess,time,json,os,sys,base64
sys.path.insert(0,os.path.dirname(__file__));from fake_supabase import Fake
from playwright.sync_api import sync_playwright
ROOT=os.path.join(os.path.dirname(__file__),'..','..');PORT=18777
srv=subprocess.Popen(['python3','-m','http.server',str(PORT)],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
URL=f'http://localhost:{PORT}/'
A={"url":"https://projet-fictif-a.supabase.co","key":"sb_publishable_FICTIF_A","space":"Fictif-espace-A-0001"}
B={"url":"https://projet-tiers-b.supabase.co","key":"sb_publishable_FICTIF_B","space":"Fictif-espace-B-0002"}
inv=lambda c:'#invite='+base64.urlsafe_b64encode(json.dumps({"v":1,**c}).encode()).decode().rstrip('=')
AX="axe.run('#sheet',{runOnly:['wcag2a','wcag2aa']}).then(r=>r.violations.map(v=>v.id))"
errs=[]
try:
 with sync_playwright() as p:
  b=p.chromium.launch()
  def dev(cfg,link,theme='dark'):
    fake=Fake()
    c=b.new_context(viewport={'width':390,'height':860},locale='fr-FR',timezone_id='Europe/Paris',color_scheme=theme)
    c.route('**/*supabase.co/**',lambda r:fake.handle(r,'d'))
    c.add_init_script("if(!sessionStorage.s){localStorage.setItem('budget-couple-me','p1');"+(f"localStorage.setItem('budget-couple-cfg',{json.dumps(json.dumps(cfg))});" if cfg else '')+"sessionStorage.s=1}")
    pg=c.new_page();pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('dialog',lambda d:d.accept())
    pg.goto(URL+link);pg.wait_for_selector('#fInvite',timeout=5000);pg.wait_for_timeout(400);pg.add_script_tag(path='/tmp/axe.min.js')
    return pg
  cfgOf=lambda pg:pg.evaluate("JSON.parse(localStorage.getItem('budget-couple-cfg')||'{}')")
  # 1) appareil neuf : serveur affiché, pas de case
  pg=dev(None,inv(A));t=pg.inner_text('#sheet');assert 'projet-fictif-a.supabase.co' in t and not pg.locator('#invAck').count(),t
  assert pg.evaluate(AX)==[];pg.screenshot(path='/tmp/inv-neuf.png');pg.click('#invOk');pg.wait_for_timeout(800);assert cfgOf(pg)['url']==A['url'];print('NEUF OK')
  # 2) même projet : pas d'alerte
  pg=dev(A,inv({**A,"space":"Fictif-espace-A-0003"}));assert not pg.locator('#invAck').count();pg.click('#invOk');pg.wait_for_timeout(800)
  assert cfgOf(pg)['space']=='Fictif-espace-A-0003';print('MÊME PROJET OK')
  # 3) projet tiers : bouton désactivé tant que la case n'est pas cochée ; Annuler ne change rien
  for th in ('dark','light'):
    pg=dev(A,inv(B),th);t=pg.inner_text('#sheet');assert 'projet-tiers-b.supabase.co' in t and 'projet-fictif-a.supabase.co' in t and 'Serveur différent' in t,t
    assert pg.is_disabled('#invOk');assert pg.evaluate(AX)==[],pg.evaluate(AX)
    pg.screenshot(path=f'/tmp/inv-tiers-{th}.png')
  pg.click('#invNo');pg.wait_for_timeout(400);assert cfgOf(pg)['url']==A['url'];print('ANNULER OK')
  pg=dev(A,inv(B));pg.click('#invOk',force=True);pg.wait_for_timeout(300);assert cfgOf(pg)['url']==A['url']
  pg.check('#invAck');assert not pg.is_disabled('#invOk');pg.click('#invOk');pg.wait_for_timeout(800);assert cfgOf(pg)['url']==B['url'];print('TIERS + CASE OK')
  b.close()
finally:srv.kill()
assert not errs,errs
print('INVITATION OK')
