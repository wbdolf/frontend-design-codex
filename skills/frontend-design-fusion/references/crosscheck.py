"""Compare the same two anonymous submissions in opposite orders. No release decisions."""
from pathlib import Path
import json, argparse,hashlib,math
import score

def fingerprint(folder):
    files=sorted(p for p in folder.rglob('*') if p.is_file() and p.name not in {'review.json','input.json','output.json'})
    if not files: raise ValueError('缺少证据材料')
    digest=hashlib.sha256()
    for p in files:
        if p.is_symlink() or folder.resolve() not in p.resolve().parents:raise ValueError('证据路径越界')
        digest.update(p.relative_to(folder).as_posix().encode()+b'\0'+hashlib.sha256(p.read_bytes()).digest())
    return digest.hexdigest()

def assess(rows, minimum=5):
    if not math.isfinite(minimum) or minimum<=0:raise ValueError('提升门槛应为正数')
    if len(rows)!=4:raise ValueError('需要正反两次配对')
    if any(x['status']!='diagnostic' for x in rows):
        return dict(status='blocked' if any(x['status']=='blocked' for x in rows) else 'incomplete',
                    details=[{k:r[k] for k in ('status','blockers','pending')} for r in rows],deltas=None)
    old,new,revnew,revold=rows
    score.compare(old,revold)
    deltas=[score.compare(old,new)['delta'],score.compare(revold,revnew)['delta']]
    warnings=[];changes={}
    for k,a,b in [('baseline',old,revold),('candidate',new,revnew)]:
        diff=round(abs(a['score']-b['score']),1)
        dims={key:b['ratings'][key]-a['ratings'][key] for key in a['applicable'] if a['ratings'][key]!=b['ratings'][key]}
        changes[k]=dict(spread=diff,dimensions=dims)
        if diff>=5:warnings.append(k+' 单稿分差达到 5 分')
        warnings.extend(k+' '+d+' 相差至少两档' for d,v in dims.items() if abs(v)>=2)
    lo,hi=min(deltas),max(deltas)
    if lo<0<hi:warnings.append('胜负反转')
    if lo<minimum<=hi or lo<=-minimum<hi:warnings.append('仅一次达到门槛')
    status='review' if warnings else 'candidate_lead' if lo>=minimum else 'baseline_lead' if hi<=-minimum else 'below_threshold'
    return dict(status=status,deltas=deltas,minimum=minimum,warnings=warnings,changes=changes)

def run(paths,minimum=5):
    if len(paths)!=4 or len(set(p.resolve() for p in paths))!=4:raise ValueError('请提供四份不同的评分表')
    docs=[json.loads(p.read_text(encoding='utf-8')) for p in paths]
    ids=[score.clean(d.get('reviewer','')) for d in docs]
    if not ids[0] or not ids[2] or ids[0]!=ids[1] or ids[2]!=ids[3] or ids[0]==ids[2]:raise ValueError('每对需同一评审，两对需不同评审')
    hashes=[fingerprint(p.parent) for p in paths]
    if hashes[0]!=hashes[3] or hashes[1]!=hashes[2] or hashes[0]==hashes[1]:raise ValueError('材料不一致、未交换顺序或两稿完全相同')
    rows=[score.evaluate(d,p.parent) for p,d in zip(paths,docs)]
    if any(x['status']!='diagnostic' for x in rows):return dict(assess(rows,minimum),sha256=hashes[:2])
    for d in docs:
        if any(not score.clean(i.get('file')) or Path(i['file']).name in {'review.json','input.json','output.json'} for i in d['items'].values() if not score.clean(i.get('na'))):return dict(status='incomplete',deltas=None,reason='未提供逐项证据路径')
    return dict(assess(rows,minimum),sha256=hashes[:2])

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('paths',type=Path,nargs=4)
    parser.add_argument('--minimum',type=float,default=5)
    args=parser.parse_args()
    try: print(json.dumps(run(args.paths,args.minimum),ensure_ascii=False,indent=2))
    except (OSError,ValueError,KeyError,TypeError,AttributeError) as e:parser.error(str(e))
