"""Optional UI smoke check; requires Python Playwright and Chromium, not AFR dependencies."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN', '/usr/bin/chromium'), args=['--no-sandbox'])
    page = browser.new_page(viewport={'width':1280,'height':850}, device_scale_factor=1)
    errors, requests = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: requests.append(r.url))
    page.set_content(Path('examples/demo/incident.html').read_text())
    assert page.locator('.event').count() == 18
    if os.environ.get('AFR_SCREENSHOT'):
        page.screenshot(path=os.environ['AFR_SCREENSHOT'], full_page=False)
    page.select_option('#filter', 'errors')
    assert page.locator('.event').count() == 4
    page.get_by_role('button', name='Inspect event 2', exact=True).first.click()
    assert page.locator('#event-2.highlight').count() == 1
    assert page.locator("#causal .finding").count() == 7
    page.get_by_role("button", name="Inspect causal event 6", exact=True).first.click()
    assert page.locator("#event-6.highlight").count() == 1
    assert page.locator("#hypotheses").get_by_text("Alternative:", exact=False).count() == 2
    if os.environ.get("AFR_CAUSAL_SCREENSHOT"):
        page.locator("#causal").scroll_into_view_if_needed()
        page.locator("#causal").screenshot(path=os.environ["AFR_CAUSAL_SCREENSHOT"])
    assert not errors, errors
    assert not any(u.startswith(('http:', 'https:')) for u in requests), requests
    print('PASS: 18 events, 4 filtered errors, evidence jump, 7 causal links, causal jump, 2 alternative hypotheses, no page errors, no HTTP requests')
    browser.close()
