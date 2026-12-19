"""Run from the repo or its parent: python audit.py [path-to-repo]. Needs numpy and Pillow."""

from pathlib import Path
import sys, csv, collections, gzip, hashlib, statistics
import numpy as np
from PIL import Image

root = Path(sys.argv[1] if len(sys.argv) > 1 else ".")
if not (root / "tasks").is_dir():
    root = root / "YetBetterCAD-Bench"
out = Path(__file__).resolve().parent


def digest(b):
    return hashlib.sha256(b).hexdigest()


def save(name, rows):
    with (out / name).open("w", newline="", encoding="utf8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)


if not (root / "tasks").is_dir():
    raise SystemExit("请将仓库根目录作为参数传入")
# 先只看图做预测，再读取标签打分。
rows = []
for task in sorted((root / "tasks").glob("t3-fwd-*")):
    inv = task.with_name(task.name.replace("fwd", "inv"))
    file = task / "environment/inputs/image2.png"
    x = np.asarray(Image.open(file).convert("RGB"), dtype=np.int16)
    h, w, c = x.shape
    # 原图是 2×2 排列，把两个区域索引放在最前面，然后展平为 A、B、C、D。
    tiles = (
        x.reshape(2, h // 2, 2, w // 2, c)
        .transpose(0, 2, 1, 3, 4)
        .reshape(4, h // 2, w // 2, c)
    )
    # 去掉拼图分隔线和选项字母，减少排版带来的差异。
    tiles = tiles[:, 4:-4, 4:-4].copy()
    tiles[:, :46, :46] = 255
    # 归一化 RGB 绝对差，包含一个与自身比较的零项。
    score = np.array([sum(np.abs(t - u).mean() / 255 for u in tiles) for t in tiles])
    pred = "ABCD"[score.argmin()]
    key = (task / "tests/expected.txt").read_text().strip()
    ikey = (inv / "tests/expected.txt").read_text().strip()
    assert key in list("ABCD") and ikey in list("ABCD")
    rows.append(
        dict(
            task=task.name,
            case=task.name.split("-")[2],
            sha256=digest(file.read_bytes()),
            **dict(zip("ABCD", score)),
            pred=pred,
            key=key,
            inverse_key=ikey,
            hit=int(pred == key),
            tie=int(sum(score == score.min()) > 1)
        )
    )
assert rows
save("medoid.csv", rows)
print("题数、源程序数、命中、并列、正逆答案相同、实际分布、预测分布")
print(
    len(rows),
    len(set(r["case"] for r in rows)),
    sum(r["hit"] for r in rows),
    sum(r["tie"] for r in rows),
    sum(r["key"] == r["inverse_key"] for r in rows),
    collections.Counter(r["key"] for r in rows),
    collections.Counter(r["pred"] for r in rows),
)
print(next((r for r in rows if "0008-k02" in r["task"]), "本数据集未包含示例题"))
# 可选检查。对解压后的 STEP 文件比摘要，不比较 gzip 头。
cat = root.parent / "bench_400_models/catalog.csv"
if cat.exists():
    raw = list(csv.DictReader(cat.open(encoding="utf-8-sig")))
    index = {r["sha256"]: r for r in raw}
    refs = []
    for f in sorted((root / "tasks").glob("t[12]-*/tests/reference.step.gz")):
        sha = digest(gzip.decompress(f.read_bytes()))
        r = index[sha]
        refs.append(
            dict(
                task=f.parents[1].name,
                sha256=sha,
                source=r["dataset"],
                faces=int(r["faces"]),
                solids=int(r["solids"]),
            )
        )
    save("parts.csv", refs)
    print(
        "原始行数、原始唯一文件数、参考件数、参考唯一文件数、面数中位数、多实体数、来源"
    )
    print(
        len(raw),
        len(index),
        len(refs),
        len(set(r["sha256"] for r in refs)),
        statistics.median(r["faces"] for r in refs),
        sum(r["solids"] > 1 for r in refs),
        collections.Counter(r["source"] for r in refs),
    )
