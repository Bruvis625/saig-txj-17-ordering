import sys, cv2, numpy as np
from playwright.sync_api import sync_playwright
base=sys.argv[1]
url=base+'demo/'
with sync_playwright() as w:
 b=w.chromium.launch(channel='chrome',args=['--no-proxy-server'])
 errors=[]
 def page(width):
  p=b.new_page(viewport={'width':width,'height':850})
  p.set_default_timeout(25000)
  p.on('pageerror',lambda e:errors.append(str(e)))
  return p
 a=page(390)
 a.goto(base,wait_until='domcontentloaded')
 a.locator('.startTrial').click()
 a.locator('.menuGrid .plus').first.wait_for()
 a.locator('.theme').click()
 a.locator('[href="./admin"]').click()
 d=a.locator('.dish').first
 initial=d.locator('.price').input_value()
 assert initial!='23'
 d.locator('.price').fill('23')
 with a.expect_response('**/save') as save:d.locator('button.save').click()
 assert save.value.ok
 a.reload()
 assert d.locator('.price').input_value()=='23'
 for text in ['恢复在售','标记售罄']:
  d.locator('.sold').click()
  d.get_by_text(text).wait_for()
 a.get_by_text('桌码',exact=True).click()
 with a.expect_response('**/qr.svg?table=8') as qr:a.locator('.qr input').fill('8')
 assert qr.value.ok
 link=a.locator('.qr p').inner_text()
 a.wait_for_timeout(300)
 img=cv2.imdecode(np.frombuffer(a.locator('.qr img').screenshot(),np.uint8),1)
 decoded=cv2.QRCodeDetector().detectAndDecode(cv2.resize(img,None,fx=3,fy=3,interpolation=0))[0]
 assert decoded==link and 'guest?table=8#' in link,(len(decoded),len(link))
 assert a.evaluate('document.documentElement.scrollWidth<=innerWidth')
 print('PASS merchant price reload, sold toggle, QR decode, mobile width')
 other=page(1280)
 other.goto(url+'admin',wait_until='domcontentloaded')
 assert other.locator('.price').first.input_value()==initial
 g=page(375)
 g.goto(decoded,wait_until='domcontentloaded')
 g.locator('.menuGrid .plus').first.wait_for()
 assert '¥23' in g.locator('.menuGrid .dish').first.inner_text()
 headers={'X-Demo-Guest':decoded.split('#')[1],'X-TXJ-Client':'web'}
 assert not g.request.get(url+'orders',headers=headers).ok
 assert not g.request.post(url+'reset',data={},headers=headers).ok
 assert not g.context.cookies(url)
 g.locator('.finder input').fill('20元以内不辣的面')
 with g.expect_response('**/menu/recommend') as resp:g.locator('.askMenu').click()
 assert resp.value.ok and resp.value.json()['ids']
 g.locator('.menuGrid .plus').first.click()
 g.locator('.basket').click()
 g.locator('.sheet .primary').click()
 g.locator('.ticket').first.wait_for()
 print('PASS guest access limits, menu recommendation, table 8 order')
 a.locator('[href="./kitchen"]').click()
 a.locator('.order').first.wait_for()
 assert '8 桌' in a.locator('.order').inner_text()
 a.locator('.advance').click()
 g.get_by_text('制作中',exact=True).wait_for()
 # Hold a stale kitchen response across the action to simulate a slow network.
 held=[]
 a.route('**/orders',lambda route:held.append((route,route.fetch())),times=1)
 for _ in range(100):
  if held:break
  a.wait_for_timeout(100)
 assert held
 with a.expect_response('**/advance') as advance:a.get_by_text('确认出餐').click()
 assert advance.value.ok
 held[0][0].fulfill(response=held[0][1])
 print('PASS confirm during pending refresh')
 a.locator('.order').get_by_text('已出餐').wait_for()
 g.get_by_text('请取餐',exact=True).wait_for()
 g.wait_for_timeout(1800)
 assert '已出餐' in g.locator('body').inner_text() or '取餐' in g.locator('body').inner_text()
 other.goto(url+'kitchen',wait_until='domcontentloaded')
 other.locator('.empty').wait_for()
 assert not other.locator('.order').count()
 a.on('dialog',lambda dlg:dlg.accept())
 a.locator('#resetTrial').click()
 a.wait_for_url(url)
 a.locator('.menuGrid .plus').first.wait_for()
 assert not g.request.get(url+'menu',headers=headers).ok
 a.goto(url+'admin',wait_until='domcontentloaded')
 assert d.locator('.price').input_value()==initial
 a.goto(url+'kitchen',wait_until='domcontentloaded')
 a.locator('.empty').wait_for()
 for key in ['admin','kitchen','orders','staff.html']:
  assert a.request.get(base+key).status==404
 assert not errors,errors
 print('PASS kitchen, customer status, tenant separation, reset, revoked QR, base route isolation',base)
 b.close()
