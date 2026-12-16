"""Summarize human ratings. Never infer release approval from a weighted score."""
import argparse
import json
from pathlib import Path

KEYS = "概念 构图 排版 色彩 品牌 素材 层级 精修 原创 交互 动效 响应 无障碍 性能".split()
BASE = dict(zip(KEYS, [10,10,10,8,8,8,8,8,5,8,4,5,4,4]))
PROFILES = {"immersive": dict(zip(KEYS, [8,9,6,6,5,8,6,6,4,14,14,6,4,4])), "general": {}, "brand": {"品牌":12,"素材":12,"交互":5,"层级":6,"精修":5},
            "tool": {"交互":16,"层级":12,"品牌":4,"素材":4,"概念":6}}
COMMON = {"构图", "排版", "色彩", "层级", "精修", "响应", "无障碍", "性能"}
REQUIRED = {"interactive": COMMON | {"交互"}, "reading": COMMON, "partial": set()}
GATES = ("关键内容可见", "承诺与结果真实", "主任务完成", "关键操作可达")
KINDS = ("render", "script", "self", "human", "field")


def template(profile="general", scope="interactive"):
    return dict(profile=profile, scope=scope, reviewer="", blockers=None,
                checks={key: None for key in GATES}, check_evidence="",
                items={key: dict(score=None, evidence="", kind="", file="", na="")
                       for key in KEYS})


def clean(value):
    if not isinstance(value, str):
        raise ValueError("文字字段须为字符串")
    return value.strip()


def evaluate(data, root=None):
    profile = data["profile"]
    weights = {**BASE, **PROFILES[profile]}
    if sum(weights.values()) != 100:
        raise ValueError("权重合计错误")
    scope = data.get("scope", "interactive")
    if scope not in REQUIRED:
        raise ValueError("未知评审范围")
    required = set(REQUIRED[scope])
    if scope != "partial" and profile == "brand":
        required.add("品牌")
    if scope != "partial" and profile == "tool":
        required.add("交互")
    if scope != "partial" and profile == "immersive":
        required.update({"动效", "交互"})
    if set(data["items"]) != set(KEYS):
        raise ValueError("维度与模板不一致")
    pending, excluded, scores = [], {}, {}
    if not clean(data["reviewer"]):
        pending.append("评审人")
    blockers = data["blockers"]
    if blockers is None:
        pending.append("阻塞检查")
    elif not isinstance(blockers, list) or any(not clean(b) for b in blockers):
        raise ValueError("阻塞项须为非空文字列表，确认无阻塞用 []")
    failed = list(blockers or [])
    checks = data.get("checks", {})
    if not isinstance(checks, dict) or set(checks) - set(GATES):
        raise ValueError("验收项与模板不一致")
    for key in GATES:
        value = checks.get(key)
        if value is False:
            failed.append(key)
        elif value is None:
            if scope != "partial":
                pending.append(key)
        elif value is not True:
            raise ValueError(key + " 须为布尔值或 null")
    if scope != "partial" and not clean(data.get("check_evidence", "")):
        pending.append("验收依据")
    for key in KEYS:
        item = data["items"][key]
        value, reason = item["score"], clean(item["na"])
        if reason:
            if value is not None:
                raise ValueError(key + " 不能同时评分和排除")
            excluded[key] = reason
            if key in required:
                pending.append(key + " 是必评项")
            continue
        if value is not None and (type(value) is not int or not 0 <= value <= 5):
            raise ValueError(key + " 须为 0–5 整数")
        if value == 0 and not failed:
            pending.append(key + " 为零分，请复核缺失或阻塞")
        if value is None or not clean(item["evidence"]) or item.get("kind") not in KINDS:
            pending.append(key)
            continue
        filename = clean(item.get("file", ""))
        if filename:
            base = Path(root or ".").resolve()
            path = (base / filename).resolve()
            if base not in path.parents or not path.is_file() or not path.stat().st_size:
                pending.append(key + " 的本地证据缺失、为空或超出评审目录")
                continue
        scores[key] = value
    applicable = [k for k in KEYS if k not in excluded]
    total = sum(weights[k] for k in applicable)
    covered = sum(weights[k] for k in scores)
    if not total:
        pending.append("无评审项目")
    status = ("blocked" if failed else "incomplete" if pending else
              "partial" if scope == "partial" else "diagnostic")
    points = sum(weights[k]*v for k, v in scores.items())
    return dict(profile=profile, scope=scope, status=status, pending=pending,
                blockers=failed if blockers is not None or failed else None,
                applicable_weight=total, evidenced_weight=covered,
                applicable=applicable, excluded=excluded, ratings=scores,
                score=round(points*20/total, 1) if status == "diagnostic" else None)


def compare(a, b):
    if any(x["status"] != "diagnostic" for x in (a, b)):
        raise ValueError("存在未评、阻塞或局部评审，不能比较总分")
    if any(a[k] != b[k] for k in ("scope", "profile", "applicable")):
        raise ValueError("范围、权重或适用项不一致，不能比较总分")
    return dict(first=a, second=b, delta=round(b["score"]-a["score"], 1))


def read(path):
    return evaluate(json.loads(path.read_text(encoding="utf-8")), path.parent)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--template", action="store_true")
    parser.add_argument("--scope", choices=REQUIRED, default="interactive")
    parser.add_argument("--profile", choices=PROFILES, default="general")
    parser.add_argument("files", type=Path, nargs="*")
    args = parser.parse_args()
    try:
        if args.template and not args.files:
            result = template(args.profile, args.scope)
        elif not args.template and len(args.files) in (1, 2):
            results = [read(p) for p in args.files]
            result = results[0] if len(results) == 1 else compare(*results)
        else:
            parser.error("用 --template 生成表，或提供一份或两份 JSON")
    except (KeyError, ValueError, TypeError, AttributeError, OSError) as error:
        parser.error(str(error))
    print(json.dumps(result, ensure_ascii=False, indent=2))
