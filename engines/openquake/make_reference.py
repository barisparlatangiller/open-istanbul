#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Reference values from OpenQuake for the browser's own BSSA14 implementation -> tests/reference/bssa14.json"""
import json, sys
from pathlib import Path
import numpy as np
from openquake.baselib import __version__ as OQ
from openquake.hazardlib.gsim.boore_2014 import BooreEtAl2014
from openquake.hazardlib.imt import from_string
IM = ["PGA", "PGV", "SA(0.3)", "SA(1.0)"]; rows = [(m, r, v) for m in (5.5, 6, 6.5, 7, 7.5) for r in (5, 20, 60, 150) for v in (200, 280, 360, 500, 760, 1200)]
c = np.zeros(len(rows), dtype=[(k, float) for k in ("mag", "rjb", "vs30", "rake", "z1pt0")]).view(np.recarray); c["mag"], c["rjb"], c["vs30"] = np.array(rows).T; c["rake"] = 180; c["z1pt0"] = -999
z = np.zeros((4, len(rows))); mu, sg = z.copy(), z.copy(); BooreEtAl2014().compute(c, [from_string(i) for i in IM], mu, sg, z.copy(), z.copy())
Path(__file__).parents[2].joinpath("tests/reference/bssa14.json").write_text(json.dumps(dict(source=f"openquake.hazardlib {OQ} BooreEtAl2014", columns=["mw", "rjb", "vs30"], measures=IM, rows=[[*r, *np.exp(mu[:, i]).round(7).tolist(), *sg[:, i].round(6).tolist()] for i, r in enumerate(rows)])))
