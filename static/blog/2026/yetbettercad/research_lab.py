"""Read exported Harbor tasks, never execute generated CAD code.
Usage: python research_lab.py path/to/YetBetterCAD-Bench --out lab
Requires Python 3.11+, numpy and Pillow. All generated manifests are for offline
audit. Never place them, solution files or tests inside an agent's workspace.
"""

import argparse
import ast
import csv
import hashlib
import json
from pathlib import Path
import random
import re
import io
import tokenize
import tomllib
from collections import Counter, defaultdict
from statistics import mean

import numpy as np
from PIL import Image


def tokens(src):
    # No image, starting part, prompt or reference. Keep names, literals and operators.
    src = ast.unparse(ast.parse(src))
    return [
        t.string
        for t in tokenize.generate_tokens(io.StringIO(src).readline)
        if t.type in (tokenize.NAME, tokenize.NUMBER, tokenize.OP, tokenize.STRING)
    ]


def distance(a, b):
    # Remove shared prefix/suffix before ordinary unit-cost Levenshtein DP.
    start = 0
    while start < min(len(a), len(b)) and a[start] == b[start]:
        start += 1
    a, b = a[start:], b[start:]
    while a and b and a[-1] == b[-1]:
        a, b = a[:-1], b[:-1]
    prev = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        curr = [i]
        for j, y in enumerate(b, 1):
            curr.append(min(curr[-1] + 1, prev[j] + 1, prev[j - 1] + int(x != y)))
        prev = curr
    return prev[-1]


def inverse_pick(options):
    seq = [tokens(options[k]) for k in "ABCD"]
    scores = [sum(distance(a, b) for b in seq) for a in seq]
    return "".join(k for k, s in zip("ABCD", scores) if s == min(scores)), scores


def audit(task):
    inv = task.with_name(task.name.replace("fwd", "inv"))
    prompt = (task / "instruction.md").read_text(encoding="utf8")
    reverse = (inv / "instruction.md").read_text(encoding="utf8")
    fence = chr(96) * 3
    options = dict(
        re.findall(
            r"Option ([ABCD]):\s*" + fence + r"python\s*(.*?)" + fence, reverse, re.S
        )
    )
    assert set(options) == set("ABCD"), task
    winners, edits = inverse_pick(options)
    inv_key = (inv / "tests/expected.txt").read_text().strip()
    op = (
        prompt.split("Operation:", 1)[1]
        .split(fence + "python", 1)[1]
        .split(fence, 1)[0]
        .strip()
    )
    trees = {k: ast.dump(ast.parse(v)) for k, v in options.items()}
    # A syntax match is necessary but does not prove physical or visual correctness.
    key = (task / "tests/expected.txt").read_text().strip()
    assert trees[key] == ast.dump(ast.parse(op)) and len(set(trees.values())) == 4, task
    images = task / "environment/inputs"
    with Image.open(images / "image1.png") as im:
        before = np.array(im.convert("RGB"), dtype=np.int16)
    with Image.open(images / "image2.png") as im:
        x = np.array(im.convert("RGB"), dtype=np.int16)
    h, w, _ = before.shape
    tiles = x.reshape(2, h, 2, w, 3).transpose(0, 2, 1, 3, 4).reshape(4, h, w, 3)
    # Same crop and mask as audit.py. Apply exactly the same mask to before.
    stack = np.concatenate([tiles, before[None]])[:, 4:-4, 4:-4].copy()
    stack[:, :46, :46] = 255
    distances = np.zeros((5, 5))
    for i in range(5):
        for j in range(i):
            distances[i, j] = distances[j, i] = np.abs(stack[i] - stack[j]).mean() / 255
    sums = distances[:4, :4].sum(1)
    order = np.argsort(sums, kind="stable")
    diff = distances[4, :4]
    letter = "ABCD"
    tag = tomllib.loads((task / "task.toml").read_text())["metadata"]["tags"][2]
    row = dict(
        task=task.name,
        program=task.name.split("-")[2],
        role=tag,
        key=key,
        medoid=letter[order[0]],
        rank=list(order).index(letter.index(key)) + 1,
        nearest_before=letter[diff.argmin()],
        farthest_before=letter[diff.argmax()],
        medoid_tie=int(sum(sums == min(sums)) > 1),
        before_tie=int(len(set(diff)) < 4),
        gap=float(sums[order[1]] - sums[order[0]]),
        inv_key=inv_key,
        winners=winners,
        edit_sums=" ".join(map(str, edits)),
        tie_credit=int(inv_key in winners) / len(winners),
    )
    # Reuse the four reverse options as candidate targets. This is a diagnostic
    # manifest, not a certified dataset. No solver has re-executed the variants.
    records = []
    for k in letter:
        assert prompt.count(op) == 1
        changed = prompt.replace(op, options[k].strip())
        records.append(
            dict(
                group=task.name,
                target=k,
                original=k == key,
                prompt_sha256=hashlib.sha256(changed.encode()).hexdigest(),
                operation=options[k].strip(),
                image_only_pick=row["medoid"],
                status="pending_geometry_and_human_review",
            )
        )
    return row, records


def main():
    p = argparse.ArgumentParser()
    p.add_argument("repo", type=Path)
    p.add_argument("--out", type=Path, default=Path("lab"))
    args = p.parse_args()
    rows = []
    records = []
    for t in sorted((args.repo / "tasks").glob("t3-fwd-*")):
        row, batch = audit(t)
        rows.append(row)
        records.extend(batch)
    assert rows
    args.out.mkdir(parents=True, exist_ok=True)
    with (args.out / "diagnostics.csv").open("w", encoding="utf8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=rows[0])
        writer.writeheader()
        writer.writerows(rows)
    with (args.out / "controls.jsonl").open("w", encoding="utf8") as f:
        for r in records:
            print(json.dumps(r, ensure_ascii=False), file=f)
    print(
        "ties", sum(r["medoid_tie"] for r in rows), sum(r["before_tie"] for r in rows)
    )
    grouped = defaultdict(list)
    for r in rows:
        grouped[r["program"]].append(int(r["medoid"] == r["key"]))
    print("programs", len(grouped), "macro", mean(map(mean, grouped.values())))
    for role in ["all"] + sorted(set(r["role"] for r in rows)):
        sub = [r for r in rows if role == "all" or r["role"] == role]
        print(
            role,
            len(sub),
            [
                sum(r[m] == r["key"] for r in sub)
                for m in ["medoid", "nearest_before", "farthest_before"]
            ],
        )
    print("rank", Counter(r["rank"] for r in rows))
    print("inverse: tie size -> (key among winners, count)")
    for k in (1, 2, 3, 4):
        sub = [r for r in rows if len(r["winners"]) == k]
        print(k, sum(r["inv_key"] in r["winners"] for r in sub), len(sub))
    print("uniform tie break expectation", mean(r["tie_credit"] for r in rows))
    print(
        "control hits",
        sum(r["target"] == r["image_only_pick"] for r in records),
        len(records),
    )
    # Compare two approximately 20% splits. Unit of splitting matters more than seed.
    tasks = [(r["task"], d) for r in rows for d in ("fwd", "inv")]
    rng = random.Random(42)
    test = rng.sample(tasks, round(len(tasks) * 0.2))
    train = set(tasks) - set(test)
    print(
        "row split",
        len(test),
        "opposite in train",
        sum((t, "inv" if d == "fwd" else "fwd") in train for t, d in test),
    )
    print(
        "same program in train",
        sum(t.split("-")[2] in {u.split("-")[2] for u, _ in train} for t, _ in test),
    )
    held = set(random.Random(42).sample(sorted(grouped), round(len(grouped) * 0.2)))
    test = [r for r in tasks if r[0].split("-")[2] in held]
    train = set(tasks) - set(test)
    assert not ({t.split("-")[2] for t, _ in train} & held)
    print("program split", len(test), "programs", len(held), "same program in train 0")
    # Resample whole programs with replacement; preserve all rows of each draw.
    rng = random.Random(42)
    vals = list(grouped.values())
    samples = []
    for _ in range(10000):
        draw = rng.choices(vals, k=len(vals))
        samples.append(sum(map(sum, draw)) / sum(map(len, draw)))
    print("cluster bootstrap percentiles", np.quantile(samples, [0.025, 0.975]))


if __name__ == "__main__":
    main()
