"""Allocate a single recovery pass after rejected proposals."""
from adaptive import FIELDS,validate,number

def plan(rows,baseline,used,edit,reserve):
    validate(baseline,True)
    for vector in [used,edit,reserve]:validate(vector)
    if reserve['contexts']<2 or any(edit[k]<=0 for k in FIELDS if k!='contexts'):
        raise ValueError('include both reviewers and full execution costs')
    for r in rows.values():
        if type(r['required'])!=bool or type(r['severity'])!=int or r['severity'] not in range(4) or not number(r['score']) or not 0<=r['score']<=100:
            raise ValueError('invalid rating')
    order=sorted(rows,key=lambda k:(not rows[k]['required'],-rows[k]['severity'],rows[k]['score'],k))
    cap={k:2*baseline[k] for k in FIELDS}
    t={k:used[k]+reserve[k] for k in FIELDS}
    ids=[]
    for key in order:
        p={k:t[k]+edit[k] for k in FIELDS}
        if any(p[k]>cap[k] for k in FIELDS):break
        t=p
        ids.append(key)
    return dict(eligible=order,used=used,estimate=edit,projected=t if ids else used,cap=cap,ids=ids,pending=[k for k in order if rows[k]['required'] and k not in ids])
