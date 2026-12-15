"""Read a local recording around an action and flag likely cuts for visual review."""
import sys,os
if __name__=='__main__' and sys.path and os.path.realpath(sys.path[0])==os.path.dirname(os.path.realpath(__file__)):sys.path.pop(0)
import argparse,json,subprocess
from pathlib import Path
def analyze(frames):
    width=len(frames[0])
    if len(frames)!=31 or not width or not all(len(f)==width for f in frames):
        raise ValueError('31 equal nonempty luma samples required')
    def delta(a,b):
        return round(sum(abs(x-y)>=20 for x,y in zip(a,b))/width,5)
    # Click at sample 6 (offset +200 ms), settled reference at +800 ms.
    early=delta(frames[0],frames[3])
    late=delta(frames[27],frames[30])
    noise=max(early,late)
    total=delta(frames[0],frames[-1])
    floor=max(.005,total*.08,noise*2)
    evidence=[dict(ms=round((i-6)*1000/30),before=delta(frames[0],frames[i]),after=delta(frames[i],frames[-1])) for i in range(6,25)]
    mixed=[r['ms'] for r in evidence if min(r['before'],r['after'])>floor]
    state=('unstable' if noise>.025 else 'small-or-static' if total<.025 else
           'inspect-cut' if not mixed else 'inspect-brief' if len(mixed)<3 else 'inspect-continuity')
    return dict(signal=state,noise=noise,change=total,threshold=round(floor,5),intermediateMs=mixed,observations=evidence)
def run(path,at,roi):
    f=Path(path).resolve(strict=True)
    if not f.is_file() or at<200 or len(roi)!=4:raise ValueError('local recording, at least 200 ms lead-in and normalized crop required')
    x,y,w,h=roi
    if not(0<=x<1 and 0<=y<1 and w>0 and h>0 and x+w<=1 and y+h<=1):raise ValueError('invalid crop')
    filters=f'fps=30,crop=iw*{w}:ih*{h}:iw*{x}:ih*{y},scale=192:120,format=gray'
    raw=subprocess.check_output(['ffmpeg','-nostdin','-loglevel','error','-ss',str((at-200)/1000),'-i',str(f),'-an','-vf',filters,'-frames:v','31','-f','rawvideo','-'])
    n=192*120
    return dict(actionMs=at,roi=roi,**analyze([raw[i:i+n] for i in range(0,len(raw),n)]))
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('file');p.add_argument('at',type=int,help='action time in milliseconds')
    p.add_argument('--roi',nargs=4,type=float,default=[0,0,1,1],metavar=('X','Y','W','H'))
    a=p.parse_args()
    print(json.dumps(run(a.file,a.at,a.roi),indent=2))
