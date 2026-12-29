"""Parametric CAD for the site models, built with CadQuery 2.8 (OCP/OpenCASCADE).

Run with CadQuery installed and libGL available:

    python build_models.py [arm|haptic|board|rig]

Outputs GLB (metres, +Y up via CadQuery glTF export) into models/ and STEP
(millimetres) into models/step/. Vendored from portfolio-v2 site assets
models cad/build_models.py with only the output path adjusted for v3. Every part is a real solid built from the
interface dimensions used on the page. GLB nodes keep part names so the
browser can articulate joints; fasteners are merged compounds.
"""
import math
import os
import sys
import json
import struct
import cadquery as cq
import numpy as np
from cadquery import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, "models"))  # v3 layout: cad/models/
STEP_DIR = os.path.join(OUT, "step")
os.makedirs(STEP_DIR, exist_ok=True)

C = {
    "orange": "#e95d12",
    "orange_dk": "#b8460c",
    "graphite": "#343941",
    "dark": "#1b1e23",
    "rubber": "#101216",
    "steel": "#b9c0ca",
    "steel_dk": "#737b86",
    "blue": "#2453c4",
    "blue_dk": "#173c95",
    "pcb": "#1f5b3d",
    "pcb_blue": "#1c3a78",
    "label": "#ece7da",
    "gold": "#d9a520",
    "purple": "#6d3fc4",
    "green_pc": "#2f7a45",
    "red": "#c9162d",
    "red_dk": "#9f1023",
    "spring": "#d7dde7",
    "fr4": "#274d35",
    "copper": "#b86b2e",
    "brass": "#c9a13b",
    "black": "#0c0d10",
    "white": "#e8e6df",
}


def color(h):
    h = C.get(h, h).lstrip("#")
    return cq.Color(int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0)


def shape_of(s):
    return s.val() if isinstance(s, cq.Workplane) else s


def mkcompound(items):
    return cq.Compound.makeCompound(tuple(shape_of(s) for s in items))


def rbox(w, d, h, cx=0, cy=0, cz=0, fillet=0, axes="|Z"):
    s = cq.Workplane("XY").box(w, d, h)
    if fillet:
        rr = min(fillet, 0.45 * min(w, d))
        try:
            s = s.edges(axes).fillet(rr)
        except Exception:
            pass
    return s.translate((cx, cy, cz))


def box(w, d, h, cx=0, cy=0, cz=0):
    return cq.Workplane("XY").box(w, d, h).translate((cx, cy, cz))


def cyl(r, h, cx=0, cy=0, cz=0, axis="Z"):
    """Cylinder centred on (cx, cy, cz), length h along axis."""
    s = cq.Workplane("XY").circle(r).extrude(h).translate((0, 0, -h / 2))
    if axis == "Y":
        s = s.rotate((0, 0, 0), (1, 0, 0), -90)
    elif axis == "X":
        s = s.rotate((0, 0, 0), (0, 1, 0), 90)
    return s.translate((cx, cy, cz))


def pcyl(r, h, cx=0, cy=0, cz=0, axis="Z", sides=8):
    """Low-poly prism for fasteners (hex/oct heads, washers)."""
    s = cq.Workplane("XY").polygon(sides, 2 * r).extrude(h).translate((0, 0, -h / 2))
    if axis == "Y":
        s = s.rotate((0, 0, 0), (1, 0, 0), -90)
    elif axis == "X":
        s = s.rotate((0, 0, 0), (0, 1, 0), 90)
    return s.translate((cx, cy, cz))


def rcyl(r, h, cx=0, cy=0, cz=0, axis="Z", fillet=2):
    s = cq.Workplane("XY").circle(r).extrude(h).translate((0, 0, -h / 2))
    if axis == "Y":
        s = s.rotate((0, 0, 0), (1, 0, 0), -90)
    elif axis == "X":
        s = s.rotate((0, 0, 0), (0, 1, 0), 90)
    return s.translate((cx, cy, cz))


def rod(p1, p2, r):
    v = Vector(p2[0] - p1[0], p2[1] - p1[1], p2[2] - p1[2])
    return cq.Solid.makeCylinder(r, v.Length, Vector(*p1), v.normalized())


def pipe(points, r, segs=None):
    """Polyline cable made of overlapping cylinders (cheap, smooth enough)."""
    ss = []
    for a, b in zip(points[:-1], points[1:]):
        # overlap each leg slightly so bends read as a continuous loom
        va = Vector(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalized()
        p1 = (a[0] - va.x * r * 0.6, a[1] - va.y * r * 0.6, a[2] - va.z * r * 0.6)
        p2 = (b[0] + va.x * r * 0.6, b[1] + va.y * r * 0.6, b[2] + va.z * r * 0.6)
        ss.append(rod(p1, p2, r))
    return cq.Compound.makeCompound(ss)


def polar(cx, cy, r, deg):
    a = math.radians(deg)
    return (cx + r * math.cos(a), cy + r * math.sin(a))


def bolt(cx, cy, cz, axis="Y", r=4.2, h=6.0, washer=True):
    """Socket head cap screw / hex bolt, head on the +axis face."""
    parts = []
    if axis == "Y":
        if washer:
            parts.append(pcyl(r * 1.55, 1.6, cx, cy + 0.8, cz, "Y", 12))
        parts.append(pcyl(r, h, cx, cy + h / 2, cz, "Y", 8))
    elif axis == "Z":
        if washer:
            parts.append(pcyl(r * 1.55, 1.6, cx, cy, cz + 0.8, "Z", 12))
        parts.append(pcyl(r, h, cx, cy, cz + h / 2, "Z", 8))
    else:
        if washer:
            parts.append(pcyl(r * 1.55, 1.6, cx + 0.8, cy, cz, "X", 12))
        parts.append(pcyl(r, h, cx + h / 2, cy, cz, "X", 8))
    return mkcompound(parts)


def bolt_circle(cy, cz, radius, count, axis="Y", r=3.3, h=5.0, start=0, cx=0, flip=1):
    out = []
    for i in range(count):
        a = start + i * 360.0 / count
        x, y = polar(cx, 0, radius, a)
        pt = (cx + x, cy + (1.8 * y), cz + radius * 0.0) if False else None
        if axis == "Y":
            px = cx + radius * math.cos(math.radians(a))
            pz = cz + radius * math.sin(math.radians(a))
            out.append(bolt(px, cy, pz, "Y", r, h, False))
        elif axis == "Z":
            px = cx + radius * math.cos(math.radians(a))
            py = cy + radius * math.sin(math.radians(a))
            out.append(bolt(px, py, cz, "Z", r, h, False))
    return mkcompound(out)


def optimize_glb(path):
    """Merge the per-face glTF primitives into one primitive per material per
    node and weld identical position/normal vertices. Cuts draw calls from
    thousands to about one per part without changing any named node."""
    raw = open(path, "rb").read()
    magic, ver, total = struct.unpack("<III", raw[:12])
    off = 12
    jlen, jtype = struct.unpack("<II", raw[off:off + 8])
    j = json.loads(raw[off + 8:off + 8 + jlen])
    boff = off + 8 + jlen
    blen, btype = struct.unpack("<II", raw[boff:boff + 8])
    src = raw[boff + 8:boff + 8 + blen]
    comp = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
    ncomp = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}
    src_map = np.frombuffer(src, dtype=np.uint8)

    def read_acc(i):
        acc = j["accessors"][i]
        bv = j["bufferViews"][acc["bufferView"]]
        dt = comp[acc["componentType"]]
        n = ncomp[acc["type"]]
        start = bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
        stride = bv.get("byteStride", 0)
        count = acc["count"]
        if stride and stride != np.dtype(dt).itemsize * n:
            out = np.zeros((count, n), dtype=dt)
            for k in range(count):
                out[k] = np.frombuffer(src, dtype=dt, count=n, offset=start + k * stride)
            return out
        return np.frombuffer(src, dtype=dt, count=count * n, offset=start).reshape(count, n)

    out = bytearray()
    new_bv, new_acc, new_meshes = [], [], []

    def add_arr(arr, target=None, minmax=False):
        while len(out) % 4:
            out.append(0)
        start = len(out)
        b = arr.tobytes()
        out.extend(b)
        bv = {"buffer": 0, "byteOffset": start, "byteLength": len(b)}
        if target is not None:
            bv["target"] = target
        new_bv.append(bv)
        acc = {"bufferView": len(new_bv) - 1, "componentType": 5126 if arr.dtype == np.float32 else 5125,
               "count": int(arr.shape[0]), "type": "VEC3" if arr.ndim == 2 else "SCALAR"}
        if minmax:
            acc["min"] = [float(x) for x in arr.min(axis=0)]
            acc["max"] = [float(x) for x in arr.max(axis=0)]
        new_acc.append(acc)
        return len(new_acc) - 1

    for mesh in j["meshes"]:
        groups = {}
        for pr in mesh["primitives"]:
            groups.setdefault(pr.get("material"), []).append(pr)
        prims = []
        for mat, prs in groups.items():
            Ps, Ns, Is = [], [], []
            base = 0
            for pr in prs:
                P = read_acc(pr["attributes"]["POSITION"]).astype(np.float32)
                N = read_acc(pr["attributes"]["NORMAL"]).astype(np.float32)
                I = read_acc(pr["indices"]).astype(np.uint32).reshape(-1) + base
                Ps.append(P)
                Ns.append(N)
                Is.append(I)
                base += len(P)
            P = np.concatenate(Ps)
            N = np.concatenate(Ns)
            I = np.concatenate(Is)
            # weld vertices with the same rounded position and normal
            key = np.concatenate([np.round(P, 5), np.round(N, 2)], axis=1)
            ku, inv = np.unique(key, axis=0, return_inverse=True)
            first = np.zeros(len(ku), dtype=np.int64)
            # pick a representative source vertex for each unique key
            first[inv[::-1]] = np.arange(len(inv) - 1, -1, -1)
            P2 = P[first]
            N2 = N[first]
            I2 = inv[I].astype(np.uint32)
            pa = add_arr(P2, 34962, True)
            na = add_arr(N2, 34962)
            ia = add_arr(I2, 34963)
            prim = {"attributes": {"POSITION": pa, "NORMAL": na}, "indices": ia, "mode": 4}
            if mat is not None:
                prim["material"] = mat
            prims.append(prim)
        new_meshes.append({"name": mesh.get("name"), "primitives": prims})

    j["meshes"] = new_meshes
    j["accessors"] = new_acc
    j["bufferViews"] = new_bv
    j["buffers"] = [{"byteLength": len(out)}]
    while len(out) % 4:
        out.append(0)
    js = json.dumps(j, separators=(",", ":")).encode("utf-8")
    while len(js) % 4:
        js += b" "
    total = 12 + 8 + len(js) + 8 + len(out)
    with open(path, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, total))
        f.write(struct.pack("<II", len(js), 0x4E4F534A)); f.write(js)
        f.write(struct.pack("<II", len(out), 0x004E4942)); f.write(bytes(out))


class Model:
    def __init__(self, name):
        self.name = name
        self.parts = []

    def add(self, s, name, col):
        self.parts.append((shape_of(s), name, col))
        return s

    def export(self, glb, step=None, tol=0.00025, ang=0.22):
        a_mm = cq.Assembly(name=self.name)
        a_m = cq.Assembly(name=self.name)
        for sh, name, col in self.parts:
            cc = color(col)
            a_mm.add(sh, name=name, color=cc)
            a_m.add(sh.scale(0.001), name=name, color=cc)
        glb_path = os.path.join(OUT, glb)
        a_m.export(glb_path, exportType="GLB", tolerance=tol, angularTolerance=ang)
        optimize_glb(glb_path)
        print("GLB", glb, os.path.getsize(glb_path), "bytes", len(self.parts), "nodes")
        if step:
            sp = os.path.join(STEP_DIR, step)
            a_mm.export(sp, exportType="STEP", unit="MM")
            print("STEP", step, os.path.getsize(sp), "bytes")


def place(shape, origin, angle_y=0.0):
    s = shape
    if angle_y:
        s = s.rotate((0, 0, 0), (0, 1, 0), angle_y)
    return s.translate(origin)


def front_bolt(cx, face_y, cz, r=4.0, h=5.5):
    """Bolt whose head sticks out toward the viewer (-Y)."""
    return mkcompound([
        pcyl(r * 1.55, 1.6, cx, face_y - 0.8, cz, "Y", 12),
        pcyl(r, h, cx, face_y - h / 2, cz, "Y", 8),
    ])


ARM = dict(yaw_z=162.0, sh_z=310.0, l1=340.0, l2=300.0, a0=-25.0, b0=110.0)


def arm_pivots():
    p_sh = (0.0, 0.0, ARM["sh_z"])
    a0 = math.radians(ARM["a0"])
    p_el = (ARM["l1"] * math.sin(a0), 0.0, ARM["sh_z"] + ARM["l1"] * math.cos(a0))
    a1 = a0 + math.radians(ARM["b0"])
    p_wr = (p_el[0] + ARM["l2"] * math.sin(a1), 0.0, p_el[2] + ARM["l2"] * math.cos(a1))
    return p_sh, p_el, p_wr


def build_arm():
    m = Model("imu_arm")
    P_SH = (0.0, 0.0, ARM["sh_z"])
    _, P_EL, P_WR = arm_pivots()

    # ---------- fixed base ----------
    plate = rbox(260, 220, 14, 0, 0, 7, fillet=16)
    m.add(plate, "arm_base__plate", "graphite")
    bolts = [bolt(x, y, 14, "Z", r=9, h=10) for x in (-100, 100) for y in (-78, 78)]
    m.add(mkcompound(bolts), "arm_base__anchor_bolts", "steel")
    # orange pedestal with dark slew bearing
    ped = rcyl(88, 12, 0, 0, 20, "Z", 2).union(rcyl(72, 126, 0, 0, 89, "Z", 3))
    m.add(ped, "arm_base__pedestal", "orange")
    m.add(cyl(82, 10, 0, 0, 157, "Z"), "arm_base__slew_ring", "graphite")
    m.add(cyl(60, 4, 0, 0, 160, "Z"), "arm_base__slew_inner", "steel_dk")
    m.add(bolt_circle(0, 26, 80, 12, "Z", r=4.2, h=5, start=15), "arm_base__pedestal_bolts", "steel")
    # access panel and badge on the front of the pedestal
    m.add(rbox(46, 5, 58, 0, -71, 92, fillet=5), "arm_base__access_panel", "graphite")
    m.add(mkcompound([front_bolt(x, -74, z, 3.0, 4.0) for x in (-17, 17) for z in (68, 116)]), "arm_base__panel_bolts", "steel")
    m.add(rbox(26, 2, 18, 0, -75.5, 92, fillet=2), "arm_base__badge", "label")
    m.add(box(18, 1.2, 6, 0, -77, 92), "arm_base__badge_mark", "orange")
    # base drive servo can, bracket, label and output cap
    m.add(rbox(58, 68, 8, 102, -6, 18, fillet=4), "arm_base__servo_bracket", "orange")
    m.add(rbox(42, 54, 74, 102, -6, 59, fillet=6), "arm_base__servo_can", "dark")
    m.add(rbox(30, 2.2, 38, 102, -34, 66, fillet=2), "arm_base__servo_label", "blue")
    m.add(rbox(16, 1.2, 18, 102, -35.5, 70, fillet=1), "arm_base__servo_chip", "dark")
    m.add(cyl(21, 9, 102, -6, 99, "Z"), "arm_base__servo_cap", "steel")
    m.add(cyl(11, 12, 102, -6, 108, "Z"), "arm_base__servo_shaft", "steel")
    m.add(mkcompound([front_bolt(x, -33, z, 2.6, 3.5) for x in (84, 120) for z in (32, 86)]), "arm_base__servo_bolts", "steel")
    # electronics enclosure
    m.add(rbox(56, 64, 34, -100, -28, 31, fillet=6), "arm_base__drive_box", "dark")
    m.add(rbox(50, 58, 4, -100, -28, 49, fillet=4), "arm_base__drive_lid", "graphite")
    m.add(rbox(24, 2, 12, -104, -61, 40, fillet=2), "arm_base__drive_connector", "blue")
    m.add(mkcompound([front_bolt(x, -60, z, 2.4, 3.2) for x in (-122, -78) for z in (20, 44)]), "arm_base__drive_bolts", "steel")
    m.add(pipe([(-100, -44, 50), (-94, -54, 58), (-82, -60, 78), (-72, -62, 100), (-66, -64, 124)], 4.0), "arm_base__drive_cable", "rubber")
    # power conduit clamped to the pedestal
    m.add(pipe([(30, -58, 18), (31, -62, 54), (30, -68, 94), (28, -71, 126), (26, -70, 150)], 4.6), "arm_base__conduit", "rubber")
    m.add(mkcompound([box(18, 8, 10, 31, -63, 62), box(18, 8, 10, 28, -70, 118)]), "arm_base__conduit_clamps", "steel_dk")

    # ---------- yaw turret (rotates about Z at yaw_z) ----------
    O_YAW = (0, 0, ARM["yaw_z"])
    m.add(rcyl(70, 10, 0, 0, 5, "Z", 2), "arm_turret__yaw_flange", "graphite")
    m.add(bolt_circle(0, 10, 58, 10, "Z", r=3.4, h=5, start=18), "arm_turret__yaw_bolts", "steel")
    m.add(rbox(124, 106, 114, 0, 0, 67, fillet=22), "arm_turret__body", "graphite")
    m.add(rbox(130, 112, 14, 0, 0, 24, fillet=22), "arm_turret__band", "orange")
    m.add(rbox(112, 94, 12, 0, 0, 131, fillet=20), "arm_turret__top", "orange")
    # shoulder yoke: two cheeks with a bore around the pitch axis
    zc = ARM["sh_z"] - ARM["yaw_z"]
    yoke = (box(92, 28, 46, 0, -48, zc - 20).union(box(92, 28, 46, 0, 48, zc - 20))
            .union(cyl(52, 20, 0, -50, zc, "Y")).union(cyl(52, 20, 0, 50, zc, "Y")))
    yolk_cut = cyl(27, 150, 0, 0, zc, "Y")
    yoke = yoke.cut(yolk_cut)
    m.add(yoke, "arm_turret__yoke", "orange")
    m.add(cyl(36, 84, 0, 0, zc, "Y"), "arm_turret__shoulder_housing", "graphite")
    cheek_bolts = []
    for a in range(0, 360, 30):
        px = 43 * math.cos(math.radians(a))
        pz = zc + 43 * math.sin(math.radians(a))
        cheek_bolts.append(front_bolt(px, -60, pz, 3.4, 5.0))
    m.add(mkcompound(cheek_bolts), "arm_turret__cheek_bolts", "steel")
    m.add(cyl(25, 8, 0, -45, zc, "Y"), "arm_turret__shoulder_seal", "steel_dk")
    # IMU module on the turret front
    m.add(rbox(30, 4, 20, -32, -55, 86, fillet=2), "arm_turret__imu_pcb", "pcb_blue")
    m.add(rbox(12, 3, 12, -32, -58, 88, fillet=1), "arm_turret__imu_ic", "dark")
    m.add(mkcompound([cyl(1.2, 9, x, -60, 77, "Z") for x in (-40, -36, -28, -24)]), "arm_turret__imu_pins", "steel")
    # yaw servo on the turret side
    m.add(rbox(34, 54, 12, 68, 0, 20, fillet=4), "arm_turret__servo_yaw_bracket", "orange")
    m.add(rbox(36, 50, 60, 68, 0, 58, fillet=6), "arm_turret__servo_yaw", "dark")
    m.add(rbox(2.2, 32, 34, 87, 8, 62, fillet=2), "arm_turret__servo_yaw_label", "blue")
    m.add(rbox(1.2, 16, 16, 88.4, 12, 66, fillet=1), "arm_turret__servo_yaw_chip", "dark")
    m.add(cyl(18, 7, 68, 0, 92, "Z"), "arm_turret__servo_yaw_cap", "steel")
    m.add(mkcompound([bolt(x, -18, z, "Z", 2.6, 3.4) for x in (70, 72) for z in (24, 30)]), "arm_turret__servo_yaw_bolts", "steel")
    m.add(pipe([(68, 14, 90), (62, 24, 104), (46, 34, 114), (28, 46, 126), (12, 52, 138)], 3.8), "arm_turret__servo_yaw_cable", "rubber")
    m.add(pipe([(0, 52, zc - 4), (8, 56, zc), (24, 50, zc - 8), (40, 34, zc - 18)], 4.2), "arm_turret__shoulder_cable", "rubber")
    # lift every turret node into world coordinates
    for i, (sh, name, col) in enumerate(m.parts):
        if name.startswith("arm_turret__"):
            m.parts[i] = (sh.translate(O_YAW), name, col)

    # ---------- upper arm (local +Z from shoulder to elbow at 340 mm) ----------
    m.add(cyl(42, 76, 0, 0, 0, "Y"), "arm_upper__shoulder_hub", "graphite")
    m.add(cyl(30, 8, 0, -37, 0, "Y"), "arm_upper__shoulder_ring", "steel_dk")
    m.add(cyl(23, 8, 0, -45, 0, "Y"), "arm_upper__horn", "steel")
    m.add(mkcompound([front_bolt(x, -49, z, 3.4, 5.0) for x, z in [(17 * math.cos(math.radians(a)), 17 * math.sin(math.radians(a))) for a in range(0, 360, 60)]]), "arm_upper__hub_bolts", "steel")
    body = rbox(72, 56, 20, 0, 0, 48, fillet=8).union(rbox(58, 44, 268, 0, 0, 175, fillet=10)).union(rbox(72, 56, 20, 0, 0, 303, fillet=8))
    for zz in (112, 224):
        for yy in (-24, 24):
            body = body.cut(rbox(34, 14, 92, 0, yy, zz, fillet=5))
    m.add(body, "arm_upper__link", "orange")
    m.add(cyl(40, 70, 0, 0, 340, "Y"), "arm_upper__elbow_housing", "graphite")
    m.add(cyl(44, 10, 0, -30, 340, "Y"), "arm_upper__elbow_ring_f", "orange_dk")
    m.add(cyl(44, 10, 0, 30, 340, "Y"), "arm_upper__elbow_ring_r", "orange_dk")
    # elbow servo can on the rear face
    m.add(rbox(62, 10, 72, 0, 42, 340, fillet=5), "arm_upper__servo_bracket", "orange")
    m.add(rbox(44, 46, 58, 0, 66, 340, fillet=6), "arm_upper__elbow_servo", "dark")
    m.add(cyl(18, 8, 0, 92, 340, "Y"), "arm_upper__elbow_servo_cap", "steel")
    m.add(rbox(34, 2.2, 30, 0, 90, 352, fillet=2), "arm_upper__elbow_servo_label", "blue")
    m.add(mkcompound([front_bolt(x, -35, 340 + z, 3.2, 4.5) for x, z in [(31 * math.cos(math.radians(a)), 31 * math.sin(math.radians(a))) for a in range(15, 360, 45)]]), "arm_upper__elbow_bolts", "steel")
    # cables run down the back of the link with two clamps
    m.add(pipe([(9, 23, 44), (11, 27, 100), (10, 27, 200), (9, 26, 288), (12, 26, 318), (20, 30, 336)], 4.2), "arm_upper__cable_a", "rubber")
    m.add(pipe([(-9, 23, 44), (-12, 27, 110), (-11, 27, 205), (-10, 26, 292), (-12, 25, 320), (-8, 33, 338)], 3.2), "arm_upper__cable_b", "rubber")
    m.add(mkcompound([rbox(26, 12, 12, 0, 27, 124, fillet=3), rbox(26, 12, 12, 0, 27, 248, fillet=3)]), "arm_upper__cable_clamps", "steel_dk")
    m.add(mkcompound([front_bolt(-8, 33, 124, 2.4, 3.0), front_bolt(8, 33, 248, 2.4, 3.0)]), "arm_upper__clamp_bolts", "steel")
    for i, (sh, name, col) in enumerate(m.parts):
        if name.startswith("arm_upper__"):
            m.parts[i] = (place(sh, P_SH, ARM["a0"]), name, col)

    # ---------- forearm (local +Z from elbow to wrist at 300 mm) ----------
    m.add(cyl(31, 78, 0, 0, 0, "Y"), "arm_forearm__elbow_hub", "graphite")
    m.add(cyl(27, 10, 0, -44, 0, "Y"), "arm_forearm__elbow_cap", "orange")
    m.add(cyl(18, 6, 0, -51, 0, "Y"), "arm_forearm__elbow_horn", "steel")
    m.add(mkcompound([front_bolt(x, -54, z, 3.0, 4.2) for x, z in [(20 * math.cos(math.radians(a)), 20 * math.sin(math.radians(a))) for a in range(0, 360, 60)]]), "arm_forearm__elbow_bolts", "steel")
    fbody = rbox(62, 50, 16, 0, 0, 46, fillet=7).union(rbox(46, 38, 228, 0, 0, 150, fillet=8)).union(rbox(62, 50, 16, 0, 0, 254, fillet=7))
    for yy in (-22, 22):
        fbody = fbody.cut(rbox(26, 14, 132, 0, yy, 150, fillet=4))
    m.add(fbody, "arm_forearm__link", "orange")
    m.add(cyl(29, 64, 0, 0, 300, "Y"), "arm_forearm__wrist_housing", "graphite")
    m.add(cyl(33, 8, 0, -32, 300, "Y"), "arm_forearm__wrist_ring", "orange_dk")
    m.add(cyl(33, 8, 0, 32, 300, "Y"), "arm_forearm__wrist_ring_r", "orange_dk")
    # wrist servo can and bracket
    m.add(rbox(54, 10, 60, 0, 36, 264, fillet=5), "arm_forearm__servo_bracket", "orange")
    m.add(rbox(38, 40, 48, 0, 58, 264, fillet=5), "arm_forearm__wrist_servo", "dark")
    m.add(cyl(15, 8, 0, 80, 264, "Y"), "arm_forearm__wrist_servo_cap", "steel")
    m.add(rbox(28, 2.2, 24, 0, 78.2, 274, fillet=2), "arm_forearm__wrist_servo_label", "blue")
    m.add(mkcompound([front_bolt(x, -36, 300 + z, 2.8, 4.0) for x, z in [(23 * math.cos(math.radians(a)), 23 * math.sin(math.radians(a))) for a in range(15, 360, 45)]]), "arm_forearm__wrist_bolts", "steel")
    m.add(pipe([(7, 20, 42), (9, 23, 100), (8, 23, 200), (8, 22, 252), (6, 30, 280), (4, 38, 288)], 3.7), "arm_forearm__cable_a", "rubber")
    m.add(pipe([(-7, 20, 42), (-9, 23, 108), (-8, 23, 210), (-7, 22, 250), (-12, 28, 266)], 2.8), "arm_forearm__cable_b", "rubber")
    m.add(mkcompound([rbox(20, 10, 10, 0, 23, 128, fillet=3), rbox(20, 10, 10, 0, 23, 226, fillet=3)]), "arm_forearm__cable_clamps", "steel_dk")
    for i, (sh, name, col) in enumerate(m.parts):
        if name.startswith("arm_forearm__"):
            m.parts[i] = (place(sh, P_EL, ARM["a0"] + ARM["b0"]), name, col)

    # ---------- gripper (local +Z from wrist, fixed to forearm) ----------
    m.add(rcyl(27, 34, 0, 0, 17, "Z", 2), "arm_gripper__wrist_neck", "graphite")
    m.add(rcyl(31, 10, 0, 0, 11, "Z", 2), "arm_gripper__collar", "orange")
    m.add(rbox(82, 60, 46, 0, 0, 56, fillet=8), "arm_gripper__palm", "graphite")
    m.add(mkcompound([box(8, 54, 36, -41, 0, 58), box(8, 54, 36, 41, 0, 58)]), "arm_gripper__palm_cheeks", "orange")
    m.add(mkcompound([cyl(5, 118, 0, -13, 68, "X"), cyl(5, 118, 0, 13, 68, "X")]), "arm_gripper__rails", "steel")
    m.add(mkcompound([rbox(18, 24, 24, x, y, 68, fillet=4) for x in (-32, -12, 12, 32) for y in (-15, 15)]), "arm_gripper__bearings", "steel_dk")
    m.add(mkcompound([rbox(26, 50, 30, -31, 0, 86, fillet=5), rbox(26, 50, 30, 31, 0, 86, fillet=5)]), "arm_gripper__carriages", "dark")
    m.add(mkcompound([rbox(16, 36, 80, -30, 0, 136, fillet=4), rbox(16, 36, 80, 30, 0, 136, fillet=4)]), "arm_gripper__fingers", "orange")
    m.add(mkcompound([rbox(6, 30, 54, -19, 0, 136, fillet=2), rbox(6, 30, 54, 19, 0, 136, fillet=2)]), "arm_gripper__pads", "steel_dk")
    m.add(mkcompound([box(3, 28, 4, -15.6, 0, z) for z in (116, 128, 140, 152)] + [box(3, 28, 4, 15.6, 0, z) for z in (116, 128, 140, 152)]), "arm_gripper__teeth", "steel")
    m.add(rbox(44, 12, 34, 0, -35, 58, fillet=4), "arm_gripper__servo", "blue")
    m.add(mkcompound([box(10, 13, 20, -18, -35, 58), box(10, 13, 20, 18, -35, 58)]), "arm_gripper__servo_tabs", "dark")
    m.add(rbox(22, 1.4, 16, 0, -41.4, 58, fillet=1), "arm_gripper__servo_label", "label")
    m.add(cyl(6, 4, 0, -43, 70, "Y"), "arm_gripper__servo_gear", "steel")
    m.add(pipe([(-20, -37, 54), (-32, -40, 50), (-38, -30, 42), (-32, -18, 34), (-22, -10, 28)], 2.8), "arm_gripper__cable", "rubber")
    m.add(mkcompound([front_bolt(-31, -25, z, 2.6, 3.4) for z in (78, 94)] + [front_bolt(31, -25, z, 2.6, 3.4) for z in (78, 94)]), "arm_gripper__bolts", "steel")
    for i, (sh, name, col) in enumerate(m.parts):
        if name.startswith("arm_gripper__"):
            m.parts[i] = (place(sh, P_WR, ARM["a0"] + ARM["b0"]), name, col)

    m.export("imu-arm.glb", "imu-arm.step", tol=0.0009, ang=0.5)
    return m


def build_haptic():
    """Five-part parallel jaw haptic joint. Millimetres, Z up, front is -Y.
    Pivot centre (0, 54); jaw tip at 114 -> 60 mm tip radius. Pin 6 h6 in a
    6.4 H8 bore; foot M6 holes 6.6; flexure pack 40 mm clamp span; cap on top."""
    m = Model("haptic_joint")

    # base bracket: foot 96 x 72 x 10 with 4 x 6.6 holes and 2 x 3 mm dowel holes
    foot = rbox(96, 72, 10, 0, 0, 5, fillet=9)
    for x in (-34, 34):
        for y in (-23, 23):
            foot = foot.cut(cyl(3.3, 20, x, y, 5, "Z"))
    for x in (-12, 12):
        foot = foot.cut(cyl(1.5, 20, x, -27, 5, "Z"))
    m.add(foot, "haptic__base_foot", "blue")
    # upright 60 x 18 x 72 with pivot boss, 6.4 H8 bore and a weight window
    upright = rbox(60, 18, 72, 0, 19, 46, fillet=8).union(cyl(18, 12, 0, 4, 54, "Y"))
    upright = upright.cut(rbox(24, 30, 22, 0, 19, 25, fillet=5))
    upright = upright.cut(cyl(3.2, 40, 0, 4, 54, "Y"))
    m.add(upright, "haptic__base_upright", "blue")
    gussets = []
    for x in (-25, 18):
        g = (cq.Workplane("YZ").polyline([(10, 10), (30, 10), (30, 38), (10, 22)]).close().extrude(7)).translate((x, 0, 0))
        gussets.append(g)
    m.add(mkcompound(gussets), "haptic__base_gussets", "blue_dk")
    # pivot pin and cap screws into the foot
    pin = mkcompound([cyl(3.0, 58, 0, -3, 54, "Y"), pcyl(7.2, 5, 0, -36, 54, "Y", 12), pcyl(2.8, 2.2, 0, -39, 54, "Y", 6), pcyl(7.2, 5, 0, 28, 54, "Y", 12)])
    hw = [pin]
    for x in (-34, 34):
        for y in (-23, 23):
            hw.append(pcyl(5.8, 4.0, x, y, 10, "Z", 8))
            hw.append(pcyl(9.0, 1.4, x, y, 10, "Z", 12))
    for x in (-12, 12):
        hw.append(cyl(1.5, 9, x, -27, 9, "Z"))
    m.add(mkcompound(hw), "haptic__base_hw", "steel")

    # compliant flexure pack: 40 mm clamp span, 1.6 mm spring steel leaves
    fl = rbox(40, 24, 1.6, 0, 9, 82.8, fillet=3)
    for x in (-13.5, 13.5):
        fl = fl.union(box(9, 12, 1.6, x, -8, 82.8)).union(box(9, 1.6, 11, x, -13.2, 77.3))
    fl = fl.cut(rbox(20, 8, 3, 0, 12, 82.8, fillet=2))
    m.add(fl, "haptic__flexure", "spring")
    m.add(box(40, 18, 0.4, 0, 10, 81.6), "haptic__flexure_shim", "graphite")

    # cap: 64 x 34 x 8 top clamp with four M4 screws
    m.add(rbox(64, 34, 8, 0, 8, 87.6, fillet=7), "haptic__cap", "graphite")
    cb = []
    for x in (-23, 23):
        for y in (2, 18):
            cb.append(pcyl(7.0, 1.6, x, y, 92.2, "Z", 12))
            cb.append(pcyl(4.0, 5.5, x, y, 95.6, "Z", 8))
            cb.append(pcyl(2.0, 1.0, x, y, 98.4, "Z", 6))
    m.add(mkcompound(cb), "haptic__cap_hw", "steel")

    def extruded_xz(profile_ops, thickness, y_top):
        s = profile_ops.extrude(thickness).rotate((0, 0, 0), (1, 0, 0), 90)
        return s.translate((0, y_top, 0))

    def jaw(side):
        hub = cq.Workplane("XY").center(0, 54).circle(18.5).extrude(10)
        arm = cq.Workplane("XY").polyline([(-27, 58), (-9, 64), (-11, 100), (-23, 110)]).close().extrude(10)
        tip = cq.Workplane("XY").polyline([(-24, 96), (-6, 96), (-6, 111), (-12, 114), (-22, 110)]).close().extrude(10)
        pad = box(6, 30, 10, -8.5, 98, 5)
        s = hub.union(arm).union(tip).union(pad)
        s = s.cut(cyl(3.15, 30, 0, 54, 5, "Z"))
        s = s.cut(rbox(6.5, 28, 14, -18.5, 84, 5, fillet=2.5, axes="|Z"))
        s = s.cut(box(2.2, 3, 13, -4.4, 89, 5))
        s = s.cut(box(2.2, 3, 13, -4.4, 98, 5))
        s = s.cut(box(2.2, 3, 13, -4.4, 107, 5))
        y_top = -16 if side == "A" else -4
        s = s.rotate((0, 0, 0), (1, 0, 0), 90).translate((0, y_top, 0))
        if side == "B":
            s = s.mirror("YZ")
        return s

    for side, col in (("A", "red"), ("B", "orange")):
        m.add(jaw(side), "haptic__jaw_" + side.lower(), col)
        yf = -26 if side == "A" else -14
        bolts = []
        for a in (90, 210, 330):
            px = 12 * math.cos(math.radians(a))
            pz = 54 + 12 * math.sin(math.radians(a))
            if side == "B":
                px = -px
            bolts.append(front_bolt(px, yf, pz, 2.8, 4.0))
        m.add(mkcompound(bolts), "haptic__jaw_" + side.lower() + "_hw", "steel")

    m.export("haptic-joint.glb", "haptic-joint.step", tol=0.00035, ang=0.32)
    return m


def build_board():
    """110 x 90 mm, 1.6 mm six-layer BLDC driver board rev B, top and bottom
    copper plus the real connector and power-stage placement named on the page."""
    m = Model("bldc_driver_board")
    X, Y = 110.0, 90.0
    pcb = rbox(X, Y, 1.6, 0, 0, 0.8, fillet=4)
    for x in (-48, 48):
        for y in (-38, 38):
            pcb = pcb.cut(cyl(1.7, 6, x, y, 0.8, "Z"))
    m.add(pcb, "board__pcb", "fr4")
    # mounting rings on both sides
    rings = []
    for x in (-48, 48):
        for y in (-38, 38):
            rings.append(cyl(3.7, 0.14, x, y, 1.67, "Z").cut(cyl(1.7, 2, x, y, 1.67, "Z")))
            rings.append(cyl(3.7, 0.14, x, y, -0.07, "Z").cut(cyl(1.7, 2, x, y, -0.07, "Z")))
    m.add(mkcompound(rings), "board__mount_rings", "copper")

    def strip(x1, y1, x2, y2, width, z, thick=0.22, col=None, name=None):
        dx, dy = x2 - x1, y2 - y1
        ln = math.hypot(dx, dy)
        deg = math.degrees(math.atan2(dy, dx))
        s = cq.Workplane("XY").box(ln, width, thick).rotate((0, 0, 0), (0, 0, 1), deg).translate(((x1 + x2) / 2, (y1 + y2) / 2, z))
        return s

    # top copper: three 4.6 mm phase buses, input bus, gate pours, signal traces
    traces = []
    for x_mos in (12, 26, 40):
        traces.append(strip(x_mos, 17, x_mos, 2, 4.6, 1.75))
        traces.append(strip(x_mos, 2, 44, -1 + (x_mos - 34) * 0.45, 4.6, 1.75))
    traces.append(strip(-40, 4, -40, 22, 4.6, 1.75))
    traces.append(strip(-26, 2, 8, 2, 3.0, 1.75))
    traces.append(strip(-24, -18, -12, -8, 1.2, 1.75))
    traces.append(strip(-6, -8, 12, 6, 1.4, 1.75))
    traces.append(strip(2, -6, 30, -14, 1.3, 1.75))
    traces.append(strip(44, 32, 44, 14, 2.2, 1.75))
    m.add(mkcompound(traces), "board__top_copper", "copper")
    # top copper pours (GND and +24 V planes, hatched as solid thin sheets)
    pours = [
        rbox(26, 20, 0.16, -38, -24, 1.70, fillet=2),
        rbox(22, 16, 0.16, 30, -28, 1.70, fillet=2),
        rbox(34, 8, 0.16, 2, 36, 1.70, fillet=1),
    ]
    m.add(mkcompound(pours), "board__top_pours", "copper")
    # copper vias straddling buses
    vias = []
    for x in range(-44, 48, 7):
        for y in (-32, 32):
            vias.append(cyl(1.1, 0.3, x, y, 1.75, "Z"))
    for x in (10, 17, 24, 31, 38):
        for y in (5, 9):
            vias.append(cyl(1.5, 0.3, x, y, 1.75, "Z"))
    m.add(mkcompound(vias), "board__vias", "gold")
    # bottom layer: planes, buses and via rings
    bottom = [rbox(92, 72, 0.16, 0, 0, -0.10, fillet=3)]
    for x_mos in (12, 26, 40):
        bottom.append(strip(x_mos, 20, x_mos, -10, 4.6, -0.05, 0.2))
    bottom.append(strip(-44, 0, 42, 0, 4.6, -0.05, 0.2))
    bottom.append(strip(0, -30, 0, 34, 2.4, -0.05, 0.2))
    m.add(mkcompound(bottom), "board__bottom_copper", "copper")
    brings = []
    for gx in (-40, -20, 0, 20, 40):
        for gy in (-28, -14, 0, 14, 28):
            brings.append(cyl(1.5, 0.18, gx, gy, -0.25, "Z").cut(cyl(0.7, 1, gx, gy, -0.25, "Z")))
    m.add(mkcompound(brings), "board__bottom_rings", "gold")

    # components on top (z=1.6 base)
    def part_box(w, d, h, x, y, col, name=None, z0=1.6, fillet=1.0):
        m.add(rbox(w, d, h, x, y, z0 + h / 2, fillet=fillet), name, col)

    part_box(14, 22, 13, -43, 14, "gold", "board__xt60", z0=3.0, fillet=3.0)
    m.add(rbox(2.0, 20, 10, -50.2, 14, 9.6, fillet=1.5), "board__xt60_face", "black")
    m.add(mkcompound([cyl(2.0, 5, -51, y, 8.6, "X") for y in (9, 19)]), "board__xt60_pins", "brass")
    for i, y in enumerate((27, 6)):
        m.add(cyl(6.0, 14, -28, y, 9.0, "Z"), "board__cap_%d" % (i + 1), "blue_dk")
        m.add(cyl(5.4, 1.0, -28, y, 16.5, "Z"), "board__cap_top_%d" % (i + 1), "steel")
        m.add(box(1.2, 5, 1.2, -34, y, 9.5), "board__cap_mark_%d" % (i + 1), "label")
    # reverse polarity FET Q7 and diode D1
    part_box(10, 12, 4.4, -37, -12, "dark", "board__q7", fillet=1.2)
    m.add(box(8, 5.5, 0.8, -37, -18.5, 2.2), "board__q7_tab", "steel")
    m.add(mkcompound([box(1.2, 4, 0.5, x, -5.5, 1.9) for x in (-40, -37, -34)]), "board__q7_leads", "steel")
    part_box(6, 4, 2.6, -24, -13, "dark", "board__d1", fillet=1.0)
    # gate driver U4 and its small passives
    part_box(12, 12, 1.8, -8, 5, "dark", "board__gate_driver", fillet=1.4)
    leads = []
    for i in range(6):
        leads.append(box(0.6, 1.6, 0.4, -13 + i * 2.2, 11.6, 1.85))
        leads.append(box(0.6, 1.6, 0.4, -13 + i * 2.2, -1.6, 1.85))
    m.add(mkcompound(leads), "board__gate_driver_pins", "steel")
    m.add(mkcompound([rbox(3, 2, 1.2, x, y, 2.2, fillet=0.5) for x, y in [(-15, 13), (-10, 14), (-3, 14), (0, -5), (-16, -4)]]), "board__gate_parts", "label")
    # MCU U1 with pins, crystal, reset and boot switch
    part_box(9, 9, 1.6, -24, -27, "dark", "board__mcu", fillet=1.2)
    mleads = []
    for i in range(5):
        mleads.append(box(0.5, 1.3, 0.35, -27 + i * 1.5, -21.7, 1.8))
        mleads.append(box(0.5, 1.3, 0.35, -27 + i * 1.5, -32.3, 1.8))
        mleads.append(box(1.3, 0.5, 0.35, -28.7, -30 + i * 1.5, 1.8))
        mleads.append(box(1.3, 0.5, 0.35, -19.3, -30 + i * 1.5, 1.8))
    m.add(mkcompound(mleads), "board__mcu_pins", "steel")
    m.add(rbox(5, 2.4, 1.2, -35, -27, 2.2, fillet=0.9), "board__crystal", "steel")
    m.add(rbox(4.5, 3.2, 2.2, -38, -35, 2.7, fillet=0.8), "board__sw1", "label")
    m.add(cyl(1.2, 1.4, -38, -35, 4.4, "Z"), "board__sw1_btn", "dark")
    # six D2PAK MOSFETs
    for xi, x in enumerate((12, 26, 40)):
        for row, y in enumerate((29, 13)):
            tag = "%d" % (xi * 2 + row + 1)
            part_box(10, 12, 4.6, x, y, "dark", "board__q" + tag, fillet=1.2)
            m.add(box(8.4, 7, 0.8, x, y + 9, 2.1), "board__q" + tag + "_tab", "steel")
            m.add(mkcompound([box(1.2, 5, 0.5, x + dx, y - 8.2, 1.9) for dx in (-3, 0, 3)]), "board__q" + tag + "_leads", "steel")
    # shunts R19 R20 and bulk ceramic caps
    for x, nm in ((1, "r19"), (10, "r20")):
        part_box(6.5, 3.4, 1.6, x, -9, "steel", "board__" + nm, fillet=0.6)
        m.add(box(3.0, 2.6, 0.3, x, -9, 3.25), "board__" + nm + "_band", "dark")
    part_box(6, 2.4, 1.6, 26, -4, "steel", "board__shunt_mid", z0=1.6, fillet=0.6)
    # motor terminal J5 (green 3 pin)
    part_box(9, 18, 12, 47.5, 0, "green_pc", "board__j5", z0=1.6, fillet=2.0)
    m.add(mkcompound([cyl(1.8, 1.2, 47.5, y, 13.8, "Z") for y in (-5.5, 0, 5.5)]), "board__j5_screws", "steel")
    m.add(mkcompound([box(2.2, 3.4, 3.2, 52.2, y, 7.5) for y in (-5.5, 0, 5.5)]), "board__j5_cages", "black")
    # headers: SWD J2 2x5, hall J3 1x6, UART J4 1x4
    def header(x, y, rows, cols, name, pitch=2.3):
        w = cols * pitch + 2.0
        d = rows * pitch + 1.4
        m.add(rbox(w, d, 2.8, x, y, 3.0, fillet=0.8), name, "black")
        pins = []
        for r in range(rows):
            for c in range(cols):
                px = x - (cols - 1) * pitch / 2 + c * pitch
                py = y - (rows - 1) * pitch / 2 + r * pitch
                pins.append(cyl(0.5, 7.0, px, py, 7.2, "Z"))
        m.add(mkcompound(pins), name + "_pins", "gold")

    header(42, -25, 2, 5, "board__j2")
    header(23, -34, 1, 6, "board__j3")
    header(39, -37, 1, 4, "board__j4")
    header(28, -21, 1, 4, "board__j6")
    # small SMD passives and gate resistors
    smd = []
    for gx, gy in [(-10, -12), (-4, -14), (4, -18), (10, 6), (18, 6), (34, 6), (44, 22), (44, 30), (-18, 22), (-22, 12), (16, -28), (8, -30), (-4, -32)]:
        smd.append(rbox(2.2, 1.2, 0.7, gx, gy, 1.95, fillet=0.3))
    m.add(mkcompound(smd), "board__passives", "brass")
    # white silkscreen outline boxes and pin 1 dots
    silk = []
    for x, y, w, d in [(-24, -27, 11, 11), (-8, 5, 14, 14), (-43, 14, 16, 24), (47.5, 0, 11, 20)]:
        silk.append(box(w, 0.3, 0.05, x, y + d / 2, 1.84))
        silk.append(box(w, 0.3, 0.05, x, y - d / 2, 1.84))
        silk.append(box(0.3, d, 0.05, x - w / 2, y, 1.84))
        silk.append(box(0.3, d, 0.05, x + w / 2, y, 1.84))
    for x, y in [(-27, -24), (12, 29), (26, 29), (40, 29), (-43, 14)]:
        silk.append(cyl(0.55, 0.06, x, y, 1.84, "Z"))
    m.add(mkcompound(silk), "board__silkscreen", "label")

    m.export("bldc-driver-board.glb", "bldc-driver-board.step", tol=0.0006, ang=0.5)
    return m


def build_rig():
    """42 mm BLDC bench rig from the project description: split clamp sleeve on
    the shaft axis between two bearing uprights, 80 mm torque arm on a bar load
    cell, driver board mount and optical tach bracket on one base plate."""
    m = Model("motor_test_rig")
    m.add(rbox(250, 190, 10, 0, 0, 5, fillet=12), "rig__base", "graphite")
    m.add(mkcompound([bolt(x, y, 10, "Z", 8.5, 9) for x in (-112, 112) for y in (-82, 82)]), "rig__base_bolts", "steel")
    # T-slot style rails on the base
    m.add(mkcompound([box(214, 5, 1.2, 0, y, 10.5) for y in (-58, 58)]), "rig__rails", "dark")

    # shaft, collars and the 42 mm motor body with split orange clamp sleeve
    m.add(cyl(6, 230, 0, 0, 60, "X"), "rig__shaft", "steel")
    m.add(mkcompound([cyl(10, 7, x, 0, 60, "X") for x in (-82, -46, 46, 82)]), "rig__collars", "steel_dk")
    m.add(cyl(21, 48, 0, 0, 60, "X"), "rig__motor", "dark")
    m.add(mkcompound([cyl(20, 5, x, 0, 60, "X") for x in (-26, 26)]), "rig__motor_caps", "graphite")
    m.add(rbox(24, 2, 11, 0, -21.7, 60, fillet=2), "rig__motor_label", "blue")
    m.add(rbox(14, 1.2, 6, 0, -23, 60, fillet=1), "rig__motor_chip", "label")
    sleeve = cyl(27.5, 40, 0, 0, 60, "X").cut(rbox(24, 24, 16, 0, -23, 60, fillet=4))
    m.add(sleeve, "rig__sleeve", "orange")
    m.add(mkcompound([cyl(28.5, 5, x, 0, 60, "X") for x in (-16, 16)]), "rig__sleeve_bands", "orange_dk")
    m.add(mkcompound([bolt(x, 0, 87.5, "Z", 3.2, 5) for x in (-10, 10)]), "rig__clamp_bolts", "steel")
    # 80 mm torque arm: sleeve at the axis, tip over the load cell button 80 mm out
    m.add(rbox(34, 16, 30, 0, 26, 60, fillet=4), "rig__arm_clamp", "orange")
    m.add(rbox(16, 82, 10, 0, 63, 60, fillet=3), "rig__torque_arm", "gold")
    m.add(rbox(24, 18, 3, 0, 90, 54.2, fillet=2), "rig__arm_pad", "steel")
    m.add(mkcompound([bolt(x, 24, 75, "Z", 3.4, 5) for x in (-11, 11)]), "rig__arm_bolts", "steel")

    # two blue pillow-block uprights with steel bearings
    for side, x in (("l", -62), ("r", 62)):
        up = rbox(18, 60, 64, x, 0, 52, fillet=7).cut(cyl(16, 40, x, 0, 60, "X"))
        m.add(up, "rig__upright_" + side, "blue")
        m.add(rbox(36, 78, 10, x, 0, 15, fillet=5), "rig__foot_" + side, "graphite")
    m.add(mkcompound([cyl(16, 18, x, 0, 60, "X").cut(cyl(6.2, 24, x, 0, 60, "X")) for x in (-62, 62)]), "rig__bearings", "steel_dk")
    m.add(mkcompound([bolt(x, y, 20, "Z", 3.6, 6) for x in (-62, 62) for y in (-28, 28)]), "rig__upright_bolts", "steel")

    # grey bar load cell on two saddles, 80 mm bar, contact button under arm tip
    m.add(rbox(72, 20, 14, 0, 90, 40, fillet=3), "rig__loadcell", "steel_dk")
    m.add(mkcompound([rbox(16, 22, 23, x, 90, 21.5, fillet=3) for x in (-28, 28)]), "rig__loadcell_saddles", "graphite")
    m.add(cyl(5, 7.5, 0, 90, 50.6, "Z"), "rig__loadcell_button", "steel")
    m.add(mkcompound([bolt(x, 90, 47, "Z", 3.0, 4.0) for x in (-33, -23, 23, 33)]), "rig__loadcell_bolts", "steel")

    # green driver board mount, blue PCB and parts
    m.add(mkcompound([cyl(4, 6, x, y, 13, "Z") for x in (-112, -52) for y in (-74, -30)]), "rig__board_standoffs", "steel")
    m.add(rbox(70, 52, 6, -82, -52, 19, fillet=5), "rig__driver_mount", "green_pc")
    m.add(rbox(60, 42, 1.6, -82, -52, 22.8, fillet=2), "rig__driver_pcb", "pcb_blue")
    m.add(mkcompound([rbox(10, 8, 2.2, -95, -46, 24.7, fillet=1), rbox(8, 8, 2.0, -80, -50, 24.6, fillet=1), rbox(22, 10, 8, -68, -34, 27.5, fillet=2)]), "rig__driver_parts", "dark")
    m.add(rbox(12, 3, 4, -105, -54, 25.5, fillet=1), "rig__driver_connector", "label")
    # motor leads from the board to the sleeve area
    m.add(pipe([(-52, -40, 24), (-35, -36, 26), (-18, -32, 34), (-8, -28, 46)], 2.0), "rig__wire_red", "red")
    m.add(pipe([(-55, -44, 23), (-38, -40, 24), (-20, -35, 32), (-10, -30, 44)], 2.0), "rig__wire_black", "black")
    m.add(pipe([(-49, -36, 25), (-32, -32, 28), (-14, -29, 38), (-6, -26, 48)], 2.0), "rig__wire_blue", "blue")
    m.add(pipe([(36, 88, 37), (54, 70, 18), (54, 20, 14), (20, 8, 14), (-20, -18, 14), (-52, -30, 20)], 2.2), "rig__loadcell_cable", "rubber")

    # optical tach: slotted disc on the shaft, purple bracket and sensor head
    disc = cyl(22, 4, 80, 0, 60, "X")
    m.add(disc, "rig__tach_disc", "dark")
    teeth = []
    for i in range(8):
        a = math.radians(i * 45)
        teeth.append(box(4.4, 5, 5, 80, 18 * math.cos(a), 60 + 18 * math.sin(a)))
    m.add(mkcompound(teeth), "rig__tach_teeth", "steel_dk")
    m.add(rbox(12, 12, 52, 82, -40, 36, fillet=3), "rig__tach_post", "purple")
    m.add(rbox(12, 32, 9, 82, -26, 60, fillet=2), "rig__tach_arm", "purple")
    m.add(rbox(16, 10, 18, 82, -15, 60, fillet=2), "rig__tach_sensor", "dark")
    m.add(box(3, 1.5, 3, 82, -20.4, 64), "rig__tach_led", "red")
    m.add(mkcompound([bolt(82, -40, 62, "Z", 2.6, 4.0)]), "rig__tach_bolts", "steel")

    m.export("motor-test-rig.glb", "motor-test-rig.step", tol=0.00045, ang=0.38)
    return m


if __name__ == "__main__":
    which = sys.argv[1:] or ["arm", "haptic"]
    if "arm" in which:
        build_arm()
    if "haptic" in which:
        build_haptic()
    if "board" in which:
        build_board()
    if "rig" in which:
        build_rig()

