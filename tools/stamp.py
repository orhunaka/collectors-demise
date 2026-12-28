"""Run before every publish: gives this deploy a build id, so phones and browsers load the new files.

- index.html: every css/js link gets ?v=<build>, so a cached old file is never reused after an update
- grave-six/: the same for the shooter's page and the files its modules import
- version.json: the current build, which the game checks to refresh itself when a new deploy is out
"""
import json, re, time, pathlib

root = pathlib.Path(__file__).resolve().parent.parent
build = time.strftime('%Y%m%d%H%M%S', time.gmtime())
version = re.search(r"version: '([^']+)'", (root / 'js/config.js').read_text()).group(1)

html = (root / 'index.html').read_text()
html = re.sub(r'((?:href|src)="(?:css|js)/[\w-]+\.(?:css|js))(?:\?v=\w+)?"', rf'\1?v={build}"', html)
html = re.sub(r'<meta name="cd-build" content="\w*" />', f'<meta name="cd-build" content="{build}" />', html)
if 'name="cd-build"' not in html:
    html = html.replace('<meta charset="utf-8" />', f'<meta charset="utf-8" />\n    <meta name="cd-build" content="{build}" />', 1)
(root / 'index.html').write_text(html)
# Grave Six: every link to one module must carry the same ?v, or the browser would load that module twice
gs = root / 'grave-six'
page = re.sub(r'(src="(?:\.\./js/)?[\w-]+\.js)(?:\?v=\w+)?"', rf'\1?v={build}"', (gs / 'index.html').read_text())
(gs / 'index.html').write_text(page)
for f in gs.glob('*.js'):
    f.write_text(re.sub(r"((?:from |import\()'\./[\w-]+\.js)(?:\?v=\w+)?'", rf"\1?v={build}'", f.read_text()))

(root / 'version.json').write_text(json.dumps({'build': build, 'version': version}) + '\n')
print('build', build, 'version', version)
