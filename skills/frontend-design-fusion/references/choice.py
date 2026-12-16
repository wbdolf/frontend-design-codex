"""Input: {"plans":[{"id":"a","shape":"...","cause":"...","layout":"...","comparison":true,"identity":true,"evidence":"..."} ...],"selected":"a","reason":"..."}; null selected means rebuild."""
import json,sys
def check(data):
    plans=data['plans']
    if len(plans)<3 or not str(data.get('reason') or '').strip(): raise ValueError('missing alternatives or rationale')
    ids=set()
    eligible=[]
    for plan in plans:
        key=plan['id']
        if not isinstance(key,str) or not key.strip() or key in ids: raise ValueError('duplicate or empty id')
        ids.add(key)
        if not isinstance(plan.get('evidence'),str) or not plan['evidence'].strip(): raise ValueError('missing observation')
        if all(plan.get(k) is True for k in ('comparison','identity')): eligible.append(key)
    if data['selected'] is not None and data['selected'] not in eligible: raise ValueError('selected without evidence')
    for field in ('shape','cause','layout'):
        vals=[p.get(field) for p in plans]
        if any(not isinstance(v,str) or not v.strip() for v in vals):raise ValueError('missing '+field)
        if len({''.join(v.lower().split()) for v in vals})<2:raise ValueError('only one '+field)
    if 'boards' in data or 'winner' in data:
        boards=data['boards']
        ids=[b.get('id') for b in boards]
        if len(boards)<3 or len(set(ids))!=len(ids) or not all(isinstance(x,str) and x.strip() for x in ids): raise ValueError('invalid boards')
        if any(not isinstance(b.get('loss'),str) or not b['loss'].strip() for b in boards): raise ValueError('missing tradeoff')
        if data.get('winner') is not None and (data['winner'] not in ids or data['selected'] is None): raise ValueError('invalid winner')
    return eligible
def full(data):
    for p in data['plans']:
        for k in ('comparison','identity'):
            if type(p.get(k)) is not bool: raise ValueError(k+' must be true or false')
    if not data.get('boards') or 'winner' not in data: raise ValueError('missing board decision')
    return check(data)
if __name__=='__main__':
    with open(sys.argv[-1],encoding='utf8') as f:data=json.load(f)
    print('eligible', (full if '--full' in sys.argv else check)(data),'selected',data['selected'] or 'REBUILD')
