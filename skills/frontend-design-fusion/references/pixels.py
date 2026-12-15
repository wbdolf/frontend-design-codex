"""Usage: python3 pixels.py start.png repeat.png changed.png restored.png"""
import sys,os
if __name__=="__main__" and sys.path and os.path.realpath(sys.path[0])==os.path.dirname(os.path.realpath(__file__)):sys.path.pop(0)
from PIL import Image,ImageChops
import json,sys
def compare(paths,minimum=.02):
    if len(paths)!=4 or not 0<minimum<=1:raise ValueError('four images and a positive fraction required')
    a,*rest=[Image.open(p).convert('RGB') for p in paths]
    if any(x.size!=a.size for x in rest):return dict(status='review',reason='size')
    def diff(b):
        r,g,f=ImageChops.difference(a,b).split()
        return sum(ImageChops.lighter(r,ImageChops.lighter(g,f)).histogram()[24:])/(a.width*a.height)
    noise,change,back=map(diff,rest)
    status='unstable' if noise>minimum/4 else 'unchanged' if change<minimum else 'drift' if back>minimum/4 else 'changed'
    return dict(status=status,noise=noise,change=change,back=back,minimum=minimum)
if __name__=='__main__':print(json.dumps(compare(sys.argv[1:])))
