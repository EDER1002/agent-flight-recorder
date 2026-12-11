"""Optional UI test, requires Python Playwright and Chromium."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN','/usr/bin/chromium'), args=['--no-sandbox'])
    page = browser.new_page(viewport={'width':1280,'height':900})
    errors, requests = [], []
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.on('request',lambda r: requests.append(r.url))
    page.set_content(Path('examples/swarm/incident.html').read_text())
    assert page.locator('tbody tr').count()==15
    assert page.locator('article').count()==5
    if os.environ.get('AFR_SWARM_SCREENSHOT'):
        page.screenshot(path=os.environ['AFR_SWARM_SCREENSHOT'])
    page.locator('article').nth(3).locator('a[href="#e13"]').first.click()
    assert page.locator('tr:target').get_attribute('id')=='e13'
    page.locator('summary').click()
    assert page.locator('details').get_attribute('open') is not None
    assert not errors,errors
    assert not any(u.startswith(('http:','https:')) for u in requests),requests
    print('PASS: 15 events, 3 task cards, 2 blockage cards, evidence link, expandable edges, no page errors or HTTP requests')
    browser.close()
