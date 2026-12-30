from playwright.sync_api import sync_playwright
from pathlib import Path
out=Path('docs/screenshots'); out.mkdir(parents=True, exist_ok=True)
pages=['index.html','login.html','register.html','compose.html','post-detail.html','user.html','profile.html','search.html','settings.html','checkin.html','admin-users.html']
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome', headless=True)
 for vp,name in [({'width':1440,'height':900},'desktop'),({'width':390,'height':844},'mobile')]:
  page=b.new_page(viewport=vp, device_scale_factor=1)
  for f in pages:
   try:
    page.goto('http://127.0.0.1:4173/'+f,wait_until='networkidle',timeout=15000)
    page.screenshot(path=str(out/(f.replace('.html','')+'-'+name+'.png')),full_page=True)
   except Exception as e: print(f, name, str(e)[:80])
  page.close()
 b.close()
