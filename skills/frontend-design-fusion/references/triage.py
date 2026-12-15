"""JSON input {"limit":1,"rows":{"A":{"s":[8,7,8,6,8,8,8],"issues":[],"local":true}}}.
s can be a mean of independent votes. issues lists confirmed failures."""
import sys,json
def validate(r):
    if len(r['s'])!=7 or not all(type(x) in (int,float) and 0<=x<=10 for x in r['s']):raise ValueError('ratings')
    if type(r['local'])!=bool or type(r['issues'])!=list or not all(type(i)==str and i.strip() for i in r['issues']):raise ValueError('evidence')
def plan(rows,limit):
    if type(limit)!=int or limit<0:raise ValueError('limit')
    for r in rows.values():validate(r)
    keys=sorted((k for k,r in rows.items() if r['issues'] or sum(r['s'])<56 or min(r['s'][:4])<7),key=lambda k:(not rows[k]['issues'],min(rows[k]['s'][:4]),sum(rows[k]['s']),k))
    return dict(actions={k:'edit' if rows[k]['local'] else 'extra' for k in keys[:limit]},pending=keys[limit:])
def choose(old,new,resolved):
    for r in (old,new):validate(r)
    a,b=old['s'],new['s']
    if resolved is True and not new['issues'] and all(y>=x for x,y in zip(a[:4],b[:4])) and (sum(b)>sum(a) or (old['issues'] and sum(b)==sum(a))):return 'new'
    return 'hold' if old['issues'] else 'old'
if __name__=='__main__':
    with open(sys.argv[1]) as f:print(json.dumps(plan(**json.load(f))))
