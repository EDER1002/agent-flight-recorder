"""Optional Chromium UI smoke test; Python Playwright + Chromium required."""
import os
import tempfile
import subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright

with tempfile.TemporaryDirectory(prefix='afr-dashboard-ui-') as d:
    catalog, policy = Path(d)/'catalog.html', Path(d)/'policy.html'
    subprocess.run(['node','bin/afr.js','dashboard',str(catalog),'examples/swarm/incident.jsonl','examples/demo/incident.jsonl','examples/swarm/incomplete.jsonl'],check=True,capture_output=True)
    subprocess.run(['node','bin/afr.js','dashboard-regression',str(policy),'examples/swarm/incident.jsonl','examples/swarm/recovery.jsonl','examples/regression/efficiency-policy.json'],check=True,capture_output=True)
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN','/usr/bin/chromium'),args=['--no-sandbox'])
        page=browser.new_page(viewport={'width':1440,'height':1000})
        errors, requests, violations=[],[],[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('request',lambda r:requests.append(r.url))
        page.on('console',lambda m:violations.append(m.text) if 'Content Security Policy' in m.text else None)
        page.set_content(catalog.read_text())
        assert page.locator('#catalog button').count()==3
        assert page.locator('#content .event').count()==15
        page.get_by_role('button',name='Findings',exact=True).click()
        assert page.locator('#content article').count()==2
        page.locator('#content article').first.get_by_role('button',name='#13',exact=True).click()
        assert '#13 · task.blocked' in page.locator('#event-detail').inner_text()
        page.get_by_role('button',name='Back to evidence source').click()
        assert page.locator('#content article').count()==2
        if os.environ.get('AFR_DASHBOARD_SCREENSHOT'):page.screenshot(path=os.environ['AFR_DASHBOARD_SCREENSHOT'],full_page=True)
        page.get_by_role('button',name='Timeline',exact=True).click()
        page.get_by_role('button',name='Errors only').click()
        assert page.locator('#content .event').count()==5
        page.get_by_role('searchbox').fill('task.blocked')
        assert page.locator('#content .event').count()==2
        page.locator('#catalog button').nth(1).click()
        page.get_by_role('button',name='Findings',exact=True).click()
        assert 'plausible_not_proven' in page.locator('#content').inner_text()
        page.locator('#catalog button').nth(2).click()
        assert 'unknown' in page.locator('#outcome').inner_text().lower()
        assert 'incomplete capture' in page.locator('#outcome').inner_text().lower()
        page.set_content(policy.read_text())
        page.get_by_role('button',name='Policy',exact=True).click()
        assert 'inconclusive' in page.locator('#content').inner_text().lower()
        page.get_by_role('button',name='B #15',exact=True).first.click()
        assert 'Mission 01' in page.locator('#mission-title').inner_text()
        assert '#15 · mission.end' in page.locator('#event-detail').inner_text()
        page.get_by_role('button',name='Back to evidence source').click()
        page.get_by_role('button',name='C #17',exact=True).first.click()
        assert 'Mission 02' in page.locator('#mission-title').inner_text()
        assert '#17 · mission.end' in page.locator('#event-detail').inner_text()
        page.set_viewport_size({'width':390,'height':844})
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert not errors,errors
        assert not violations,violations
        assert not any(u.startswith(('http:','https:')) for u in requests),requests
        print('PASS: catalog, filters, findings, exact evidence jump and back, legacy and incomplete views, both policy evidence namespaces, mobile geometry, no HTTP requests, no page errors or CSP violations')
        browser.close()
