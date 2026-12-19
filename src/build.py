# Builds the app from these sources into ../web (website) and ../Heures/Web (iPhone app).
# Run:  cd src && python3 build.py && node test.js
import os
D = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(D)
rd = lambda f: open(os.path.join(D, f)).read()
VER = rd('VERSION').strip()   # one number for app + website: bump it after every push
src = rd('app.src.html').replace('/*VER*/', VER).replace('/*CALC*/', rd('calc.js')).replace('/*I18N*/', rd('i18n.js')).replace('/*ACCT*/', rd('accounts.js')).replace('/*BOSS*/', rd('boss.js')).replace('/*XS*/', rd('sheets.js').replace('/*BILL*/', rd('billing.js')).replace('/*INV*/', rd('invoice.js'))).replace('/*TASKS*/', rd('tasks.js'))
open(os.path.join(D, 'index.html'), 'w').write(src)   # claude.ai artifact copy (not committed)
native = src.replace('<meta name="viewport" content="width=device-width, initial-scale=1">', '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">')
native = native.replace('<script>', '<script src="fb.js"></script>\n<script>', 1)
open(os.path.join(R, 'Heures/Web/index.html'), 'w').write(native)
web = src.replace('<meta name="viewport" content="width=device-width, initial-scale=1">', '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n<link rel="manifest" href="manifest.json">\n<link rel="apple-touch-icon" href="icon-180.png">\n<meta name="apple-mobile-web-app-capable" content="yes">\n<meta name="mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">\n<meta name="theme-color" content="#ff6414">')
web = web.replace('<script>', '<script src="fb.js"></script>\n<script>if (\'serviceWorker\' in navigator) addEventListener(\'load\', () => navigator.serviceWorker.register(\'sw.js\').catch(() => {}));</script>\n<script>', 1)
open(os.path.join(R, 'web/index.html'), 'w').write(web)
open(os.path.join(R, 'web/version.json'), 'w').write('{"v": %s}' % VER)
print('built v' + VER)
