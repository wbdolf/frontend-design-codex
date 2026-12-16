"""Flag repeated coaching across browser snapshots. No automatic quality scores."""
import json,re,sys
from pathlib import Path
def normalize(x):
 return re.sub(r'\s+','',x).strip('。，、！!：:')
def audit(events,before,after,again):
 if not isinstance(events,list) or len({before,after,again})<3:raise ValueError('需要三个不同状态')
 states={}
 for e in events:
  if not isinstance(e,dict):raise ValueError('状态必须为对象')
  if 'label' not in e:continue
  if not isinstance(e['label'],str) or e['label'] in states:raise ValueError('状态名应唯一')
  states[e['label']]=e
 for k in (before,after,again):
  if k not in states:return {'status':'未测','missing':k}
  a=states[k].get('visible')
  if not isinstance(a,list) or not all(isinstance(t,str) for t in a):raise ValueError('visible 应为字符串列表')
 def lines(k):
  return {normalize(t) for t in states[k]['visible'] if normalize(t)}

 cue=re.compile(r'拖[动拽]|长按|单击|点击|点按|双击|轻触|横滑|轻扫|方向键|按住|滑动|下方|在此|您可以|你可以|滑鼠|滚动')
 snapshot=[lines(k) for k in (before,after,again)]
 hints=[{x for x in s if cue.search(x)} for s in snapshot]
 return dict(status='待人工核对',before=sorted(hints[0]),after=sorted(hints[1]),again=sorted(hints[2]),
              persistent=sorted(hints[0]&hints[1]),reappeared=sorted((hints[0]-hints[1])&hints[2]),
              new=sorted(hints[1]-hints[0]),removed=sorted(snapshot[0]-snapshot[1]))

if __name__=='__main__':
 import argparse
 parser=argparse.ArgumentParser(description='列出可见教学文字的人工复核线索')
 parser.add_argument('log',type=Path)
 parser.add_argument('before')
 parser.add_argument('after')
 parser.add_argument('again')
 args=parser.parse_args()
 try:
  obj=json.loads(args.log.read_text(encoding='utf8'))
  result=audit(obj.get('events') if isinstance(obj,dict) else obj,args.before,args.after,args.again)
 except (ValueError,OSError) as err:parser.error(str(err))
 print(json.dumps(result,ensure_ascii=False,indent=2))
