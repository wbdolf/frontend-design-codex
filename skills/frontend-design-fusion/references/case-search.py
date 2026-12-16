"""Local lookup of authored case notes. Matches literal terms, never fetches pages."""
import argparse
from pathlib import Path
import re


def search(text, query, limit=2):
    terms = set(re.findall(r"[\w-]+", query.casefold()))
    if not terms:
        raise ValueError("请输入任务或问题关键词")
    results = []
    for section in re.split(r"(?m)^## ", text)[1:]:
        title, _, body = section.partition("\n")
        # Each case declares its own tags immediately below the heading.
        if not body.startswith("关键词 "):
            continue
        tags = body.splitlines()[0][4:].casefold().split()
        strong = sum(any(tag in term for term in terms) for tag in tags)
        matched = sum(term in section.casefold() for term in terms)
        if strong or matched:
            results.append((strong*3+matched, "## "+section.strip()))
    return [s for _, s in sorted(results, key=lambda row: -row[0])[:limit]]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("terms", nargs="+")
    parser.add_argument("--limit", type=int, choices=range(1, 5), default=2)
    args = parser.parse_args()
    text = (Path(__file__).resolve().parents[1]/"cases/index.md").read_text(encoding="utf-8")
    try:
        notes = search(text, " ".join(args.terms), args.limit)
    except ValueError as err:
        parser.error(str(err))
    print("\n\n".join(notes) or "无匹配案例。回到本题证据，勿套用无关案例。")
