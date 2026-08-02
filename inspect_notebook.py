import json
from pathlib import Path

p = Path(r'c:/Users/GOSY/Desktop/Work hard Play hard/Scan-eo/Untitled.ipynb')
nb = json.loads(p.read_text(encoding='utf-8'))
for i, cell in enumerate(nb['cells']):
    src = ''.join(cell.get('source', []))
    if 'TfidfVectorizer' in src or 'texte_propre' in src or 'preprocess' in src:
        print('CELL', i, cell['cell_type'])
        print(src[:6000])
        print('---')
