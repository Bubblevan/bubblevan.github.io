"""A tiny independent control, not the project's CAD kernel.
Run next to blind_check.py. Millimetres. Requires NumPy.
"""
from pathlib import Path
from math import pi
import itertools
import numpy as np
from blind_check import choose

def main():
    configs=list(itertools.product([-10,10],[3,5]))
    # -10 would introduce an extra minus token. Use a board spanning x=0..60.
    configs=[(x+30,r) for x,r in configs]
    codes=[f"through_hole(plate, center=({x}, 20), radius={r})" for x,r in configs]
    check=choose(codes)
    assert check==dict(sums=[4,4,4,4],pick="ABCD")
    # Millimetre grid of square cells, classify each cell by its centre.
    step=0.1
    xs=(np.arange(600)+0.5)*step
    ys=(np.arange(400)+0.5)*step
    masks=[]
    for (x,r),code in zip(configs,codes):
        assert r < min(x,60-x,20)
        hole=(xs[None,:]-x)**2+(ys[:,None]-20)**2 < r*r
        masks.append(hole)
        volume=(60*40-pi*r*r)*8
        approx=(hole.size-hole.sum())*step*step*8
        assert abs(approx-volume)/volume<0.001
        print(code,round(volume,3),round(approx,3))
    assert all(np.any(a!=b) for a,b in itertools.combinations(masks,2))
    # Invert a projection using centroids and missing area, not source constants.
    recovered=[]
    for hole in masks:
        y,x=np.where(hole)
        recovered.append((round(xs[x].mean()),round((len(x)*step*step/pi)**0.5)))
    assert recovered==configs
    print(check, "recovered",recovered)
    # A fixed option-only prediction can match exactly one of the four targets.
    assert all(sum(k==target for target in range(4))==1 for k in range(4))
    # Technical schematic: all centres use one scale and a shared origin.
    svg=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 566" width="760" height="566">',
         '<rect width="760" height="566" fill="#f7f8f9"/>',
         '<g font-family="system-ui,sans-serif" font-size="18" fill="#13344b">']
    for i,(x,r) in enumerate(configs):
        left=40+(i%2)*370
        top=25+(i//2)*275
        svg.extend([f'<rect x="{left}" y="{top}" width="300" height="200" rx="1" fill="#c6dce5" stroke="#22475d" stroke-width="2"/>',
                    f'<circle cx="{left+5*x}" cy="{top+100}" r="{5*r}" stroke="#136659" stroke-width="2" fill="white"/>',
                    f'<text x="{left}" y="{top+233}">{"ABCD"[i]}　 x = {x} mm　 r = {r} mm</text>'])
    svg.append('</g></svg>')
    Path(__file__).with_name("balanced.svg").write_text("".join(svg),encoding="utf8")

if __name__=="__main__":main()
