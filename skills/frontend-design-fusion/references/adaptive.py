"""Plan a batch. No execution or billing. See adaptive.md for input semantics."""
import math, json, sys
FIELDS = ('agent','total','cpu','bytes','views','contexts')


def number(x):
    return type(x) in (int,float) and math.isfinite(x)

def validate(v,baseline=False):
    if set(v)!=set(FIELDS) or any(not number(x) or x<0 or baseline and x==0 for x in v.values()):
        raise ValueError('Invalid six-dimensional budget')
    if v['total']<v['agent'] or any(int(v[k])!=v[k] for k in ('bytes','views','contexts')):
        raise ValueError('Invalid counts or work seconds')

def calibrate(costs,samples):
    if not isinstance(samples,list):raise ValueError('sample list required')
    out={a:dict(v) for a,v in costs.items()}
    if not samples:return out
    def q(k):
        xs=[r[k] for r in samples]
        if any(not number(x) or x<=0 for x in xs):raise ValueError('invalid sample')
        return sorted(xs)[math.ceil(.75*len(xs))-1]
    for c in out.values():
        c.update(cpu=round(1.15*q('cpu'),3),total=c['agent']+1.15*q('seconds'),bytes=math.ceil(1.2*q('bytes')),views=max(r['views'] for r in samples))
    return out

def plan(rows,baseline,used,costs,reserve,history=None,samples=None,phase='all'):
    if phase not in ['all','edit']:raise ValueError('invalid phase')
    if samples is not None:costs=calibrate(costs,samples)
    if not rows: raise ValueError('Empty batch')
    LIMITS={'edit':math.ceil(len(rows)/2),'extra':math.ceil(len(rows)/5)}
    validate(baseline,True)
    validate(used)
    validate(reserve)
    if history is None: history={action:[] for action in LIMITS}
    if set(history)!=set(LIMITS) or set(costs)!=set(LIMITS):raise ValueError('Unknown operation')
    for action,limit in LIMITS.items():
        v=costs[action]
        validate(v)
        if any(v[k]<=0 for k in FIELDS if k!='contexts'):raise ValueError('Include testing and source costs')
        a=history[action]
        if type(a)!=list or len(a)>limit or len(set(a))!=len(a) or not set(a)<=set(rows):raise ValueError('Invalid history')
    order=[]
    for code,r in rows.items():
        if phase=='edit' and any(code in h for h in history.values()):continue
        vis=r['visual']
        if len(vis)!=7 or any(type(x)!=int or not 0<=x<=10 for x in vis) or not number(r['test']) or not 0<=r['test']<=30:
            raise ValueError('Invalid ratings')
        if any(type(r[k])!=bool for k in ('blocked','fit','required','local')):raise ValueError('Invalid flags')
        urgent=r['blocked'] or not r['fit'] or r['required']
        total=sum(vis)+r['test']
        if type(r.get('uncertain',False))!=bool:raise ValueError('Invalid uncertainty')
        sev=r.get('severity',0)
        if type(sev)!=int or not 0<=sev<=3:raise ValueError('Invalid severity')
        urgent=urgent or sev==3
        if urgent or total<90 or min(vis)<=6 or r.get('uncertain') or sev>=2:
            order.append((not urgent,not r['blocked'],total,-sev,min(vis),code))
    cap={k:2*baseline[k] for k in FIELDS}
    projected={k:used[k]+reserve[k] for k in FIELDS}
    todo={a:[] for a in LIMITS}
    deferred={}
    pending=[]
    def attempt(code,a):
        if phase=='edit' and a=='extra':return ['locked']
        estimate={k:projected[k]+costs[a][k] for k in FIELDS}
        reasons=[k for k in FIELDS if estimate[k]>cap[k]]
        if code in history[a] or len(history[a])+len(todo[a])>=LIMITS[a]:reasons.append('limit')
        if not reasons:
            todo[a].append(code)
            projected.update(estimate)
        return reasons

    optional=[]
    for opt,_,total,negative_severity,weak,code in sorted(order):
        if opt:
            optional.append((total,weak,code))
            continue
        prefer=not rows[code]['local'] or negative_severity==-3
        a='extra' if prefer or code in history['edit'] else 'edit'
        reasons=attempt(code,a)
        if reasons and rows[code]['local']:
            reasons=attempt(code,'edit' if a=='extra' else 'extra')
        if reasons:
            deferred[code]=reasons
            pending.append(code)
    exploration={}
    for total,weak,code in optional:
        if pending:
            deferred[code]=['required pending']
            continue
        r=rows[code]
        reasons=[]
        if total<87 or weak<=6 or not r['local'] or r.get('uncertain'):
            reasons=attempt(code,'extra')
            exploration[code]=reasons
            if not reasons:continue
        if r['local']:reasons=attempt(code,'edit')
        if reasons:deferred[code]=reasons
    return dict(**todo,limits=LIMITS,exploration=exploration,deferred=deferred,unfunded_required=pending,projected=projected,
                headroom={k:cap[k]-projected[k] for k in FIELDS},over_budget=any(projected[k]>cap[k] for k in FIELDS))

if __name__=='__main__':
    with open(sys.argv[1],encoding='utf8') as f:print(json.dumps(plan(**json.load(f)),ensure_ascii=False,indent=2))
