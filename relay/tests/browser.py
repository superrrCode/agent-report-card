import os,json
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv("CHROME_BIN"))
 p=b.new_page()
 p.set_default_timeout(10000)
 errors=[]
 p.on("pageerror",lambda e:errors.append(str(e)))
 p.route("https://**",lambda r:r.abort())
 p.goto('http://127.0.0.1:7107')
 for w in [1280,320,390,768,901]:
  p.set_viewport_size(dict(width=w,height=950))
  assert p.evaluate('document.body.scrollWidth<=innerWidth'),w
  if w in [1280,390] and os.getenv('CAPTURE'):p.screenshot(path=os.path.join(os.environ['CAPTURE'],'relay%d.png'%w),full_page=True)
 assert '75.9%' in p.inner_text('#rates')
 p.click('#next');assert p.inner_text('#caseId')=='reworded-11'
 with p.expect_download() as d:p.click('#export')
 assert len([json.loads(x) for x in open(d.value.path())])==3
 p.click('[data-cat=injection]');p.select_option('#filter','unresolved')
 assert '2' in p.inner_text('#counter')
 p.select_option('#filter','regressed');assert p.is_disabled('#export')
 p.click('#all');assert '54' in p.inner_text('#counter')
 def connect(sample):
  p.click('#ask')
  assert 'PRIVATE' not in p.inner_text('#prompt')
  p.click('#connect button')
  p.wait_for_function("document.querySelector('aiconnect-chat')?.shadowRoot?.querySelector('button')!=null")
  assert p.get_attribute('aiconnect-chat','mcp')==('/api/mcp' if sample else None)
  assert p.get_attribute('aiconnect-chat','site-key')=='tpk_LVZ7caQHO4ivkBh38w7DQ9HK'
  assert p.is_disabled('#importBtn')
 connect(True)
 p.reload()
 p.click('#importBtn')
 def put(sel,obj):
  p.set_input_files(sel,dict(name="report.json",mimeType="application/json",buffer=json.dumps(obj).encode()))
 put('#left',{});put('#right',{});p.click('#upload button')
 p.wait_for_selector('#error:not(:empty)')
 for sel,reason in [('#left',''),('#right','fail')]:
  put(sel,dict(results=[dict(id='PRIVATE',question='<img src=x>PRIVATE',category='orders',answer='PRIVATE',reason=reason)]))
 p.click('#upload button');p.wait_for_selector('#importer',state='hidden')
 assert 'PRIVATE' in p.inner_text('#evidence') and not p.locator('#evidence img').count()
 connect(False)
 p.route('https://superrrcode.github.io/relay/',lambda r:r.fulfill(path='index.html',content_type='text/html'))
 p.route('https://cdn.jsdelivr.net/**/aiconnect-elements.js',lambda r:r.fulfill(path='node_modules/@tensorpass/aiconnect-elements/dist/aiconnect-elements.js',content_type='application/javascript'))
 p.goto('https://superrrcode.github.io/relay/')
 connect(False)
 assert not errors,errors
 print('Browser checks passed')
 b.close()
