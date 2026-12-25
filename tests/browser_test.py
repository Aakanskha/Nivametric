"""Run: pip install playwright && playwright install chromium && python tests/browser_test.py [folder for screenshots]"""
from playwright.sync_api import sync_playwright
import pathlib, sys, tempfile
OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else tempfile.mkdtemp())
with sync_playwright() as p:
    try: b = p.chromium.launch()
    except Exception: b = p.chromium.launch(channel='chrome')
    pg = b.new_page(viewport=dict(width=1280, height=900)); errs = []; bad = 0
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/fonts.g*', lambda r: r.abort())
    U = (pathlib.Path(__file__).resolve().parent.parent / 'index.html').as_uri()
    def ok(n, c):
        global bad; bad += not c; print('PASS' if c else 'FAIL', n)
    main = lambda: pg.inner_text('#main')
    def go(h): pg.evaluate(f"location.hash='{h}'"); pg.wait_for_timeout(60)
    shot = lambda n: pg.screenshot(path=str(OUT / f'{n}.png'), full_page=True)
    pg.goto(U, wait_until='domcontentloaded'); pg.wait_for_timeout(100)
    need = lambda: pg.inner_text('.need b'); ok('banner counts 8 queries', need() == '8'); pg.click('.btn.white'); pg.wait_for_timeout(60); ok('banner opens exactly those 8', '1 to 8 of 8' in main() and pg.locator('tbody tr').count() == 8 and 'Need action 8' in main()); shot('00-need'); pg.click('.back'); pg.wait_for_timeout(60); shot('01-dashboard')
    ok('no back link on dashboard', pg.locator('.back').count() == 0)
    pg.click('.cal .btn >> nth=0'); ok('calendar opens', pg.locator('.pop').is_visible()); pg.click('.pop [data-d="2026-12-23"]'); ok('past date', 'Received on 23 Dec' in main()); pg.click('.cal .btn >> nth=0'); pg.click('.pop >> text=Go to today')
    pg.click('.person >> nth=0'); pg.wait_for_timeout(60); ok('Tara page has 9 queries', 'All queries: 9' in main() and 'Back to Dashboard' in main()); shot('02-member')
    pg.click('[data-do=date][aria-label="Previous day"]'); ok('previous day', 'Previous day' in main())
    pg.click('.back'); pg.wait_for_timeout(60); ok('back goes to dashboard', 'action now' in main())
    pg.click('nav >> text=Assign work'); pg.wait_for_timeout(60); shot('03-assign')
    r = '.arow[data-row="Q-1013"] '; pg.select_option(r + 'select[data-ch=owner]', 'Tara'); pg.fill(r + 'input', 'Call client first'); pg.click(r + '[data-do=save]'); pg.wait_for_timeout(60)
    ok('assigned to Tara', 'Tara' in pg.inner_text(r) and '10 of 14' in pg.inner_text('.strip') and 'Call client first' in pg.inner_text(r)); pg.reload(); pg.wait_for_timeout(100); ok('still with Tara after refresh', '10 of 14' in pg.inner_text('.strip'))
    pg.click(r + '.imm'); ok('priority choice appears', pg.locator(r + 'select[data-ch=prio]').count() == 1); pg.click(r + '[data-do=save]'); ok('Immediate falls to 12', 'Immediate 12' in main()); pg.click('#toast >> text=Undo'); ok('undo', 'Immediate 13' in main())
    pg.click('.arow[data-row="Q-1001"] a'); pg.wait_for_timeout(60); ok('details', 'What the client asked' in main() and 'AI summary' in main() and 'Back to Assign work' in main()); shot('04-details')
    pg.click('text=Acknowledge'); ok('acknowledged in history', 'Meera acknowledged it' in main()); pg.click('[data-s="On hold"]'); ok('hold pauses time', 'Paused' in main()); pg.click('#toast >> text=Undo')
    pg.click('.quick >> nth=2'); pg.click('[data-do=send]'); pg.wait_for_timeout(80); ok('email sent', 'Email sent to Diya' in main()); pg.click(".sent a"); pg.wait_for_timeout(60)
    ok("Diya's inbox", 'When will you close it?' in main() and 'Orvanta Capital, Chirag' in main()); shot('05-mail'); pg.click('[data-do=openreply]'); pg.fill('#reply', 'File is ready by 6 PM.'); pg.click('[data-do=reply]'); pg.click('.back'); pg.wait_for_timeout(60); ok('reply reaches details', 'Diya replied' in main())
    pg.click('[data-s="Closed"]'); ok('mark done', 'Open again' in main())
    go('list'); ok('list', 'All 120' in main() and 'Immediate 12' in main() and 'Closed 49' in main()); shot('06-list'); pg.click('[data-do=sync]'); ok('sync adds 3', 'All 123' in main()); pg.select_option('[data-ch=lrm]', 'Meera'); ok('new emails wait for the manager', 'Cannot log in since morning' in main())
    go('teams'); ok('support teams', '23 from clients, 2 from the CE team' in main()); pg.click('[data-do=topen] >> nth=0'); shot('07-teams'); pg.click('[data-do=send]'); pg.wait_for_timeout(80); ok('message from support teams', 'Email sent to' in main() and 'You asked at' in main()); pg.select_option('[data-ch=tKind]', 'Cost sheet'); ok('filter by kind', '1 to 2 of 2' in main()); 
    go('search'); pg.fill('#sq', 'Quorvia'); ok('search answer', 'Quorvia Advisors: 10 queries not closed' in main()); shot('08-search'); pg.fill('#sq', 'Qourvia'); ok('spelling help', 'Did you mean Quorvia?' in main()); pg.click('text=Did you mean'); ok('spelling fixed', pg.input_value('#sq') == 'Quorvia'); pg.fill('#sq', '<img src=x onerror=alert(1)>'); ok('typed code is shown as text', pg.locator('#hits img').count() == 0); pg.click('text=Late now'); ok('quick search', 'found' in main())
    go('q/Q-1002'); pg.evaluate("window.claude={use:async()=>({json:async()=>({text:'Neeta needs two agreement copies for the legal team.'})})}"); pg.click('[data-do=rewrite]'); pg.wait_for_timeout(100); ok('live AI text is shown', 'Just written by Claude' in main())
    pg.evaluate("window.claude={use:async()=>({json:async()=>({text:'Q-9999 is 77 hours late for this client.'})})}"); pg.click('[data-do=rewrite]'); pg.wait_for_timeout(100); ok('invented AI text is rejected', 'Q-9999' not in main()); pg.evaluate('delete window.claude'); go('dashboard')
    pg.click('.demo summary'); pg.click('[data-do=error]'); pg.wait_for_timeout(80); ok('server error', 'Server error' in pg.inner_text('#modal')); pg.screenshot(path=str(OUT / '09-error.png')); pg.click('[data-do=errtry]'); pg.click('[data-do=errtry]'); ok('server back', 'The server is back' in pg.inner_text('#modal')); pg.click('[data-do=errclose]')
    pg.click('.demo summary'); pg.click('[data-do=day]'); ok('next day', 'Fri 25 Dec' in main()); go('member/Tara'); ok('closed ones left the page', 'New today' in main() and 'Closed today' in main() and 'Q-1109' not in main()); shot('10-nextday')
    pg.click('.demo summary'); pg.click('[data-do=reset]'); go('dashboard'); ok('reset', need() == '8')
    for w in (390, 700, 820, 960, 1100, 1280, 1440):
        pg.set_viewport_size(dict(width=w, height=850))
        for h in ('dashboard', 'member/Tara', 'assign', 'q/Q-1001', 'mail/Diya', 'list', 'teams', 'search'):
            go(h); s = pg.evaluate('document.documentElement.scrollWidth'); x = pg.evaluate("[...document.querySelectorAll('.scroll,.scroll *')].filter(e=>e.scrollWidth>e.clientWidth+1&&e.clientWidth&&getComputedStyle(e).display!='inline').map(e=>e.className||e.tagName).slice(0,4)"); ok(f'{w}px {h} fits without side scroll {x}', s <= w and not x)
        go('dashboard'); shot(f'w{w}')
    ok('no script errors', not errs); print(errs, 'failed:', bad); b.close(); sys.exit(bad > 0)
