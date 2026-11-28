"""Charge axe-core depuis l'origine de l'appli (compatible CSP script-src 'self')."""
import pwpatch  # wait_for_function sous CSP
import os,shutil
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..'))
DEST=os.path.join(ROOT,'tests','vendor','axe.min.js')
def ensure():
  if os.path.exists(DEST) and os.path.getsize(DEST)>1000:return
  os.makedirs(os.path.dirname(DEST),exist_ok=True)
  for src in (os.environ.get('AXE_PATH') or '',
              '/tmp/axe.min.js',os.path.join(ROOT,'node_modules','axe-core','axe.min.js')):
    if src and os.path.exists(src):
      shutil.copy(src,DEST);return
  raise FileNotFoundError('axe.min.js introuvable : copiez-le dans /tmp/axe.min.js ou npm i axe-core')
def add_axe(page):
  ensure()
  origin=page.evaluate('location.origin')
  page.add_script_tag(url=origin+'/tests/vendor/axe.min.js')
  page.wait_for_function("typeof axe!=='undefined'")
