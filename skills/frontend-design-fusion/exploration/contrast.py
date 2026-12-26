"""Plan complementary directions, then review authors' actual choices. No network or state."""
import argparse,random,json,pathlib
def plan(count,variant,seed):
    axes=[['从改变的对象进入','先选所需结果','从两种后果的差异进入','从中断后最想找回的信息进入'],
          ['让对象占据工作面','以连续的阅读次序推进','把可选择的结果放在同一坐标中','围绕一个局部细节展开全局关系'],
          ['抓取并试探边界','选择后预演下一步','在同一位置前后比较','输入精确结果反推必要条件']]
    rng=random.Random(seed)
    for a in axes:rng.shuffle(a)
    order=list(range(1,count+1));rng.shuffle(order)
    for j in range(count):
        k=(variant-1)%4
        yield {'topic':j+1,'trial':order[(variant-1)%count]==j+1,'challenge':[a[(j*(1 if t!=1 else 3)+k+t)%4] for t,a in enumerate(axes)]}
def review(rows):
    for j,a in enumerate(rows):
        if not isinstance(a,list) or len(a)!=4 or not all(isinstance(z,str) and z.strip() for z in a):raise ValueError('每行四项：第一判断、主角机位、信息骨架、反馈位置')
        for i,b in enumerate(rows[:j]):
            if sum(x==y for x,y in zip(a,b))>=3:yield [i+1,j+1]
if __name__=='__main__':
    cli=argparse.ArgumentParser();cli.add_argument('--count',type=int,default=1);cli.add_argument('--variant',type=int,default=1);cli.add_argument('--seed',type=int,default=84);cli.add_argument('--review',type=pathlib.Path)
    args=cli.parse_args()
    if args.count<1 or args.variant<1:cli.error('count / variant must be positive')
    if args.review:
        print('需再看实物的相似配对',list(review(json.loads(args.review.read_text(encoding='utf-8')))))
    else:
        for item in plan(args.count,args.variant,args.seed):print(json.dumps(item,ensure_ascii=False))
