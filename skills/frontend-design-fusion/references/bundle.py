"""python3 bundle.py site > inventory.json. Static HTML/CSS subset only."""
import sys,re,json,hashlib
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit,unquote
root=Path(sys.argv[1]).resolve(strict=True)
files={};missing=[];remote=[]
def check(v):
 u=urlsplit(v.strip())
 if u.netloc or u.scheme in ('http','https'):remote.append([name,v])
 elif not u.scheme and u.path:
  p=(f.parent/unquote(u.path)).resolve()
  if root not in p.parents or not p.is_file():missing.append([name,v])
class Reader(HTMLParser):
 def handle_starttag(self,t,attrs):
  for k,v in attrs:
   if v and (k in ('src','poster') or k in ('href','xlink:href') and t in ('link','image','use')):check(v)
for f in sorted(root.rglob('*')):
 if f.is_symlink():raise ValueError('symlink '+str(f))
 if not f.is_file():continue
 name=f.relative_to(root).as_posix()
 with f.open('rb') as fd:
  h=hashlib.sha256()
  for block in iter(lambda:fd.read(1048576),b''):h.update(block)
 files[name]=[f.stat().st_size,h.hexdigest()]
 if f.suffix.lower() in ('.html','.css','.svg'):
  s=f.read_text(encoding='utf8')
  if f.suffix.lower()!='.css':Reader().feed(s)
  for v in re.findall(r"""(?:url\(\s*|@import\s+)['"]?([^'")\s]+)""",s,re.I):check(v)
print(json.dumps(dict(files=files,bytes=sum(x[0] for x in files.values()),missing=missing,remote=remote),ensure_ascii=False,indent=2))
sys.exit(int(bool(missing or not files)))
