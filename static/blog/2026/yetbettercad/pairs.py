from pathlib import Path
import numpy as np, csv, re, json, sys
from PIL import Image

repo = Path(sys.argv[1] if len(sys.argv) > 1 else ".")
if not (repo / "tasks").is_dir():
    repo = repo / "YetBetterCAD-Bench"
out = Path(__file__).resolve().parent
if not (repo / "tasks").is_dir():
    raise SystemExit("请将仓库根目录作为参数传入")
# 这是离线数据审计，单题评测的 Agent 不应该能读取配对题。
rows = []
for task in sorted((repo / "tasks").glob("t3-fwd-*")):
    inv = task.with_name(task.name.replace("fwd", "inv"))

    def read(path, n):
        return (path / f"environment/inputs/image{n}.png").read_bytes()

    def img(path):
        return np.array(
            Image.open(path / "environment/inputs/image2.png").convert("RGB")
        )

    x = img(task)
    ref = img(inv)
    h, w, _ = ref.shape
    assert x.shape == (2 * h, 2 * w, 3)
    opts = x.reshape(2, h, 2, w, 3).transpose(0, 2, 1, 3, 4).reshape(4, h, w, 3)
    # 避开字母与分隔线。只要任一像素的任一通道不同，就判为不匹配。
    same = np.all(opts[:, 50:-5, 5:-5] == ref[50:-5, 5:-5], axis=(1, 2, 3))
    found = "".join(k for k, s in zip("ABCD", same) if s)
    key = (task / "tests/expected.txt").read_text().strip()
    rows.append(
        dict(
            task=task.name,
            identical_before=int(read(task, 1) == read(inv, 1)),
            matched=found,
            unique_correct=int(found == key),
        )
    )
assert rows, "找不到正向题"
print(
    "pairs",
    len(rows),
    "same before",
    sum(r["identical_before"] for r in rows),
    "unique match",
    sum(r["unique_correct"] for r in rows),
)
with (out / "pairs.csv").open("w", newline="") as f:
    w = csv.DictWriter(f, fieldnames=list(rows[0]))
    w.writeheader()
    w.writerows(rows)
# 用 Python 模拟当前 shell 取首字母的逻辑，对照更严格的单字母协议。
for s in ["D", "Answer: D", "CAD", "A or D", "d", ""]:
    m = re.search("[ABCD]", s)
    print(
        repr(s),
        m[0] if m else None,
        s.strip() if re.fullmatch("[ABCD]", s.strip()) else None,
    )
# 若有历史轨迹，验算连续奖励。没有 jobs 目录则跳过。
for f in sorted((repo / "jobs").glob("*/*/verifier/metrics.json")):
    m = json.loads(f.read_text())
    r = f.parents[1] / "agent/trajectory.json"
    if not r.exists():
        continue
    t = json.loads(r.read_text())
    if "topo" in m:
        assert abs(m["reward"] - m["iou"] ** 4 * (0.5 + 0.5 * m["topo"])) < 1e-10
    print(
        f.parents[1].name,
        t["agent"]["model_name"],
        len(t["steps"]),
        m.get("reward", m.get("given")),
        m.get("expected", ""),
    )
