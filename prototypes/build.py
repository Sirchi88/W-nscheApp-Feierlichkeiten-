"""Baut die Prototypen als eigenständige HTML-Dateien (Bilder eingebettet) nach dist/."""
import base64, io, pathlib
from PIL import Image
root = pathlib.Path(__file__).parent
src, dist = root / 'src', root / 'dist'
dist.mkdir(exist_ok=True)
buf = io.BytesIO()
Image.open(root / 'assets/familie.jpg').convert('RGB').save(buf, 'JPEG', quality=82, optimize=True, progressive=True)
photo = 'data:image/jpeg;base64,' + base64.b64encode(buf.getvalue()).decode()
kids = {k: 'data:image/jpeg;base64,' + base64.b64encode((root / f'assets/{k}.jpg').read_bytes()).decode() for k in ('malia', 'nele')}
eye = 'data:image/png;base64,' + base64.b64encode((root / 'assets/caro-zwinkern.png').read_bytes()).decode()
parts = {k: (src / f).read_text() for k, f in [('SPLASH_CSS', 'splash.css'), ('SHEET_CSS', 'sheet.css'), ('SPLASH', 'splash.html'), ('SHEET', 'sheet.html'), ('SHARED_JS', 'shared.js')]}
titles = {'vorschlag-3a': 'Wunsch<i>werk</i>', 'vorschlag-1': 'WUNSCHZETTEL', 'vorschlag-2': 'Unsere<br><i>Wunschzettel</i>', 'vorschlag-3': 'Wunsch<i>zettel</i>'}
for page in sorted(src.glob('vorschlag-*.html')):
    html = page.read_text()
    for k, v in parts.items():
        html = html.replace('{{%s}}' % k, v)
    html = html.replace('{{SPLASH_TITLE}}', titles.get(page.stem, 'Wunsch<i>zettel</i>')).replace('{{PHOTO}}', photo).replace('{{EYE}}', eye).replace('{{KID_MALIA}}', kids['malia']).replace('{{KID_NELE}}', kids['nele'])
    (dist / page.name).write_text(html)
    print('gebaut:', dist / page.name, len(html) // 1024, 'KB')
