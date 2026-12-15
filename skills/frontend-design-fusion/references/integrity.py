"""Flag nearly solid rendered crops for human review. Requires Pillow."""
import os,sys,json
if __name__=='__main__' and os.path.realpath(sys.path[0])==os.path.dirname(os.path.realpath(__file__)):sys.path.pop(0)
from PIL import Image
from collections import Counter
def inspect(path):
 with Image.open(path) as im:
  a=im.convert('RGB')
  a.thumbnail((160,160))
  ratio=max(Counter(tuple(v//16 for v in pixel) for pixel in a.getdata()).values())/(a.width*a.height)
  return dict(dominant=ratio,review=ratio>=.97)
if __name__=='__main__':
 if len(sys.argv)<2:raise SystemExit('pass rendered crop paths')
 print(json.dumps({p:inspect(p) for p in sys.argv[1:]}))
