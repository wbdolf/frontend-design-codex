"""Offline direction assignment. Input groups by independent client, not by screen."""
from collections import Counter
import json,sys
def allocate(options):
 if not isinstance(options,dict) or not options:raise ValueError('independent briefs required')
 eligible={}
 for k,vs in options.items():
  if not isinstance(vs,list) or not vs:raise ValueError(k)
  for v in vs:
   if not isinstance(v,dict) or any(not isinstance(v.get(s),str) or not v[s].strip() for s in ['layout','medium','why']) or type(v.get('fit'))!=int or not 0<=v['fit']<=10:raise ValueError(k)
  best=max(x['fit'] for x in vs)
  if best<8:raise ValueError('no qualified option: '+k)
  eligible[k]=[x for x in vs if x['fit']>=max(8,best-1)]
 # Small sets searched exactly. Large batches use a fixed-width beam.
 keys=sorted(eligible,key=lambda k:(len(eligible[k]),k))
 beam=[((0,0,0),[],Counter(),Counter())];pruned=False
 for k in keys:
  pool=[]
  for (_,total,loss),chosen,aa,bb in beam:
   for v in eligible[k]:
    a,b=v['layout'],v['medium']
    ca,cb=aa.copy(),bb.copy()
    ca[a]+=1;cb[b]+=1
    score=(max(sum(i*(i-1)//2 for i in ca.values()),sum(i*(i-1)//2 for i in cb.values())),total+aa[a]+bb[b],loss-v['fit'])
    pool.append((score,chosen+[v],ca,cb))
  pruned|=len(pool)>1024
  beam=sorted(pool,key=lambda a:a[0])[:1024]
 score,chosen,aa,bb=beam[0]
 return dict(selected=dict(zip(keys,chosen)),pruned=pruned,layout_counts=dict(aa),medium_counts=dict(bb),repeated_pairs=score[1])
if __name__=='__main__':
 with open(sys.argv[1],encoding='utf8') as f:print(json.dumps(allocate(json.load(f)),ensure_ascii=False,indent=2))
