"""Select a blind candidate. Usage: python3 select.py candidates.json
Input: {"K":{"visual":[8,8,8,8,8,8,8],"test":30,"blocked":false}, ...}
"""
import json,sys
def choose(items):
    if len(items)<2: raise ValueError('need independent candidates')
    def rank(code):
        item=items[code]
        scores=item['visual']
        if len(scores)!=7 or any(type(x)!=int or not 0<=x<=10 for x in scores): raise ValueError(code)
        if type(item['blocked'])!=bool or not 0<=item['test']<=30: raise ValueError(code)
        return (item['blocked'],-sum(scores)-item['test'],-min(scores),code)
    order=sorted(items,key=rank)
    return {'winner':order[0],'repair_required':items[order[0]]['blocked'],'order':order}
if __name__=='__main__':
    with open(sys.argv[1],encoding='utf8') as f:print(json.dumps(choose(json.load(f)),ensure_ascii=False))
