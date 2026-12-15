"""Offline pairwise review of browser layout-trace.cjs records. No quality scores."""
import itertools,json,math,sys
ROLES=('heading','subject','options','action')
def overlap(a,b,mirror=False):
    x,y,r,t=a
    u,v,k,h=b
    if mirror:u,k=1-k,1-u
    inter=max(0,min(r,k)-max(x,u))*max(0,min(t,h)-max(y,v))
    return inter/((r-x)*(t-y)+(k-u)*(h-v)-inter)
def text(value):
    return isinstance(value,str) and bool(value.strip()) and value==value.strip()
def valid(box):
    return (isinstance(box,list) and len(box)==4 and
        all(type(v) in (int,float) and math.isfinite(v) and 0<=v<=1 for v in box)
        and box[0]<box[2] and box[1]<box[3])
def compare(rows,threshold=.72):
    if type(threshold) not in (int,float) or not 0<threshold<=1:raise ValueError('threshold')
    if not isinstance(rows,list):raise ValueError('rows must be a list')
    keys=set();topics={}
    good=[];reject=[];pairs=[];excluded=0
    for r in rows:
        if not isinstance(r,dict) or not all(text(r.get(k)) for k in ('id','topic','state')):raise ValueError('identity')
        if not all(type(r.get(k)) is int and r[k]>0 for k in ('width','viewport','height')) or r['height']<r['viewport']:raise ValueError('dimensions')
        key=(r['id'],r['width'],r['viewport'],r['state'])
        if key in keys:raise ValueError('duplicate capture')
        if topics.setdefault(r['id'],r['topic'])!=r['topic']:raise ValueError('topic changed for page')
        keys.add(key)
        issues=r.get('issues')
        if not isinstance(issues,list) or not all(text(x) for x in issues):raise ValueError('issues')
        regions=r.get('regions')
        if not isinstance(regions,dict):raise ValueError('regions')
        if not all(valid(regions.get(k)) for k in ROLES):issues=issues+['incomplete rectangles']
        if issues:reject.append({'key':key,'reasons':issues})
        else:good.append(r)
    for a,b in itertools.combinations(good,2):
        if (a['topic']==b['topic'] or a['id']==b['id'] or
            any(a[k]!=b[k] for k in ('width','viewport','state'))):
            excluded+=1
            continue
        def test(mirror):
            roles={k:overlap(a['regions'][k],b['regions'][k],mirror) for k in ROLES}
            return sum(roles.values())/len(roles),roles
        normal,nparts=test(False)
        flipped,fparts=test(True)
        best=max(normal,flipped)
        pairs.append({'ids':[a['id'],b['id']],'width':a['width'],'viewport':a['viewport'],'state':a['state'],
            'direct':round(normal,5),'mirror':round(flipped,5),'alignment':'direct' if normal>=flipped else 'mirror',
            'roles':{k:round(v,5) for k,v in (nparts if normal>=flipped else fparts).items()},
            'review':best>=threshold})
    return {'threshold':threshold,'accepted':len(good),'rejected':reject,'excluded':excluded,'pairs':pairs,
            'flagged':sum(p['review'] for p in pairs) if pairs else None}
if __name__=='__main__':
    if len(sys.argv)!=2:raise SystemExit('usage: python3 -B structure.py rows.json')
    with open(sys.argv[1],encoding='utf-8') as f:print(json.dumps(compare(json.load(f)),indent=2,ensure_ascii=False))
