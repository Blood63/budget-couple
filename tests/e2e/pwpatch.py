"""Playwright.wait_for_function évalue le prédicat avec eval() dans la page, ce que la CSP
script-src 'self' (sans unsafe-eval) refuse. On interroge plutôt via l'API DevTools
(page.evaluate), qui n'est pas soumise à la CSP du document."""
import time
from playwright.sync_api import Page
if not getattr(Page,'_bc_csp_wait',False):
  _orig=Page.wait_for_function
  def _wait(self,expression,*a,timeout=None,**k):
    if not isinstance(expression,str):
      return _orig(self,expression,*a,timeout=timeout,**k)
    limit=30000 if timeout is None else timeout
    end=time.time()+limit/1000.0
    last=None
    src='(()=>{try{return !!('+expression+')}catch(e){return false}})()'
    while time.time()<end:
      try:
        if self.evaluate(src):return True
      except Exception as e:
        last=e
      self.wait_for_timeout(50)
    raise TimeoutError(f'wait_for_function: {expression} ({last})')
  Page.wait_for_function=_wait
  Page._bc_csp_wait=True
