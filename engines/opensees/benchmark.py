#!/usr/bin/env python3
"""Reference solutions from OpenSees for the browser's oscillator solver -> tests/reference/opensees.json
One mass on an elastic spring with 5% damping per storey count, shaken by a computed scenario motion.
OpenSeesPy has its own licence (free for research, education and internal use); it is not part of this repository."""
import base64, json
from pathlib import Path
import numpy as np, openseespy.opensees as ops
R = Path(__file__).parents[2]; s = json.loads((R / "public/data/galata/scenarios/marmara-70.json").read_text())["vs30"]["500"]["motion"]
a = np.frombuffer(base64.b64decode(s["x"]), "<i2") * s["scale"] * 9.81; dt = s["dt"]; out = []
for floors in range(1, 13):
    T = .1 * floors; w = 2 * np.pi / T; ops.wipe(); ops.model("basic", "-ndm", 1, "-ndf", 1); ops.node(1, 0.); ops.node(2, 0.); ops.fix(1, 1); ops.mass(2, 1.)
    ops.uniaxialMaterial("Elastic", 1, w * w); ops.element("zeroLength", 1, 1, 2, "-mat", 1, "-dir", 1); ops.rayleigh(2 * .05 * w, 0, 0, 0)
    ops.timeSeries("Path", 1, "-dt", dt, "-values", *a.tolist(), "-factor", 1.); ops.pattern("UniformExcitation", 1, 1, "-accel", 1)
    ops.system("BandGeneral"); ops.numberer("Plain"); ops.constraints("Plain"); ops.integrator("Newmark", .5, .25); ops.algorithm("Linear"); ops.analysis("Transient"); u = []
    for _ in range(len(a) - 1): assert ops.analyze(1, dt) == 0; u.append(ops.nodeDisp(2, 1))
    u = np.array(u); out.append(dict(floors=floors, period=T, peak=float(abs(u).max()), at=[float(u[i - 1]) for i in (300, 900, 1500)]))
(R / "tests/reference").mkdir(exist_ok=True); (R / "tests/reference/opensees.json").write_text(json.dumps(dict(source=f"OpenSees {ops.version()}, Newmark average acceleration", motion="marmara-70, Vs30 500, x", steps=[300, 900, 1500], results=out)))
print([round(o["peak"] * 100, 2) for o in out])
