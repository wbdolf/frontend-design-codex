"""Apply only after decoding independent visual reviews. Both inputs use the same rubric."""
def choose(old,new):
    for r in (old,new):
        if len(r['visual'])!=7 or any(type(v)!=int or not 0<=v<=10 for v in r['visual']):
            raise ValueError('seven integer visual ratings required')
        if type(r['test']) not in (int,float) or not 0<=r['test']<=30:raise ValueError('invalid test')
        if any(type(r[k])!=bool for k in ('required','damage','regression')):raise ValueError('invalid flags')
        issues=r.get("issues",[])
        if not isinstance(issues,list) or any(not isinstance(x,str) or not x.strip() for x in issues) or len(set(issues))!=len(issues):raise ValueError("invalid issues")
    if ("issues" in old)!=("issues" in new):raise ValueError("mismatched evidence")
    before,after=(set(r.get("issues",[])) for r in (old,new))
    a,b=old['visual'],new['visual']
    unsafe=old['required'] or old['damage'] or old['regression']
    if after-before or new['required'] or new['damage'] or new['regression'] or any(b[i]+2<=a[i] for i in (4,5)):
        return 'hold' if unsafe else 'old'
    if unsafe:return 'new'
    if new['test']<old['test'] or sum(b)<sum(a):return 'old'
    return 'new' if after<before or sum(b)+new['test']>sum(a)+old['test'] else 'old'
