"""Evidence-aware review of human-supplied ratings."""
import json
import sys

KEYS = "概念 构图 排版 色彩 品牌 素材 层级 精修 原创 交互 动效 响应 无障碍 性能".split()
BASE = dict(zip(KEYS, [10,10,10,8,8,8,8,8,5,8,4,5,4,4]))
PROFILES = {"general": {}, "brand": {"品牌":12,"素材":12,"交互":5,"层级":6,"精修":5},
            "tool": {"交互":16,"层级":12,"品牌":4,"素材":4,"概念":6}}

def template():
    return dict(profile="general", reviewer="", blockers=None,
                items={key: dict(score=None, evidence="", na="") for key in KEYS})

def evaluate(data):
    weights = {**BASE, **PROFILES[data["profile"]]}
    assert sum(weights.values()) == 100
    pending, points, total = [], 0, 0
    if not data["reviewer"].strip():
        pending.append("评审人")
    blockers = data["blockers"]
    if not isinstance(blockers, list):
        pending.append("阻塞检查，确认无阻塞后填 []")
    if set(data["items"]) != set(KEYS):
        raise ValueError("维度与模板不一致")
    for key, weight in weights.items():
        item = data["items"][key]
        value = item["score"]
        if item["na"].strip():
            if value is not None:
                raise ValueError(key)
            continue
        total += weight
        if value is None or not item["evidence"].strip():
            pending.append(key)
        elif type(value) != int or not 0 <= value <= 5:
            raise ValueError(key)
        else:
            points += value * weight
    ready = total and not pending and blockers == []
    return dict(pending=pending, blockers=blockers, applicable_weight=total,
                score=round(points * 20 / total, 1) if ready else None)

if __name__ == "__main__":
    arg = sys.argv[1]
    if arg == "--template":
        result = template()
    else:
        with open(arg, encoding="utf8") as stream:
            result = evaluate(json.load(stream))
    print(json.dumps(result, ensure_ascii=False, indent=2))
