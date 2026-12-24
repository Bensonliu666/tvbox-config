import os

p = 'config.json'
src = open(p, encoding='utf-8').read()

if '"key":"huayi2"' in src:
    print('already present, skip insert')
else:
    name = "\U0001F4FA\u2503\u534e\u8c0a\u76f4\u8fde\u2503PY"
    api = "./PY/\u534e\u8c0a\u76f4\u8fde.py"
    new = '{"key":"huayi2","name":"%s","type":3,"api":"%s","searchable":1,"quickSearch":1,"filterable":0,"changeable":1},' % (name, api)
    lines = src.split('\n')
    idx = [i for i, l in enumerate(lines) if '"key":"GZYS"' in l]
    assert idx, 'anchor GZYS not found'
    lines.insert(idx[0] + 1, new)
    open(p, 'w', encoding='utf-8', newline='\n').write('\n'.join(lines))
    print('inserted at line', idx[0] + 2)

f = 'PY/\u534e\u8c0a\u76f4\u8fde.py'
if os.path.exists(f):
    print('py size', os.path.getsize(f))
