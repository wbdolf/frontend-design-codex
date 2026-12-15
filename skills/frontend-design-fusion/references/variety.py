"""python3 variety.py observations.json
Input is a JSON object mapping unique page IDs to human labels.
{"p":{"topic":"project1","type":"side","art":"ink"},
 "q":{"topic":"project2","type":"stack","art":"ink"}}
Use the same topic for related pages and repeats. Excludes same-topic pairs.
"""
import json,sys,itertools,collections
def compare(rows):
 if not isinstance(rows,dict):raise ValueError('mapping required')
 for r in rows.values():
  if not isinstance(r,dict) or any(not isinstance(r.get(k),str) or not r[k].strip() for k in ('topic','type','art')):raise ValueError('nonempty topic, type and art required')
 same={'type':0,'art':0,'both':0};n=0;matches=[]
 for x,y in itertools.combinations(sorted(rows),2):
  a,b=rows[x],rows[y]
  if a['topic']==b['topic']:continue
  n+=1
  s=a['type']==b['type'];t=a['art']==b['art']
  same['type']+=s;same['art']+=t;same['both']+=s and t
  if s and t:matches.append([x,y])
 return dict(pairs=n,counts=same,rates={k:v/n if n else None for k,v in same.items()},both=matches,hist={k:dict(collections.Counter(x[k] for x in rows.values())) for k in ['type','art']})
if __name__=='__main__':
 with open(sys.argv[1],encoding='utf8') as f:print(json.dumps(compare(json.load(f)),ensure_ascii=False,indent=2))
