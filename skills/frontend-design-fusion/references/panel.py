"""Validate one anonymized review. Preserve dissent. No aggregate score or release decision."""
import json
import sys
from pathlib import Path

axes = ('第一眼','制作','产品','UI')
checks = ('关键遮挡','结果归属','草稿','滚动','数据一致','失败反馈','重复提交','手势取消','运动路径')
roles = ('美术','产品','体验','真人','自评')

def template():
    return dict(code='', votes=[dict(role='', reviewer='', device='', axis='', score=None, evidence='', observation='')],
                checks={k:dict(status='未验', evidence='', reason='') for k in checks})

def require(ok, key):
    if not ok:
        raise ValueError(key)

def present(value):
    return isinstance(value,str) and bool(value.strip())

def validate(doc,root):
    def evidence(name):
        require(present(name),'缺证据')
        path=(root/name).resolve()
        require(root in path.parents and path.is_file() and path.stat().st_size>0,name)
    require(present(doc['code']),'code')
    require(isinstance(doc['votes'],list),'votes')
    groups={}
    seen=set()
    for vote in doc['votes']:
        role,who,device,axis,score=[vote[k] for k in ('role','reviewer','device','axis','score')]
        require(role in roles and present(who) and device in ('桌面','手机') and axis in axes,'vote')
        require(type(score) is int and 1<=score<=5 and present(vote['observation']),'score/observation')
        evidence(vote['evidence'])
        key=(who,device,axis)
        require(key not in seen,'重复投票')
        seen.add(key)
        groups.setdefault(device+'/'+axis,[]).append(vote)
    require(set(doc['checks'])==set(checks),'工程项缺失或多余')
    fail,unknown=[],[]
    for key,row in doc['checks'].items():
        status=row['status']
        require(status in ('未验','通过','否决','不适用'),key)
        if status=='未验':
            unknown.append(key)
            continue
        require(present(row['reason']),key)
        if status!='不适用':
            evidence(row['evidence'])
        if status=='否决':
            fail.append(key)
    if all(r['status']=='不适用' for r in doc['checks'].values()):
        unknown.append('没有适用检查')
    return dict(code=doc['code'],votes=groups,missing=[d+'/'+a for d in ('桌面','手机') for a in axes if d+'/'+a not in groups],
                veto=fail,unknown=unknown,engineering='否决' if fail else '未验' if unknown else '记录通过')

if __name__=='__main__':
    try:
        if sys.argv[1:]==['--template']:
            result=template()
        else:
            require(len(sys.argv)==2,'panel.py --template | review.json')
            path=Path(sys.argv[1]).resolve()
            result=validate(json.loads(path.read_text(encoding='utf8')),path.parent)
        print(json.dumps(result,ensure_ascii=False,indent=2))
    except (OSError,ValueError,KeyError,TypeError,AttributeError) as exc:
        sys.exit('Invalid review: '+str(exc))
