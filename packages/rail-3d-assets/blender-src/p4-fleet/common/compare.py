"""Compare two exported GLBs: python compare.py <reference.glb> <candidate.glb>

Reads the glTF header only (stdlib). Reports bounds, triangles, materials and node
names; exits 1 when --strict is given and anything other than names listed with
--allow differs.
"""
import argparse
import json
import struct


def read(path):
    raw = open(path, "rb").read()
    doc = json.loads(raw[20:20 + struct.unpack_from("<I", raw, 12)[0]])
    parents = {c: i for i, n in enumerate(doc["nodes"]) for c in n.get("children", [])}
    nodes, lo, hi, total = {}, [1e9] * 3, [-1e9] * 3, 0
    for i, n in enumerate(doc["nodes"]):
        at, j = [0, 0, 0], i
        while j is not None:
            at = [a + b for a, b in zip(at, doc["nodes"][j].get("translation", (0, 0, 0)))]
            j = parents.get(j)
        info = {"tris": 0, "at": at, "extras": n.get("extras", {})}
        if "mesh" in n:
            for p in doc["meshes"][n["mesh"]]["primitives"]:
                info["tris"] += doc["accessors"][p["indices"]]["count"] // 3
                box = doc["accessors"][p["attributes"]["POSITION"]]
                for k in range(3):
                    lo[k], hi[k] = min(lo[k], box["min"][k] + at[k]), max(hi[k], box["max"][k] + at[k])
                    info.setdefault("lo", [1e9] * 3)[k] = min(info.get("lo", [1e9] * 3)[k], box["min"][k] + at[k])
                    info.setdefault("hi", [-1e9] * 3)[k] = max(info.get("hi", [-1e9] * 3)[k], box["max"][k] + at[k])
        total += info["tris"]
        nodes[n["name"]] = info
    mats = {m["name"]: json.dumps({k: v for k, v in m.items() if k != "name"}, sort_keys=True) for m in doc["materials"]}
    return {"bytes": len(raw), "tris": total, "lo": lo, "hi": hi, "nodes": nodes, "mats": mats}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("reference")
    ap.add_argument("candidate")
    ap.add_argument("--strict", action="store_true")
    ap.add_argument("--tolerance", type=float, default=.0005)
    args = ap.parse_args()
    a, b = read(args.reference), read(args.candidate)
    bad = []
    for key in ("bytes", "tris"):
        print(f"{key:10} {a[key]:>12,} {b[key]:>12,}  {b[key] - a[key]:+,}")
    if a["tris"] != b["tris"]:
        bad.append("tris")
    for key in ("lo", "hi"):
        d = [q - p for p, q in zip(a[key], b[key])]
        print(f"bbox {key}    {[round(v, 4) for v in a[key]]} {[round(v, 4) for v in b[key]]}  max diff {max(map(abs, d)) * 1000:.3f} mm")
        if max(map(abs, d)) > args.tolerance:
            bad.append("bbox")
    for key in ("mats", "nodes"):
        gone, new = sorted(a[key].keys() - b[key].keys()), sorted(b[key].keys() - a[key].keys())
        print(f"{key:10} {len(a[key]):>12} {len(b[key]):>12}  missing {gone} added {new}")
        if gone or new:
            bad.append(key)
    for name in sorted(a["nodes"].keys() & b["nodes"].keys()):
        p, q = a["nodes"][name], b["nodes"][name]
        move = max(abs(u - v) for u, v in zip(p["at"], q["at"]))
        size = max([abs(u - v) for k in ("lo", "hi") for u, v in zip(p.get(k, ()), q.get(k, ()))] or [0])
        if p["tris"] != q["tris"] or move > args.tolerance or size > args.tolerance or p["extras"] != q["extras"]:
            bad.append(name)
            print(f"  node {name}: tris {p['tris']} -> {q['tris']}, moved {move * 1000:.2f} mm, bounds {size * 1000:.2f} mm")
    print("DIFFERENT " + ", ".join(bad) if bad else "IDENTICAL layout", flush=True)
    raise SystemExit(1 if bad and args.strict else 0)


if __name__ == "__main__":
    main()
