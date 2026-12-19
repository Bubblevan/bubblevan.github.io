"""Two separate commands, standard library only (Python 3.10+).
python blind_check.py predict REPO picks.json
python blind_check.py grade REPO picks.json
The predictor only opens inverse instruction.md files. Never execute the choices.
"""
import argparse
from functools import lru_cache
import hashlib
import io
import itertools
import json
from pathlib import Path
import re
import tokenize

LETTERS="ABCD"


def read_choices(prompt):
    fence=chr(96)*3
    pairs=re.findall(r"Option ([ABCD]):\s*"+fence+r"python\s*(.*?)"+fence,prompt,re.S)
    assert len(pairs)==4 and set(dict(pairs))==set(LETTERS)
    return [dict(pairs)[k] for k in LETTERS]


def words(code):
    # Use raw source, not ast.unparse. No knowledge of CAD or the answer key.
    return tuple(t.string for t in tokenize.generate_tokens(io.StringIO(code).readline)
                 if t.type in {tokenize.NAME,tokenize.NUMBER,tokenize.STRING,tokenize.OP})


@lru_cache(maxsize=64)
def edit(x,y):
    # Full dynamic programming matrix by rows; no prefix or suffix trimming.
    prev=list(range(len(y)+1))
    for i,a in enumerate(x):
        row=[i+1]
        for j,b in enumerate(y):
            row.append(min(row[j]+1,prev[j+1]+1,prev[j]+(a!=b)))
        prev=row
    return prev[-1]


def choose(codes):
    parts=[words(c) for c in codes]
    matrix=[[0]*4 for _ in range(4)]
    for i,j in itertools.combinations(range(4),2):
        matrix[i][j]=matrix[j][i]=edit(parts[i],parts[j])
    sums=list(map(sum,matrix))
    winners=[i for i,s in enumerate(sums) if s==min(sums)]
    # Order check permutes the distance matrix, tracking the choice identity.
    for p in itertools.permutations(range(4)):
        values=[sum(matrix[i][j] for j in p) for i in p]
        assert sorted(p[i] for i,v in enumerate(values) if v==min(values))==winners
    return dict(sums=sums,pick="".join(LETTERS[i] for i in winners))


def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("phase",choices=["predict","grade"])
    ap.add_argument("repo",type=Path)
    ap.add_argument("file",type=Path)
    a=ap.parse_args()
    if a.phase=="predict":
        results={}
        for f in sorted((a.repo/"tasks").glob("t3-inv-*/instruction.md")):
            results[f.parent.name]=choose(read_choices(f.read_text(encoding="utf8")))
        assert results
        a.file.write_text(json.dumps(results,indent=2),encoding="utf8")
        print("predictions",len(results),"ties",sum(len(r["pick"])>1 for r in results.values()))
    else:
        results=json.loads(a.file.read_text(encoding="utf8"))
        files=sorted((a.repo/"tasks").glob("t3-inv-*/tests/expected.txt"))
        assert files and {f.parents[1].name for f in files}==set(results)
        print("unique correct",sum(results[f.parents[1].name]["pick"]==f.read_text().strip() for f in files),"/",len(files))
    print("sha256",hashlib.sha256(a.file.read_bytes()).hexdigest())


if __name__=="__main__":main()
