"""Offline inventory. Run python3 -B asset-check.py manifest.json DIRECTORY.
manifest.json is {"entries":[{"path":"media/...","bytes":1,"sha256":"...",
"role":"...","source":"...","rights":"...","fallback":"...","license_file":"..."}]}.
license_file is optional except for fonts. This checks consistency, not ownership.
"""
import hashlib,json,sys
from pathlib import Path,PurePosixPath
def entry(root,value):
    if not isinstance(value,str) or not value.strip():raise ValueError('file name required')
    rel=PurePosixPath(value)
    if rel.is_absolute() or '..' in rel.parts:raise ValueError('outside inventory root')
    p=root/rel
    if not p.resolve().is_relative_to(root) or not p.is_file():raise ValueError('missing or external file '+value)
    return p
def audit(document,folder):
    root=Path(folder).resolve(strict=True)
    rows=document['entries']
    if not isinstance(rows,list) or not rows:raise ValueError('no assets')
    seen=set();total=0
    for row in rows:
        p=entry(root,row['path'])
        if p.resolve() in seen:raise ValueError('duplicate asset '+row['path'])
        seen.add(p.resolve())
        if any(not isinstance(row.get(k),str) or not row[k].strip() for k in ('role','source','rights','fallback')):
            raise ValueError('incomplete metadata '+row['path'])
        data=p.read_bytes()
        if not data or type(row['bytes']) is not int or len(data)!=row['bytes'] or hashlib.sha256(data).hexdigest()!=row['sha256']:
            raise ValueError('asset differs '+row['path'])
        if p.suffix.lower() in {'.ttf','.otf','.woff','.woff2'} or row.get('license_file'):
            lic=entry(root,row['license_file'])
            if lic.resolve()==p.resolve() or not lic.read_text().strip():raise ValueError('missing license')
        total+=len(data)
    return {'assets':len(seen),'bytes':total}
if __name__=='__main__':
    if len(sys.argv)!=3:raise SystemExit('usage: python3 -B asset-check.py manifest.json DIRECTORY')
    print(json.dumps(audit(json.loads(Path(sys.argv[1]).read_text()),sys.argv[2])))
