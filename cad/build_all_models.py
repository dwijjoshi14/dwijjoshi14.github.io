"""Real parametric CAD solids for all 18 portfolio projects.

Tool: CadQuery (OCP / OpenCASCADE kernel), the free parametric CAD route
available in this environment. SolidWorks is not available and is never
claimed. Every model is a named-part solid assembly built in millimetres,
exported as GLB (metres, +Y up) and STEP (millimetres).

Run:
    python build_all_models.py [slug ...]     # default: all 18

Outputs: models/<slug>.glb and models/step/<slug>.step, plus
build_report.json with part names and intended bounding boxes in mm.

Dimension sources are stated per project in MANIFEST.md. Where a project
has no physical dimensions in its repo (software systems), the model is a
designed enclosure / device / system representation and every dimension
below is a design choice, stated as such in the manifest. Where a repo
names a real part (42BLF03-class motor, Pico 2, MCP2515 module, 22 mm
emergency stop, iCE40 UP5K, Arduino Uno, HC-SR04, SG90, LCD1602, TMP36,
80-pixel NeoPixel strip, maxon EC-i 40 class joint with 6 mm shaft), the
model uses that part's class / form factor and the repo parameters.

The four models first built for portfolio v2 (imu arm, haptic joint,
driver board, motor test rig) are rebuilt here from the vendored
build_models.py so this script reproduces all 18 from source.
"""
import json
import math
import os
import shutil
import sys

import cadquery as cq
from cadquery import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_models import (  # noqa: E402
    C, Model, bolt, bolt_circle, box, build_arm, build_board, build_haptic,
    build_rig, color, cyl, front_bolt, mkcompound, pcyl, pipe, polar, rbox,
    rod, shape_of,
)

HERE = os.path.dirname(os.path.abspath(__file__))
MODELS = os.path.join(HERE, "models")
STEP_DIR = os.path.join(MODELS, "step")
os.makedirs(STEP_DIR, exist_ok=True)

# Extra palette entries (same visual language as build_models.py).
C.update({
    "teal": "#0f7a6d", "amber": "#e8a33d", "cream": "#f2ead8",
    "paper": "#f7f4ec", "ink": "#23262b", "screen": "#9fd8e8",
    "screen_dk": "#1d4e5e", "magenta": "#c23a7a", "lime": "#7ab648",
    "sky": "#4a90d9", "violet": "#7a5fc0", "slate": "#5a6470",
    "alu": "#c8ccd2", "copper_coil": "#c47a3a",
})


def sphere(r, cx, cy, cz):
    return cq.Solid.makeSphere(r, Vector(cx, cy, cz))


def cone(r1, r2, h, cx, cy, cz, axis="Z"):
    d = {"Z": Vector(0, 0, 1), "Y": Vector(0, 1, 0), "X": Vector(1, 0, 0)}[axis]
    base = Vector(cx, cy, cz) - d.multiply(h / 2)
    return cq.Solid.makeCone(r1, r2, h, base, d)


def torus(R, r, cx, cy, cz, axis="Z"):
    d = {"Z": Vector(0, 0, 1), "Y": Vector(0, 1, 0), "X": Vector(1, 0, 0)}[axis]
    return cq.Solid.makeTorus(R, r, Vector(cx, cy, cz), d)


def rotz(shape, deg, cx=0, cy=0):
    s = shape_of(shape).translate(Vector(-cx, -cy, 0))
    s = s.rotate(Vector(0, 0, 0), Vector(0, 0, 1), deg)
    return s.translate(Vector(cx, cy, 0))


def rotx(shape, deg, cy=0, cz=0):
    s = shape_of(shape).translate(Vector(0, -cy, -cz))
    s = s.rotate(Vector(0, 0, 0), Vector(1, 0, 0), deg)
    return s.translate(Vector(0, cy, cz))


class M(Model):
    """Model with a slug prefix; records intended bbox for validation."""

    def __init__(self, slug):
        super().__init__(slug.replace("-", "_"))
        self.slug = slug
        self.prefix = slug.replace("-", "_") + "__"

    def add(self, s, name, col):
        return super().add(s, self.prefix + name, col)

    def done(self, tol=0.0006, ang=0.5):
        self.export(self.slug + ".glb", self.slug + ".step", tol=tol, ang=ang)
        bb = None
        for sh, _n, _c in self.parts:
            b = sh.BoundingBox()
            cur = [b.xmin, b.ymin, b.zmin, b.xmax, b.ymax, b.zmax]
            bb = cur if bb is None else [min(a, c) for a, c in zip(bb[:3], cur[:3])] + \
                [max(a, c) for a, c in zip(bb[3:], cur[3:])]
        return {"slug": self.slug, "parts": [n for _s, n, _c in self.parts],
                "bbox_mm": [round(v, 2) for v in bb],
                "extents_mm": [round(bb[i + 3] - bb[i], 2) for i in range(3)]}


# --------------------------------------------------------------------------
# Shared designed sub-assemblies. Dimensions in mm; design choices unless a
# repo / standard form factor is named in MANIFEST.md.
# --------------------------------------------------------------------------

def add_pcb(m, name, w, d, cx, cy, cz, col="pcb", thick=1.6):
    """PCB centred at cx,cy with top face at cz+thick/2; cz is centre z."""
    board = rbox(w, d, thick, cx, cy, cz, fillet=min(3, w / 8))
    for x in (cx - w / 2 + 5, cx + w / 2 - 5):
        for y in (cy - d / 2 + 5, cy + d / 2 - 5):
            board = board.cut(cyl(1.6, thick + 4, x, y, cz, "Z"))
    m.add(board, name, col)
    return cz + thick / 2


def add_chip(m, name, w, d, h, cx, cy, top_z, col="dark", pins=True):
    m.add(rbox(w, d, h, cx, cy, top_z + h / 2, fillet=0.8), name, col)
    if pins:
        leads = []
        n = max(3, int(w // 3))
        for i in range(n):
            x = cx - w / 2 + (i + 0.5) * w / n
            leads.append(box(0.7, 1.6, 0.4, x, cy + d / 2 + 0.7, top_z + 0.3))
            leads.append(box(0.7, 1.6, 0.4, x, cy - d / 2 - 0.7, top_z + 0.3))
        m.add(mkcompound(leads), name + "_pins", "steel")


def add_header(m, name, cx, cy, top_z, cols, rows=1, pitch=2.54, col="black"):
    w = cols * pitch + 1.5
    d = rows * pitch + 1.5
    m.add(rbox(w, d, 2.5, cx, cy, top_z + 1.25, fillet=0.6), name, col)
    pins = []
    for r in range(rows):
        for c in range(cols):
            pins.append(cyl(0.45, 6.5, cx - (cols - 1) * pitch / 2 + c * pitch,
                            cy - (rows - 1) * pitch / 2 + r * pitch, top_z + 5.5, "Z"))
    m.add(mkcompound(pins), name + "_pins", "gold")


def add_uno(m, name, cx, cy, cz):
    """Arduino Uno form factor 68.6 x 53.4 mm; cz = board centre z."""
    top = add_pcb(m, name + "_pcb", 68.6, 53.4, cx, cy, cz, col="pcb_blue")
    add_chip(m, name + "_atmega328p", 9, 9, 1.8, cx + 8, cy - 2, top)
    m.add(rbox(16, 12, 10, cx - 26, cy + 14, top + 5, fillet=1.5), name + "_usb_b", "steel")
    m.add(cyl(4.5, 9, cx - 28, cy - 18, top + 4.5, "Z"), name + "_power_jack", "dark")
    add_header(m, name + "_headers_digital", cx + 2, cy + 23.5, top, 14)
    add_header(m, name + "_headers_analog", cx + 14, cy - 23.5, top, 8)
    m.add(mkcompound([rbox(4, 3, 2.4, cx - 24, cy - 8, top + 1.2, fillet=0.7),
                      cyl(1.4, 1.2, cx - 24, cy - 8, top + 3, "Z")]),
          name + "_reset_button", "red")
    m.add(mkcompound([box(2, 1.2, 0.8, cx - 12 + i * 5, cy + 18, top + 0.4)
                      for i in range(4)]), name + "_leds", "lime")
    return top


def add_lcd1602(m, name, cx, cy, cz, tilt_deg=0):
    """LCD1602 module 80 x 36 mm, screen 66 x 16 mm; cz = module centre z.
    Built flat (screen up), optionally tilted about X at its centre."""
    parts = []
    parts.append((rbox(80, 36, 2, 0, 0, 0, fillet=2), name + "_module", "pcb"))
    parts.append((rbox(72, 26, 5, 0, 0, 3.5, fillet=1.5), name + "_bezel", "dark"))
    parts.append((box(66, 16, 1.2, 0, 0, 6.2), name + "_screen", "screen"))
    parts.append((mkcompound([box(9, 2.2, 0.5, -24 + i * 12, 3.5, 6.9) for i in range(5)] +
                              [box(7, 2.2, 0.5, -20 + i * 12, -3.5, 6.9) for i in range(4)]),
                  name + "_screen_text_bars", "screen_dk"))
    parts.append((mkcompound([cyl(0.5, 5, -39 + i * 2.54, -14, -3, "Z") for i in range(8)]),
                  name + "_pins", "gold"))
    for shape, nm, col in parts:
        s = shape_of(shape)
        if tilt_deg:
            s = s.rotate(Vector(0, 0, 0), Vector(1, 0, 0), tilt_deg)
        m.add(s.translate(Vector(cx, cy, cz)), nm, col)


def add_fan(m, name, cx, cy, cz, size=60, axis="Z", col="graphite"):
    """Square axial fan, frame size x size x 25 mm, 7 blades, hub + ring.
    Built facing +Z then rotated for Y/X axes."""
    t = 25
    frame = rbox(size, size, t, 0, 0, 0, fillet=6)
    frame = frame.cut(cyl(size * 0.44, t + 6, 0, 0, 0, "Z"))
    hub = cyl(size * 0.19, t * 0.8, 0, 0, 0, "Z")
    blades = []
    for i in range(7):
        b = rbox(size * 0.30, size * 0.16, 2.2, size * 0.30, 0, 0, fillet=3)
        b = rotx(b, 28, cy=0, cz=0)
        blades.append(rotz(b, i * 360 / 7))
    ring = torus(size * 0.44, 1.6, 0, 0, t / 2, "Z")
    holes = mkcompound([cyl(2.2, t + 2, x, y, 0, "Z")
                        for x in (-size / 2 + 5, size / 2 - 5)
                        for y in (-size / 2 + 5, size / 2 - 5)])
    items = [(frame, name + "_frame", col), (hub, name + "_hub", "dark"),
             (mkcompound(blades), name + "_blades", "slate"),
             (ring, name + "_guard_ring", "steel_dk"),
             (holes, name + "_mount_holes_visual", "dark")]
    for shape, nm, c in items:
        s = shape_of(shape)
        if axis == "Y":
            s = s.rotate(Vector(0, 0, 0), Vector(1, 0, 0), 90)
        elif axis == "X":
            s = s.rotate(Vector(0, 0, 0), Vector(0, 1, 0), 90)
        m.add(s.translate(Vector(cx, cy, cz)), nm, c)


def add_motor42(m, name, cx, cy, cz, length=52, axis="X", cutaway=False):
    """42 mm diameter BLDC motor (42BLF03 class named in bldc-drive params;
    8 poles). Length and shaft are design choices. Axis along X by default,
    shaft exits +X. Returns shaft tip x (for axis X)."""
    items = []
    housing = cyl(21, length, 0, 0, 0, "X")
    if cutaway:
        housing = housing.cut(box(length + 4, 24, 24, 0, -14, 14))
    items.append((housing, name + "_housing", "graphite"))
    items.append((cyl(21.8, 6, -length / 2 + 3, 0, 0, "X"), name + "_rear_cap", "dark"))
    items.append((cyl(18, 5, length / 2 - 2.5, 0, 0, "X"), name + "_front_cap", "alu"))
    items.append((cyl(9, 6, length / 2 + 2, 0, 0, "X"), name + "_bearing_boss", "steel_dk"))
    items.append((cyl(2.5, 22, length / 2 + 11, 0, 0, "X"), name + "_shaft", "steel"))
    # stator teeth + copper windings visible at the front / cutaway
    teeth, coils = [], []
    for i in range(12):
        a = math.radians(i * 30)
        y, z = 15.5 * math.cos(a), 15.5 * math.sin(a)
        teeth.append(box(length * 0.62, 4.5, 4.5, 0, y, z))
        coils.append(box(length * 0.5, 5.6, 3.2, 0, 13.2 * math.cos(a), 13.2 * math.sin(a)))
    items.append((mkcompound(teeth), name + "_stator_teeth", "steel_dk"))
    items.append((mkcompound(coils), name + "_windings", "copper_coil"))
    # rotor with 8 magnet poles (4 pole pairs from params/motor.json)
    items.append((cyl(10.5, length * 0.6, 0, 0, 0, "X"), name + "_rotor_core", "slate"))
    mags = []
    for i in range(8):
        a = math.radians(i * 45)
        mags.append(box(length * 0.58, 6.5, 2.6, 0, 11.6 * math.cos(a), 11.6 * math.sin(a)))
    items.append((mkcompound(mags), name + "_rotor_magnets_8pole", "violet"))
    # hall sensor board + three phase leads at the rear
    items.append((rbox(3, 26, 18, -length / 2 - 3, 0, 0, fillet=2), name + "_hall_board", "pcb"))
    leads = []
    for i, dy in enumerate((-8, 0, 8)):
        leads.append(pipe([(-length / 2 - 4, dy, -4), (-length / 2 - 16, dy * 1.4, -10),
                           (-length / 2 - 26, dy * 1.6, -18)], 1.9))
    items.append((mkcompound(leads), name + "_phase_leads", "rubber"))
    for shape, nm, c in items:
        s = shape_of(shape)
        if axis == "Y":
            s = s.rotate(Vector(0, 0, 0), Vector(0, 0, 1), 90)
        elif axis == "Z":
            s = s.rotate(Vector(0, 0, 0), Vector(0, 1, 0), -90)
        m.add(s.translate(Vector(cx, cy, cz)), nm, c)
    return cx + length / 2 + 22


def add_haptic_unit(m, name, cx, cy, base_z, facing=1, handle_col="orange"):
    """One haptic joint unit: base, EC-i 40 class motor can (40 mm dia),
    6 mm coupling shaft, encoder disc, handle knob at 60 mm radius class.
    facing=+1 shaft points +X, -1 points -X. Design dimensions stated in
    MANIFEST; motor class and 6 mm shaft from joint-cad-fea README."""
    f = facing
    m.add(rbox(120, 84, 10, cx, cy, base_z + 5, fillet=8), name + "_base", "graphite")
    m.add(mkcompound([bolt(cx + dx, cy + dy, base_z + 10, "Z", 4.2, 5)
                      for dx in (-50, 50) for dy in (-33, 33)]), name + "_base_bolts", "steel")
    # upright bearing bracket
    up = rbox(16, 56, 78, cx - f * 6, cy, base_z + 49, fillet=6)
    up = up.cut(cyl(13, 30, cx - f * 6, cy, base_z + 72, "X"))
    m.add(up, name + "_bracket", "blue")
    m.add(cyl(13, 17, cx - f * 6, cy, base_z + 72, "X").cut(
        cyl(3.2, 24, cx - f * 6, cy, base_z + 72, "X")), name + "_bearing", "steel_dk")
    # motor can behind bracket
    m.add(cyl(20, 54, cx - f * 42, cy, base_z + 72, "X"), name + "_motor_ec_i_40_class", "dark")
    m.add(cyl(16, 6, cx - f * 72, cy, base_z + 72, "X"), name + "_motor_rear_cap", "alu")
    m.add(rbox(30, 2, 12, cx - f * 42, cy - 20.5, base_z + 72, fillet=2), name + "_motor_label", "label")
    # encoder disc + read head
    m.add(cyl(17, 3, cx - f * 18, cy, base_z + 72, "X"), name + "_encoder_disc", "violet")
    m.add(rbox(10, 12, 14, cx - f * 18, cy, base_z + 94, fillet=2), name + "_encoder_head", "dark")
    # 6 mm coupling shaft to handle arm + knob
    m.add(cyl(3, 64, cx + f * 26, cy, base_z + 72, "X"), name + "_shaft_6mm", "steel")
    m.add(cyl(11, 14, cx + f * 44, cy, base_z + 72, "X"), name + "_shaft_collar", "steel_dk")
    arm = rbox(10, 16, 76, cx + f * 56, cy, base_z + 72 + 26, fillet=4)
    m.add(arm, name + "_handle_arm", handle_col)
    m.add(cyl(13, 34, cx + f * 56, cy, base_z + 72 + 60, "X"), name + "_handle_knob", "rubber")
    m.add(cyl(14.5, 5, cx + f * 56, cy, base_z + 72 + 60, "X"), name + "_handle_ring", handle_col)
    # controller box beside base
    m.add(rbox(64, 44, 26, cx - f * 18, cy - 68, base_z + 13, fillet=5), name + "_controller_box", "slate")
    m.add(mkcompound([box(3, 2, 2, cx - f * 18 - 18 + i * 9, cy - 90.5, base_z + 20)
                      for i in range(5)]), name + "_controller_leds", "lime")
    m.add(pipe([(cx - f * 60, cy - 12, base_z + 56), (cx - f * 48, cy - 40, base_z + 34),
                (cx - f * 30, cy - 58, base_z + 26)], 3.0), name + "_motor_cable", "rubber")


def add_enclosure(m, name, w, d, h, cx, cy, base_z, col="graphite", lid_col=None):
    m.add(rbox(w, d, h, cx, cy, base_z + h / 2, fillet=min(8, h / 3)), name + "_enclosure", col)
    m.add(rbox(w - 8, d - 8, 4, cx, cy, base_z + h + 2, fillet=5), name + "_lid", lid_col or "slate")
    m.add(mkcompound([bolt(cx + dx, cy + dy, base_z + h + 4, "Z", 2.8, 4)
                      for dx in (-w / 2 + 10, w / 2 - 10) for dy in (-d / 2 + 10, d / 2 - 10)]),
          name + "_lid_screws", "steel")
    vents = [box(w * 0.5, 2, 3, cx, cy - d / 2 - 0.5, base_z + 10 + i * 7)
             for i in range(max(2, int(h // 12)))]
    m.add(mkcompound(vents), name + "_vents", "dark")
    return base_z + h + 4


def add_screen_panel(m, name, w, h, cx, cy, cz, tilt_deg=-18, frame_col="dark"):
    """Tilted display panel facing -Y. cz = panel centre height."""
    parts = [(rbox(w, 6, h, 0, 0, 0, fillet=4), name + "_frame", frame_col),
             (box(w - 12, 1.6, h - 12, 0, -3.4, 0), name + "_screen", "screen"),
             (mkcompound([box(w * 0.55, 0.8, 4, -w * 0.14, -4.4, h * 0.28 - i * h * 0.16)
                          for i in range(4)]), name + "_screen_rows", "screen_dk"),
             (box(w * 0.22, 0.8, h * 0.3, w * 0.3, -4.4, h * 0.12), name + "_screen_chart", "teal")]
    for shape, nm, c in parts:
        s = shape_of(shape).rotate(Vector(0, 0, 0), Vector(1, 0, 0), tilt_deg)
        m.add(s.translate(Vector(cx, cy, cz)), nm, c)


# --------------------------------------------------------------------------
# 1-4. Rebuilt from vendored build_models.py (portfolio v2 CAD), renamed
# to website slugs.
# --------------------------------------------------------------------------

def build_existing(slug):
    fn = {"imu-robotic-arm": (build_arm, "imu-arm"),
          "joint-cad-fea": (build_haptic, "haptic-joint"),
          "bldc-driver-board": (build_board, "bldc-driver-board"),
          "motor-test-rig": (build_rig, "motor-test-rig")}[slug]
    model = fn[0]()
    alias = fn[1]
    if alias != slug:
        shutil.move(os.path.join(MODELS, alias + ".glb"), os.path.join(MODELS, slug + ".glb"))
        shutil.move(os.path.join(STEP_DIR, alias + ".step"), os.path.join(STEP_DIR, slug + ".step"))
    bb = None
    for sh, _n, _c in model.parts:
        b = sh.BoundingBox()
        cur = [b.xmin, b.ymin, b.zmin, b.xmax, b.ymax, b.zmax]
        bb = cur if bb is None else [min(a, c) for a, c in zip(bb[:3], cur[:3])] + \
            [max(a, c) for a, c in zip(bb[3:], cur[3:])]
    return {"slug": slug, "parts": [n for _s, n, _c in model.parts],
            "bbox_mm": [round(v, 2) for v in bb],
            "extents_mm": [round(bb[i + 3] - bb[i], 2) for i in range(3)]}


# --------------------------------------------------------------------------
# New models
# --------------------------------------------------------------------------

def build_bldc_drive():
    """42BLF03-class 24 V motor (params/motor.json: 8 poles, halls) with
    cutaway housing showing stator, windings, 8-pole rotor, plus the FOC
    inverter board the firmware drives: six MOSFETs, gate driver, shunts,
    MCU, DC bus caps. Board size is a design choice."""
    m = M("bldc-drive")
    m.add(rbox(240, 150, 10, 0, 0, 5, fillet=10), "base_plate", "graphite")
    m.add(mkcompound([bolt(x, y, 10, "Z", 5, 6) for x in (-106, 106) for y in (-61, 61)]),
          "base_bolts", "steel")
    # motor on a cradle, axis X, cutaway toward viewer
    m.add(rbox(56, 44, 34, -52, 18, 27, fillet=6), "motor_cradle", "orange")
    m.add(torus(22.5, 3.2, -66, 18, 62, "X"), "motor_clamp_ring_a", "orange_dk")
    m.add(torus(22.5, 3.2, -38, 18, 62, "X"), "motor_clamp_ring_b", "orange_dk")
    add_motor42(m, "motor_42blf03_class", -52, 18, 62, length=56, cutaway=True)
    # shaft coupling + encoder disc at shaft tip
    m.add(cyl(10, 16, 8, 18, 62, "X"), "shaft_coupling", "alu")
    m.add(cyl(16, 3, 20, 18, 62, "X"), "encoder_disc", "violet")
    m.add(rbox(26, 10, 40, 20, 18, 30, fillet=4), "encoder_bracket", "blue")
    # inverter board (design 110 x 80) on standoffs, front right
    m.add(mkcompound([cyl(3.5, 10, x, y, 15, "Z") for x in (28, 104) for y in (-52, 8)]),
          "board_standoffs", "steel")
    top = add_pcb(m, "inverter_pcb", 110, 80, 66, -22, 21, col="pcb")
    for i, x in enumerate((38, 56, 74)):
        for j, y in enumerate((-2, -20)):
            add_chip(m, "mosfet_q%d" % (i * 2 + j + 1), 10, 12, 4.6, x, y, top, pins=False)
            m.add(box(8, 6, 0.8, x, y + 9, top + 0.5), "mosfet_q%d_tab" % (i * 2 + j + 1), "steel")
    add_chip(m, "gate_driver", 12, 12, 1.8, 96, -8, top)
    add_chip(m, "mcu", 10, 10, 1.6, 96, -36, top)
    m.add(mkcompound([rbox(7, 3.4, 1.6, x, -34, top + 0.8, fillet=0.6) for x in (42, 58)]),
          "current_shunts", "steel")
    m.add(mkcompound([cyl(6, 15, x, 8, top + 7.5, "Z") for x in (34, 52, 70)]),
          "dc_bus_capacitors", "blue_dk")
    m.add(rbox(14, 20, 12, 24, -40, top + 6, fillet=3), "dc_input_xt60_class", "gold")
    add_header(m, "hall_header", 66, -52, top, 6)
    add_header(m, "phase_terminal", 92, 8, top, 3, pitch=5)
    # three phase cables board -> motor
    for i, (col, dy) in enumerate((("red", -6), ("amber", 0), ("sky", 6))):
        m.add(pipe([(88, 10, 30), (60, 26 + dy, 34), (10, 34 + dy, 44), (-28, 30 + dy, 52)],
                   2.4), "phase_cable_%d" % (i + 1), col)
    m.add(pipe([(66, -50, 28), (30, -34, 26), (-20, -6, 34), (-78, 2, 48)], 2.0),
          "hall_cable", "rubber")
    return m.done()


def build_tandem_sim():
    """Two haptic joint units facing each other across a bench, linked by
    controller boxes and a network cable: the two-process UDP pair as a
    designed bench system. Motor class / 6 mm shaft from joint README;
    bench dimensions are design choices."""
    m = M("tandem-sim")
    m.add(rbox(430, 230, 12, 0, 0, 6, fillet=12), "bench_plate", "graphite")
    m.add(mkcompound([box(390, 5, 1.4, 0, y, 12.5) for y in (-92, 92)]), "bench_rails", "dark")
    add_haptic_unit(m, "leader", -128, 34, 12, facing=1, handle_col="orange")
    add_haptic_unit(m, "follower", 128, 34, 12, facing=-1, handle_col="teal")
    # network switch + link cable between controllers (the UDP socket)
    m.add(rbox(92, 52, 26, 0, -72, 25, fillet=5), "network_switch", "dark")
    m.add(mkcompound([box(10, 3, 8, -32 + i * 16, -99, 28) for i in range(5)]),
          "switch_ports", "slate")
    m.add(mkcompound([box(2.4, 1.4, 2.4, -32 + i * 16, -99.5, 36) for i in range(5)]),
          "switch_leds", "lime")
    m.add(pipe([(-110, -86, 30), (-70, -104, 24), (-34, -100, 28)], 2.6), "link_cable_leader", "sky")
    m.add(pipe([(110, -86, 30), (70, -104, 24), (34, -100, 28)], 2.6), "link_cable_follower", "sky")
    # delay / passivity control panel between the units
    m.add(rbox(86, 14, 54, 0, 78, 39, fillet=5), "link_panel", "slate")
    m.add(box(66, 2, 30, 0, 70.5, 46), "link_panel_screen", "screen")
    m.add(mkcompound([cyl(6, 8, x, 69, 24, "Y") for x in (-24, 0, 24)]), "link_panel_knobs", "dark")
    # v4 detail: bench T-slots, panel graph, estop, supplies, cable clips
    m.add(mkcompound([box(380, 3, 1.2, 0, y, 12.4) for y in (-60, 0, 60)]), "bench_t_slots", "dark")
    m.add(mkcompound([box(5, 1.2, 4 + (j % 4) * 4, -27 + j * 9, 69.2, 40) for j in range(7)]), "link_panel_graph_bars", "lime")
    m.add(cyl(9, 6, 34, 69, 24, "Y"), "link_panel_estop_collar", "amber")
    m.add(cyl(7, 7, 34, 67, 24, "Y"), "link_panel_estop", "red")
    for sx, nm in ((-168, "leader"), (168, "follower")):
        m.add(rbox(54, 40, 30, sx, -78, 27, fillet=4), nm + "_power_supply", "slate")
        m.add(mkcompound([box(44, 2, 3, sx, -99, 20 + k * 6) for k in range(4)]), nm + "_supply_vents", "dark")
        m.add(cyl(4, 4, sx + 16, -99, 36, "Y"), nm + "_supply_led", "lime")
        m.add(pipe([(sx, -58, 30), (sx * 0.72, -52, 26), (sx * 0.6, -60, 30)], 2.4), nm + "_supply_cable", "rubber")
    m.add(mkcompound([box(10, 6, 4, x, -104, 15) for x in (-80, -40, 40, 80)]), "link_cable_clips", "dark")
    m.add(mkcompound([box(30, 1.6, 8, x, -114.2, 8) for x in (-128, 128)]), "unit_name_plates", "label")
    m.add(mkcompound([box(4, 2, 4, x, 70, 64) for x in (-24, 0, 24)]), "link_panel_leds", "amber")
    return m.done()


def build_plc_can():
    """Bench panel from docs/bom.md: three Pico 2 nodes (PLC, drive, IO),
    three MCP2515+TJA1050 CAN modules, twisted-pair bus trunk, two 120 ohm
    terminators, 22 mm emergency stop, USB-CAN adapter. No motor or power
    stage, matching the BOM scope."""
    m = M("plc-can-motor-rig")
    m.add(rbox(340, 230, 10, 0, 0, 5, fillet=10), "bench_panel", "slate")
    m.add(mkcompound([bolt(x, y, 10, "Z", 5, 6) for x in (-154, 154) for y in (-99, 99)]),
          "panel_bolts", "steel")

    def pico(name, cx, cy):
        top = add_pcb(m, name + "_pico2", 51, 21, cx, cy, 16, col="pcb")
        add_chip(m, name + "_rp2350", 7, 7, 1, cx - 4, cy, top, pins=False)
        m.add(rbox(9, 7.5, 3.2, cx - 21, cy, top + 1.6, fillet=1), name + "_usb_c", "steel")
        add_header(m, name + "_pins_left", cx, cy + 8.2, top, 20, pitch=2.54)
        add_header(m, name + "_pins_right", cx, cy - 8.2, top, 20, pitch=2.54)
        m.add(box(3, 1.6, 0.9, cx + 16, cy, top + 0.5), name + "_led", "lime")

    def can_module(name, cx, cy):
        top = add_pcb(m, name + "_mcp2515_module", 44, 28, cx, cy, 16, col="pcb_blue")
        add_chip(m, name + "_mcp2515", 10, 10, 1.6, cx - 8, cy, top)
        add_chip(m, name + "_tja1050", 6, 5, 1.6, cx + 8, cy + 5, top)
        m.add(cyl(4, 8, cx + 6, cy - 8, top + 4, "Z"), name + "_oscillator_can", "alu")
        m.add(rbox(10, 12, 10, cx + 18, cy, top + 5, fillet=1.5), name + "_bus_terminal", "teal")
        m.add(mkcompound([cyl(1.6, 1.4, cx + 18, cy + dy, top + 10.5, "Z") for dy in (-3.5, 3.5)]),
              name + "_terminal_screws", "steel")

    rows = [("plc_node", 74), ("drive_node", 8), ("io_node", -58)]
    for name, y in rows:
        m.add(rbox(150, 56, 6, -72, y, 13, fillet=5), name + "_carrier", "cream")
        pico(name, -108, y)
        can_module(name, -34, y)
        m.add(pipe([(-80, y - 6, 22), (-62, y - 8, 24), (-54, y - 4, 22)], 1.5),
              name + "_spi_wiring", "amber")
    # CAN bus trunk: twisted pair running past all three modules
    for i, (col, dy) in enumerate((("red", -3), ("dark", 3))):
        pts = [(2, 96 + dy, 26)]
        for y in (74, 40, 8, -24, -58):
            pts.append((8 + (6 if y % 32 == 8 else -2), y + dy, 26))
        pts.append((2, -88 + dy, 26))
        m.add(pipe(pts, 1.9), "can_bus_wire_%s" % ("h" if i == 0 else "l"), col)
    for name, y in rows:
        m.add(pipe([(-8, y, 24), (0, y, 26), (6, y, 26)], 1.7), name + "_bus_stub", "rubber")
    # two 120 ohm terminators at the bus ends (axial resistors)
    for i, y in enumerate((98, -90)):
        m.add(cyl(2.6, 12, 20, y, 26, "X"), "terminator_120ohm_%d" % (i + 1), "amber")
        m.add(mkcompound([box(1.6, 5.4, 5.4, 16 + j * 4, y, 26) for j in range(3)]),
              "terminator_%d_bands" % (i + 1), "red_dk")
        m.add(pipe([(8, y - (4 if y > 0 else -4), 26), (14, y, 26)], 1.2),
              "terminator_%d_lead" % (i + 1), "steel")
    # 22 mm emergency stop on the IO side (BOM: any 22 mm NC)
    m.add(rbox(64, 64, 30, 92, -58, 25, fillet=7), "estop_enclosure", "gold")
    m.add(cyl(19, 6, 92, -58, 43, "Z"), "estop_collar_22mm_mount", "dark")
    m.add(cyl(17, 12, 92, -58, 51, "Z"), "estop_mushroom", "red")
    m.add(cyl(13, 4, 92, -58, 59, "Z"), "estop_mushroom_top", "red_dk")
    m.add(pipe([(64, -58, 22), (30, -58, 24), (10, -58, 26)], 2.2), "estop_cable", "rubber")
    # USB-CAN adapter + status beacon + labels plates
    m.add(rbox(70, 36, 20, 96, 66, 20, fillet=5), "usb_can_adapter", "dark")
    m.add(rbox(16, 12, 8, 62, 66, 20, fillet=2), "usb_can_connector", "steel")
    m.add(pipe([(84, 48, 22), (50, 30, 24), (12, 40, 26)], 2.0), "usb_can_bus_lead", "sky")
    m.add(cyl(9, 26, 140, -88, 23, "Z"), "status_beacon_base", "dark")
    m.add(cyl(8, 16, 140, -88, 44, "Z"), "status_beacon_lens", "lime")
    for name, y in rows:
        m.add(rbox(56, 12, 1.6, -108, y - 24, 11, fillet=2), name + "_label_plate", "label")
    return m.done()


def build_fpga():
    """iCE40 UP5K bridge board (iCEBreaker class target from README):
    UP5K package, FT2232H USB interface, 12 MHz oscillator, PMOD headers,
    UART/SPI header pins, status LEDs. Board outline is a design choice."""
    m = M("fpga-uart-spi")
    m.add(rbox(180, 175, 8, 0, 12, 4, fillet=10), "bench_mat", "slate")
    m.add(mkcompound([cyl(4, 8, x, y, 12, "Z") for x in (-48, 48) for y in (-30, 30)]),
          "board_standoffs", "steel")
    top = add_pcb(m, "up5k_board", 110, 76, 0, 0, 17, col="pcb_blue")
    add_chip(m, "ice40_up5k", 12, 12, 1.4, -6, 6, top)
    m.add(box(8, 8, 0.6, -6, 6, top + 1.7), "ice40_up5k_marking", "slate")
    add_chip(m, "ft2232h_usb", 10, 10, 1.4, -34, 18, top)
    m.add(rbox(9, 7.5, 3.4, -50, 18, top + 1.7, fillet=1.2), "usb_c_port", "steel")
    m.add(rbox(5, 3.2, 1.4, 12, 20, top + 0.7, fillet=0.8), "oscillator_12mhz", "alu")
    add_chip(m, "spi_flash", 6, 5, 1.4, 14, 2, top)
    add_chip(m, "regulator_3v3", 5, 5, 1.6, -36, -6, top)
    m.add(mkcompound([cyl(3.4, 7, x, -22, top + 3.5, "Z") for x in (-42, -32)]),
          "supply_capacitors", "blue_dk")
    # PMOD headers (2x6) on the right edge, UART/SPI breakout along bottom
    add_header(m, "pmod_a", 42, 18, top, 6, rows=2)
    add_header(m, "pmod_b", 42, -12, top, 6, rows=2)
    add_header(m, "uart_spi_breakout", -8, -32, top, 10)
    m.add(mkcompound([box(2.2, 1.4, 1, -24 + i * 7, -18, top + 0.5) for i in range(6)]),
          "status_leds", "lime")
    m.add(mkcompound([rbox(4.5, 3.4, 2.4, x, 30, top + 1.2, fillet=0.8) for x in (-20, -8, 4)]),
          "user_buttons", "dark")
    # logic analyser probe clip + leads to breakout (bring-up bench)
    m.add(rbox(34, 16, 10, -52, -40, 13, fillet=3), "logic_analyser_pod", "violet")
    for i, col in enumerate(("red", "amber", "sky", "lime")):
        m.add(pipe([(-38 + i * 4, -36, 18), (-26 + i * 5, -38, 22), (-16 + i * 5, -32, 24)],
                   1.1), "probe_lead_%d" % (i + 1), col)
    # second board as SPI master host (README host sketch) at back
    top2 = add_pcb(m, "spi_master_board", 64, 44, 34, 62, 17, col="pcb")
    add_chip(m, "spi_master_mcu", 9, 9, 1.6, 34, 62, top2)
    add_header(m, "spi_master_header", 34, 44, top2, 6)
    m.add(pipe([(20, 46, 24), (4, 30, 28), (-4, -24, 26)], 1.6), "spi_link_cable", "amber")
    m.add(pipe([(30, 46, 24), (14, 28, 28), (4, -24, 26)], 1.6), "uart_link_cable", "sky")
    return m.done(tol=0.0004, ang=0.4)


def build_rtos():
    """Thermal plant device the three FreeRTOS tasks regulate: finned
    heatsink plant with workload heater, 60 mm fan, controller board,
    LCD, temperature sensor probe. Plant/fan sizes are design choices;
    task structure is represented by the controller + display + watchdog
    beacon, not by abstract blocks."""
    m = M("rtos-task-scheduler")
    m.add(rbox(260, 170, 10, 0, 0, 5, fillet=10), "base_plate", "graphite")
    # heatsink plant: base block + fins
    m.add(rbox(110, 90, 14, -52, 16, 17, fillet=4), "heatsink_base", "alu")
    fins = [box(104, 3, 44, -52, -22 + i * 9.5, 46) for i in range(9)]
    m.add(mkcompound(fins), "heatsink_fins", "steel_dk")
    m.add(rbox(70, 54, 8, -52, 16, 72, fillet=3), "heater_plate", "copper")
    m.add(mkcompound([box(58, 4, 3, -52, -4 + i * 10, 77.5) for i in range(5)]),
          "heater_traces", "red_dk")
    m.add(cyl(4, 30, -14, 16, 60, "X"), "temperature_sensor_probe", "steel")
    m.add(rbox(16, 14, 12, 6, 16, 60, fillet=3), "sensor_head", "dark")
    # fan blowing across fins
    m.add(rbox(14, 76, 76, 34, 16, 48, fillet=5), "fan_mount_wall", "slate")
    add_fan(m, "cooling_fan_60mm", 48, 16, 48, size=60, axis="X")
    m.add(mkcompound([bolt(56, 16 + dy, 48 + dz, "X", 2.6, 4)
                      for dy in (-25, 25) for dz in (-25, 25)]), "fan_screws", "steel")
    # controller board (STM32 target class) front right
    top = add_pcb(m, "controller_pcb", 92, 64, 62, -48, 16, col="pcb_blue")
    add_chip(m, "controller_mcu", 12, 12, 1.6, 48, -48, top)
    add_chip(m, "fan_driver", 8, 6, 2, 76, -36, top)
    add_header(m, "controller_headers", 62, -74, top, 12)
    m.add(mkcompound([box(2.4, 1.6, 1, 34 + i * 8, -66, top + 0.5) for i in range(4)]),
          "task_leds", "lime")
    # LCD on posts + watchdog beacon
    m.add(mkcompound([cyl(3, 34, x, -66, 27, "Z") for x in (-96, -28)]), "lcd_posts", "steel")
    add_lcd1602(m, "lcd", -62, -62, 52, tilt_deg=-24)
    m.add(cyl(8, 10, 104, 52, 15, "Z"), "watchdog_beacon_base", "dark")
    m.add(sphere(9, 104, 52, 29), "watchdog_beacon_dome", "amber")
    # wiring
    m.add(pipe([(48, -30, 22), (40, -8, 30), (44, 2, 40)], 2.0), "fan_power_cable", "red")
    m.add(pipe([(14, 16, 58), (34, -16, 34), (48, -38, 22)], 1.7), "sensor_cable", "sky")
    m.add(pipe([(-52, -34, 66), (-30, -52, 40), (30, -56, 22)], 2.0), "heater_cable", "rubber")
    m.add(pipe([(-62, -58, 44), (-40, -70, 26), (28, -66, 20)], 1.6), "lcd_cable", "violet")
    return m.done()


def build_tandem_control():
    """The joint plant the cascade controls (EC-i 40 class motor, 6 mm
    shaft, handle, encoder) beside a designed control cabinet whose three
    slotted module cards stand for the position, velocity and current
    loops. Cabinet is a design representation of the software cascade;
    plant dims follow the joint README class values."""
    m = M("tandem-control-model")
    m.add(rbox(360, 210, 12, 0, 0, 6, fillet=12), "bench_plate", "graphite")
    add_haptic_unit(m, "joint_plant", -88, 30, 12, facing=1, handle_col="orange")
    # control cabinet with three loop module cards
    cx, cy = 108, 6
    top = add_enclosure(m, "cascade_cabinet", 130, 150, 96, cx, cy, 12, col="slate", lid_col="graphite")
    loops = [("position_loop", "sky"), ("velocity_loop", "teal"), ("current_loop", "amber")]
    for i, (name, col) in enumerate(loops):
        y = cy + 44 - i * 44
        m.add(rbox(104, 34, 58, cx, y, 12 + 96 + 33, fillet=5), name + "_module", col)
        m.add(box(76, 2, 30, cx - 6, y - 17.5, 12 + 96 + 40), name + "_faceplate", "dark")
        m.add(mkcompound([box(9, 1.2, 4, cx - 34 + j * 16, y - 18.6, 12 + 96 + 46)
                          for j in range(4)]), name + "_readout_bars", "screen")
        m.add(cyl(7, 8, cx + 38, y - 19, 12 + 96 + 28, "Y"), name + "_gain_knob", "dark")
        m.add(mkcompound([box(3, 2, 3, cx + 24 + j * 10, y - 18, 12 + 96 + 52)
                          for j in range(3)]), name + "_leds", "lime")
    # dq plant module + feedback cables to joint
    m.add(rbox(104, 34, 40, cx, cy - 58, 12 + 96 + 24, fillet=5), "dq_plant_module", "violet")
    m.add(box(76, 2, 20, cx - 6, cy - 75.5, 12 + 96 + 28), "dq_plant_faceplate", "dark")
    for i, col in enumerate(("red", "amber", "sky")):
        m.add(pipe([(cx - 66, cy + 40 - i * 36, 70), (20, 66 - i * 18, 52),
                    (-52, 52 - i * 10, 44)], 2.2), "drive_cable_%d" % (i + 1), col)
    # v4 detail: heatsinks, terminal block, fan grill, tower light, T-slots
    for i, (name, col) in enumerate(loops):
        y = cy + 44 - i * 44
        m.add(mkcompound([box(3, 26, 34, cx + 30 + k * 6, y, 12 + 96 + 36) for k in range(4)]), name + "_heatsink_fins", "alu")
        m.add(mkcompound([box(6, 4, 10, cx - 44 + k * 11, y - 18, 12 + 96 + 16) for k in range(6)]), name + "_terminal_block", "dark")
    m.add(mkcompound([box(3, 24, 26, cx + 30 + k * 6, cy - 58, 12 + 96 + 28) for k in range(4)]), "dq_plant_heatsink_fins", "alu")
    m.add(torus(26, 2.2, cx, cy - 76, 58, "Y"), "cabinet_fan_grill_ring", "dark")
    m.add(mkcompound([box(48, 1.6, 2.4, cx, cy - 76, 58 + k * 11) for k in (-2, -1, 0, 1, 2)]), "cabinet_fan_grill_bars", "dark")
    m.add(cyl(3, 26, cx + 52, cy + 62, 12 + 96 + 13, "Z"), "status_tower_pole", "steel_dk")
    for k, col in enumerate(("lime", "amber", "red")):
        m.add(cyl(7, 9.5, cx + 52, cy + 62, 12 + 96 + 31.5 + k * 10, "Z"), "status_tower_" + col, col)
    m.add(mkcompound([box(320, 3, 1.2, 0, y, 12.4) for y in (-84, 84)]), "bench_t_slots", "dark")
    m.add(mkcompound([cyl(5, 8, cx - 40 + k * 20, cy - 74, 22, "Y") for k in range(5)]), "cable_glands", "rubber")
    m.add(pipe([(cx - 66, cy - 58, 60), (10, -30, 40), (-70, -38, 34)], 2.0),
          "encoder_feedback_cable", "rubber")
    return m.done()


def build_predictive():
    """Machine-tool spindle head with the telemetry the model reads:
    air and process temperature probes, spindle speed pickup, torque
    transducer ring, tool holder, warning beacon, telemetry gateway.
    Machine dimensions are design choices; sensor set follows README."""
    m = M("predictive-maintenance-ml")
    m.add(rbox(300, 200, 14, 0, 0, 7, fillet=10), "machine_bed", "slate")
    m.add(mkcompound([box(270, 6, 3, 0, y, 15) for y in (-60, 0, 60)]), "bed_t_slots", "dark")
    # column + spindle head
    m.add(rbox(84, 90, 190, -96, 30, 109, fillet=10), "machine_column", "graphite")
    m.add(rbox(150, 84, 76, -28, 24, 188, fillet=10), "spindle_head", "blue")
    m.add(rbox(120, 60, 10, -28, 24, 231, fillet=5), "spindle_head_cover", "blue_dk")
    m.add(cyl(30, 54, 18, 24, 138, "Z"), "spindle_housing", "alu")
    m.add(cyl(22, 20, 18, 24, 104, "Z"), "torque_transducer_ring", "violet")
    m.add(cone(16, 9, 30, 18, 24, 80, "Z"), "tool_holder", "steel_dk")
    m.add(cyl(4, 34, 18, 24, 48, "Z"), "cutting_tool", "steel")
    m.add(cone(4, 0.8, 10, 18, 24, 26, "Z"), "tool_tip", "dark")
    # workpiece + vice on bed
    m.add(rbox(90, 64, 22, 18, 24, 25, fillet=3), "vice_body", "teal")
    m.add(rbox(64, 40, 18, 18, 24, 45, fillet=2), "workpiece", "alu")
    # sensors: process temp probe on housing, air temp probe on column,
    # speed pickup, vibration sensor block
    m.add(cyl(3.5, 34, 48, 24, 150, "X"), "process_temperature_probe", "red")
    m.add(rbox(14, 14, 16, 68, 24, 150, fillet=3), "process_probe_head", "dark")
    m.add(cyl(3, 30, -96, -28, 170, "Y"), "air_temperature_probe", "sky")
    m.add(sphere(6, -96, -46, 170), "air_probe_tip", "sky")
    m.add(rbox(18, 12, 22, 52, 52, 118, fillet=3), "speed_pickup", "dark")
    m.add(rbox(26, 26, 18, -28, -24, 196, fillet=4), "vibration_sensor", "amber")
    m.add(cyl(6, 10, -28, -24, 210, "Z"), "vibration_sensor_stud", "steel")
    # telemetry gateway + beacon + panel
    top = add_enclosure(m, "telemetry_gateway", 96, 70, 44, 96, -52, 14, col="dark", lid_col="slate")
    m.add(cyl(2.2, 56, 128, -72, top + 26, "Z"), "gateway_antenna", "dark")
    m.add(sphere(4, 128, -72, top + 56), "gateway_antenna_tip", "red")
    m.add(mkcompound([box(3, 2, 3, 68 + i * 11, -88, 42) for i in range(5)]),
          "gateway_leds", "lime")
    m.add(cyl(10, 12, -96, 30, 210, "Z"), "alarm_beacon_base", "dark")
    m.add(cyl(9, 24, -96, 30, 228, "Z"), "alarm_beacon_lens", "amber")
    add_screen_panel(m, "operator_panel", 92, 64, 104, 44, 96, tilt_deg=-16)
    m.add(rbox(16, 16, 62, 104, 58, 45, fillet=4), "operator_panel_post", "graphite")
    # sensor cables to gateway
    m.add(pipe([(68, 24, 146), (92, -6, 110), (96, -30, 66)], 1.9), "process_temp_cable", "red")
    m.add(pipe([(52, 52, 110), (86, 20, 84), (100, -24, 64)], 1.9), "speed_cable", "sky")
    m.add(pipe([(-28, -30, 190), (30, -52, 130), (76, -52, 66)], 1.9), "vibration_cable", "amber")
    m.add(pipe([(40, 24, 104), (80, 2, 80), (92, -28, 62)], 1.9), "torque_cable", "violet")
    return m.done()


def build_dc_circuit():
    """Wheatstone bridge bench board from examples/wheatstone_bridge.cir:
    5 V source, R1 220, R2 1k, R3 1k, R4 2k2, R5 330 ohm axial resistors
    in bridge layout, node probe points 0-3, bench supply. Board and
    supply dimensions are design choices."""
    m = M("dc-circuit-analyzer")
    m.add(rbox(280, 190, 10, 0, 0, 5, fillet=10), "bench_plate", "slate")
    top = add_pcb(m, "bridge_board", 170, 130, -34, 0, 18, col="pcb")
    m.add(mkcompound([cyl(4, 8, x, y, 14, "Z") for x in (-106, 38) for y in (-52, 52)]),
          "board_standoffs", "steel")

    def axial_resistor(name, cx, cy, angle_deg, band_col):
        body = cyl(4.2, 22, 0, 0, 0, "X")
        bands = mkcompound([cyl(4.45, 2.2, dx, 0, 0, "X") for dx in (-6, -2, 2, 7)])
        leads = mkcompound([cyl(0.8, 14, -18, 0, 0, "X"), cyl(0.8, 14, 18, 0, 0, "X")])
        for shape, suffix, col in ((body, "_body", "cream"), (bands, "_bands", band_col),
                                   (leads, "_leads", "steel")):
            s = rotz(shape, angle_deg).translate(Vector(cx, cy, top + 7))
            m.add(s, name + suffix, col)

    # bridge diamond: node1 top, node2 left-mid, node3 right-mid, node0 bottom
    axial_resistor("r1_220ohm", -72, 34, -38, "red")
    axial_resistor("r2_1kohm", -72, -34, 38, "amber")
    axial_resistor("r3_1kohm", 4, 34, 38, "amber")
    axial_resistor("r4_2k2ohm", 4, -34, -38, "violet")
    axial_resistor("r5_330ohm", -34, 0, 0, "sky")
    # copper node traces (diamond outline + cross link)
    traces = []
    for (x1, y1, x2, y2) in ((-34, 56, -86, 0), (-86, 0, -34, -56), (-34, 56, 18, 0),
                             (18, 0, -34, -56), (-86, 0, 18, 0)):
        traces.append(rod((x1, y1, top + 0.6), (x2, y2, top + 0.6), 1.5))
    m.add(mkcompound(traces), "node_traces", "copper")
    # node probe points 0..3 with coloured rings
    for i, (x, y, col) in enumerate(((-34, -56, "dark"), (-34, 56, "red"),
                                     (-86, 0, "sky"), (18, 0, "lime"))):
        m.add(cyl(5, 9, x, y, top + 4.5, "Z"), "node_%d_probe_post" % i, "steel")
        m.add(torus(5.4, 1.5, x, y, top + 8, "Z"), "node_%d_ring" % i, col)
    # bench supply (5 V source V1) + leads
    add_enclosure(m, "bench_supply_5v", 84, 110, 64, 96, 0, 10, col="graphite", lid_col="slate")
    m.add(box(58, 2, 30, 96, -56, 52), "supply_display", "screen")
    m.add(mkcompound([box(8, 1, 6, 78 + i * 14, -57.2, 52) for i in range(3)]),
          "supply_display_digits", "screen_dk")
    m.add(cyl(9, 10, 76, -58, 26, "Y"), "supply_voltage_knob", "dark")
    m.add(cyl(6, 12, 104, -58, 26, "Y"), "supply_terminal_positive", "red")
    m.add(cyl(6, 12, 122, -58, 26, "Y"), "supply_terminal_negative", "dark")
    m.add(pipe([(104, -62, 26), (40, -78, 20), (-30, -66, 24), (-34, -58, 28)], 2.2),
          "supply_lead_positive", "red")
    m.add(pipe([(122, -62, 26), (60, -86, 18), (-60, -80, 20), (-40, -58, 26)], 2.2),
          "supply_lead_negative", "dark")
    # multimeter probe resting on node 2
    m.add(pipe([(-86, 0, 34), (-110, 30, 44), (-128, 62, 30)], 2.0), "probe_lead", "amber")
    m.add(cone(3.4, 1.2, 22, -86, 4, 40, "Y"), "probe_tip", "steel")
    return m.done(tol=0.0012, ang=0.6)


def build_parallax():
    """Daily brief as a designed reading stand: layered front pages fanned
    around a central brief on a desk stand with binder rings and a small
    display. Design representation of the publication, stated as such."""
    m = M("parallax-research")
    m.add(rbox(300, 210, 12, 0, 0, 6, fillet=12), "desk_base", "graphite")
    m.add(rbox(210, 16, 14, 0, 62, 19, fillet=5), "stand_foot", "slate")
    # tilted reading board
    board = rbox(220, 8, 160, 0, 0, 0, fillet=6)
    board = board.rotate(Vector(0, 0, 0), Vector(1, 0, 0), -20).translate(Vector(0, 34, 92))
    m.add(board, "reading_board", "dark")
    m.add(mkcompound([rod((-88, 58, 14), (-88, 40, 66), 5), rod((88, 58, 14), (88, 40, 66), 5)]),
          "stand_legs", "steel_dk")
    # layered front pages fanned on the board (same facts, shifted views)
    for i, (dx, dz, col) in enumerate(((-26, -8, "cream"), (-13, 2, "paper"), (0, 12, "label"))):
        page = rbox(150, 2.2, 196, 0, 0, 0, fillet=3)
        page = page.rotate(Vector(0, 0, 0), Vector(1, 0, 0), -20)
        page = page.translate(Vector(dx, 22 - i * 5, 104 + dz))
        m.add(page, "front_page_layer_%d" % (i + 1), col)
    # masthead + column bars on the top page (page centre 0,12,116,
    # tilted -20 deg; local z runs up the page, local -y is the front face)
    def on_page(shape):
        s = shape_of(shape).rotate(Vector(0, 0, 0), Vector(1, 0, 0), -20)
        return s.translate(Vector(0, 12, 116))
    m.add(on_page(box(118, 1.2, 20, 0, -2, 78)), "masthead_bar", "ink")
    m.add(on_page(box(70, 1.4, 9, -22, -2.8, 78)), "masthead_title_bar", "paper")
    cols = []
    for cx in (-52, -20, 12, 44):
        for j in range(7):
            cols.append(box(24, 1.0, 3.2, cx, -2, 48 - j * 13))
    m.add(on_page(mkcompound(cols)), "article_column_bars", "slate")
    m.add(on_page(box(52, 1.2, 30, 40, -2.4, 58)), "chart_block", "teal")
    m.add(on_page(mkcompound([box(6, 1.4, h, 22 + j * 11, -3.2, 45 + h / 2)
                              for j, h in enumerate((10, 18, 13, 22))])),
          "chart_bars", "amber")
    # binder rings along the bottom edge + archive stack beside stand
    rings = []
    for x in (-70, -35, 0, 35, 70):
        rings.append(torus(9, 1.8, x, 2, 26, "X"))
    m.add(mkcompound(rings), "binder_rings", "steel")
    for i in range(5):
        m.add(rbox(120, 160, 7, -92 + (i % 2) * 4, -42, 16 + i * 7.5, fillet=3),
              "archive_issue_%d" % (i + 1), "paper" if i % 2 else "cream")
    m.add(rbox(126, 166, 3, -92, -42, 56, fillet=3), "archive_top_cover", "teal")
    add_screen_panel(m, "brief_display", 96, 66, 96, -38, 74, tilt_deg=-14)
    m.add(rbox(14, 14, 44, 96, -24, 34, fillet=4), "brief_display_post", "graphite")
    m.add(cyl(26, 6, 96, -24, 15, "Z"), "brief_display_foot", "dark")
    return m.done()


def build_clearshift():
    """Clinical handoff as a designed ward desk station: tablet on a stand
    showing the handoff form, stacked handoff cards, urgency beacon,
    badge reader. Design representation, stated as such."""
    m = M("clearshift")
    m.add(rbox(300, 200, 12, 0, 0, 6, fillet=12), "desk_base", "cream")
    m.add(rbox(280, 180, 4, 0, 0, 14, fillet=10), "desk_mat", "teal")
    # tablet on stand
    m.add(rbox(120, 70, 10, -40, 34, 21, fillet=6), "tablet_stand_foot", "slate")
    m.add(rod((-40, 52, 24), (-40, 30, 78), 7), "tablet_stand_arm", "steel_dk")
    add_screen_panel(m, "handoff_tablet", 170, 118, -40, 18, 104, tilt_deg=-16, frame_col="dark")
    # urgency flag card clipped to tablet top corner
    flag = rbox(44, 3, 30, 0, 0, 0, fillet=3)
    flag = flag.rotate(Vector(0, 0, 0), Vector(1, 0, 0), -16).translate(Vector(28, 2, 158))
    m.add(flag, "urgency_flag_card", "red")
    m.add(sphere(5, 28, -2, 172), "urgency_flag_pin", "gold")
    # stacked handoff cards with coloured tabs
    for i in range(6):
        m.add(rbox(118, 78, 3.2, 88 + (i % 3 - 1) * 3, -34 + (i % 2) * 4, 18 + i * 3.4, fillet=3),
              "handoff_card_%d" % (i + 1), "paper" if i % 2 else "label")
        m.add(box(26, 12, 3.6, 88 + 38, -34 + 30, 18 + i * 3.4),
              "handoff_card_%d_tab" % (i + 1), ("red", "amber", "lime")[i % 3])
    m.add(mkcompound([box(84, 3, 1.2, 82, -52 + j * 12, 39.5) for j in range(4)]),
          "top_card_text_bars", "slate")
    # clipboard with form beside tablet
    clip = rbox(96, 130, 4, 0, 0, 0, fillet=5)
    clip = rotz(clip, -12).translate(Vector(-104, -44, 18))
    m.add(clip, "clipboard", "amber")
    sheet = rbox(84, 116, 2, 0, 0, 0, fillet=3)
    sheet = rotz(sheet, -12).translate(Vector(-104, -44, 21))
    m.add(sheet, "clipboard_form_sheet", "paper")
    m.add(cyl(10, 6, -118, 8, 23, "Z"), "clipboard_clip", "steel")
    # badge reader + beacon + pen
    m.add(rbox(54, 38, 16, 112, 58, 24, fillet=5), "badge_reader", "dark")
    m.add(box(38, 24, 2, 112, 58, 33), "badge_reader_pad", "violet")
    m.add(rbox(40, 26, 2, 112, 58, 35.5, fillet=3), "staff_badge", "label")
    m.add(cyl(9, 10, 132, -78, 21, "Z"), "urgency_beacon_base", "dark")
    m.add(cyl(8, 20, 132, -78, 36, "Z"), "urgency_beacon_lens", "red")
    m.add(pipe([(30, -78, 19), (74, -84, 19)], 3.2), "pen_body", "blue")
    # v4 detail: keyboard, shift board, card tray, tablet camera, lanyard
    m.add(rbox(118, 42, 7, -40, -72, 19.5, fillet=4), "desk_keyboard", "dark")
    m.add(mkcompound([box(7, 6, 2.4, -92 + (k % 12) * 9.4, -84 + (k // 12) * 9, 24) for k in range(48)]), "keyboard_keys", "slate")
    m.add(rbox(26, 40, 8, 42, -72, 20, fillet=8), "desk_mouse", "dark")
    m.add(rbox(86, 8, 64, 104, 84, 48, fillet=4), "shift_board_frame", "slate")
    m.add(box(74, 2, 52, 104, 79.5, 50), "shift_board_face", "label")
    m.add(mkcompound([box(62, 1.2, 4, 104, 78.2, 34 + k * 10) for k in range(4)]), "shift_board_rows", "teal")
    m.add(mkcompound([box(124, 4, 10, 88, -34 + dy, 21) for dy in (-42, 42)]), "card_tray_rails", "steel_dk")
    m.add(cyl(3.4, 3, -40, 4, 163, "Y"), "tablet_camera", "dark")
    m.add(mkcompound([box(3, 2, 3, -58 + k * 9, 2, 48) for k in range(5)]), "tablet_speaker_slots", "dark")
    m.add(pipe([(112, 72, 34), (126, 88, 26), (140, 84, 18)], 1.8), "badge_lanyard", "violet")
    m.add(torus(11, 1.6, 132, -78, 46, "Z"), "beacon_guard_ring", "steel_dk")
    m.add(cone(3.2, 0.8, 12, 80, -84.5, 19, "X"), "pen_tip", "steel")
    return m.done()


def build_sentinel():
    """Blast-radius graph as a designed network appliance: central merge
    request hub, five core node pucks plus reviewer lookup node, cable
    arcs for dependency paths, flagged path in red. Design representation
    of the Orbit graph, stated as such."""
    m = M("sentinel")
    m.add(cyl(150, 12, 0, 0, 6, "Z"), "graph_plinth", "graphite")
    m.add(torus(132, 2.4, 0, 0, 13, "Z"), "plinth_ring", "violet")
    m.add(torus(88, 1.6, 0, 0, 13, "Z"), "plinth_inner_ring", "slate")
    # central MR hub tower
    m.add(cyl(34, 16, 0, 0, 20, "Z"), "mr_hub_base", "dark")
    m.add(rbox(52, 40, 64, 0, 0, 60, fillet=8), "mr_hub_tower", "violet")
    m.add(box(38, 2, 40, 0, -20.5, 66), "mr_hub_screen", "screen")
    m.add(mkcompound([box(26, 1, 4, -4, -21.8, 78 - j * 9) for j in range(4)]),
          "mr_hub_screen_rows", "screen_dk")
    m.add(sphere(11, 0, 0, 102), "mr_hub_orb", "magenta")
    m.add(torus(20, 2.2, 0, 0, 102, "Y"), "mr_hub_orbit_ring", "gold")
    # five core nodes + reviewer lookup node on the ring
    nodes = [("node_service", "sky"), ("node_api", "teal"), ("node_data", "lime"),
             ("node_config", "amber"), ("node_tests", "blue"), ("node_reviewer_lookup", "magenta")]
    positions = []
    for i, (name, col) in enumerate(nodes):
        a = math.radians(30 + i * 60)
        x, y = 108 * math.cos(a), 108 * math.sin(a)
        positions.append((x, y))
        m.add(cyl(24, 10, x, y, 17, "Z"), name + "_plinth", "slate")
        m.add(rbox(36, 28, 30, x, y, 37, fillet=6), name, col)
        m.add(box(24, 2, 16, x, y - 14.5, 40), name + "_face", "dark")
        m.add(mkcompound([box(3, 1.4, 3, x - 8 + j * 8, y - 15.8, 46) for j in range(3)]),
              name + "_leds", "lime")
        # dependency arc hub -> node (raised pipe)
        mx, my = x * 0.55, y * 0.55
        m.add(pipe([(0, 0, 84), (mx, my, 96), (x, y, 56)], 2.4),
              name + "_dependency_arc", "steel_dk")
    # flagged blast path: hub -> api -> data -> tests in red, raised higher
    for i, (a, b) in enumerate(((1, 2), (2, 4))):
        x1, y1 = positions[a]
        x2, y2 = positions[b]
        m.add(pipe([(x1, y1, 56), ((x1 + x2) / 2, (y1 + y2) / 2, 88), (x2, y2, 56)], 3.0),
              "flagged_path_%d" % (i + 1), "red")
    m.add(cone(7, 2, 18, positions[4][0], positions[4][1], 70, "Z"), "flagged_path_marker", "red")
    # brief printer / output tray at front
    m.add(rbox(96, 44, 26, 0, -128, 25, fillet=6), "brief_printer", "dark")
    sheet = rbox(76, 2, 54, 0, 0, 0, fillet=2)
    sheet = sheet.rotate(Vector(0, 0, 0), Vector(1, 0, 0), 24).translate(Vector(0, -140, 58))
    m.add(sheet, "blast_radius_brief_sheet", "paper")
    m.add(mkcompound([box(56, 1, 3.4, 0, -151 + j * 2.2, 66 - j * 8) for j in range(4)]),
          "brief_text_bars", "slate")
    return m.done()


def build_clause_check():
    """Contract reader as a designed desk scanner: document stack, scanner
    bar with light strip over the top page, flagged clause tabs, browser
    shield badge on the scanner body. Design representation, stated as
    such; 34 patterns noted in manifest."""
    m = M("clause-check")
    m.add(rbox(300, 220, 12, 0, 0, 6, fillet=12), "desk_base", "slate")
    # scanner bed + lid raised at back
    m.add(rbox(210, 160, 26, -18, 8, 25, fillet=8), "scanner_bed", "graphite")
    m.add(rbox(186, 136, 4, -18, 8, 40, fillet=4), "scanner_glass", "screen_dk")
    lid = rbox(210, 160, 12, 0, 0, 0, fillet=8)
    lid = lid.rotate(Vector(0, 0, 0), Vector(1, 0, 0), -58).translate(Vector(-18, 96, 84))
    m.add(lid, "scanner_lid_open", "dark")
    m.add(mkcompound([cyl(7, 34, x, 84, 42, "X") for x in (-88, 52)]), "scanner_hinges", "steel_dk")
    # contract stack on the glass
    for i in range(5):
        m.add(rbox(150, 196 - 60, 2.6, -18 + (i % 2) * 3 - 1.5, 4, 43.5 + i * 2.7, fillet=3),
              "contract_page_%d" % (i + 1), "paper" if i % 2 else "label")
    m.add(mkcompound([box(116, 3.4, 1.2, -18, 52 - j * 13, 57.5) for j in range(7)]),
          "contract_text_bars", "slate")
    m.add(box(116, 10, 1.4, -18, 62, 57.5), "contract_title_bar", "ink")
    # flagged clause highlights + side tabs
    for i, (y, col) in enumerate(((26, "amber"), (0, "red"), (-26, "amber"), (-48, "lime"))):
        m.add(box(104, 9, 1.6, -24, y, 57.8), "flagged_clause_%d" % (i + 1), col)
        m.add(rbox(26, 14, 2.4, 66, y, 56, fillet=3), "clause_tab_%d" % (i + 1), col)
    # scanner bar with light strip across the page
    m.add(rbox(178, 20, 14, -18, 14, 66, fillet=5), "scanner_bar", "violet")
    m.add(box(164, 8, 3, -18, 14, 58.5), "scanner_light_strip", "screen")
    m.add(mkcompound([cyl(6, 16, x, 14, 62, "Y") for x in (-102, 66)]), "scanner_bar_rollers", "dark")
    m.add(pipe([(66, 14, 70), (104, 30, 54), (118, 62, 30)], 2.4), "scanner_cable", "rubber")
    # browser shield badge + report tablet
    m.add(cyl(24, 6, 104, -89, 30, "Y"), "shield_badge_disc", "teal")
    m.add(cone(13, 4, 10, 104, -94, 30, "Y"), "shield_badge_mark", "label")
    m.add(rbox(64, 44, 48, 104, -64, 30, fillet=7), "report_unit", "dark")
    add_screen_panel(m, "report_display", 104, 76, 96, 52, 92, tilt_deg=-15)
    m.add(rbox(14, 14, 48, 96, 66, 36, fillet=4), "report_display_post", "graphite")
    # pen + signature line card
    m.add(rbox(96, 40, 3, -96, -82, 14, fillet=3), "signature_card", "paper")
    m.add(box(64, 2.4, 1.2, -96, -86, 16), "signature_line", "ink")
    m.add(pipe([(-128, -70, 18), (-92, -76, 18)], 3.0), "pen_body", "violet")
    # v4 detail: control panel, lid ribs, pattern dial, magnifier, vents
    m.add(mkcompound([cyl(5, 4, -86 + k * 22, -72.5, 30, "Y") for k in range(5)]), "scanner_control_buttons", "slate")
    m.add(mkcompound([box(4, 2, 4, -86 + k * 22, -72.5, 39) for k in range(5)]), "scanner_status_leds", "lime")
    m.add(box(120, 2, 10, -18, -72.5, 18), "scanner_front_label", "label")
    lid_panel = rbox(180, 132, 3, 0, 0, 0, fillet=5)
    lid_panel = lid_panel.rotate(Vector(0, 0, 0), Vector(1, 0, 0), -58).translate(Vector(-18, 91, 86))
    m.add(lid_panel, "scanner_lid_inner_panel", "label")
    m.add(mkcompound([box(8, 30, 3, 76 + k * 0, -64 + k * 12, 52) for k in range(3)]), "report_unit_vents", "slate")
    m.add(cyl(17, 5, 122, -18, 34, "Y"), "pattern_counter_dial", "amber")
    m.add(mkcompound([box(2, 2, 5, 122 + 13 * math.cos(k * 0.785), -21, 34 + 13 * math.sin(k * 0.785)) for k in range(8)]), "pattern_dial_ticks", "ink")
    m.add(cyl(3, 6, 122, -21, 34, "Y"), "pattern_dial_hub", "dark")
    m.add(torus(20, 2.6, -52, 0, 64, "Z"), "clause_magnifier_ring", "steel")
    m.add(pipe([(-36, -14, 62), (-8, -34, 40), (18, -52, 20)], 3.0), "clause_magnifier_handle", "dark")
    m.add(mkcompound([box(10, 6, 4, x, -104, 15) for x in (-60, 0, 60)]), "desk_cable_clips", "dark")
    m.add(cone(3, 0.8, 11, -86, -77, 18, "X"), "pen_tip", "steel")
    return m.done()


def build_heat():
    """Arduino Uno thermal rig from README: Uno R3, TMP36 on A0, 16x2 LCD,
    80-pixel NeoPixel strip, DC fan with PMOS driver board, heater plate.
    Fan size and heater are design choices (part/supply not recorded)."""
    m = M("heat-management-system")
    m.add(rbox(320, 210, 12, 0, 0, 6, fillet=12), "bench_plate", "graphite")
    # heater plate / thermal load at back left
    m.add(rbox(120, 84, 12, -84, 44, 18, fillet=5), "heater_plate", "copper")
    m.add(mkcompound([box(104, 4, 3, -84, 14 + i * 12, 25.5) for i in range(6)]),
          "heater_traces", "red_dk")
    m.add(rbox(96, 60, 26, -84, 44, 37, fillet=6), "thermal_load_block", "alu")
    m.add(mkcompound([box(88, 3, 30, -84, 20 + i * 9.6, 65) for i in range(6)]),
          "load_heatsink_fins", "steel_dk")
    # fan facing the load
    m.add(rbox(12, 76, 76, 2, 44, 52, fillet=5), "fan_mount_wall", "slate")
    add_fan(m, "dc_fan_60mm", 20, 44, 52, size=60, axis="X")
    # PMOS driver board between Uno and fan
    top_d = add_pcb(m, "pmos_driver_board", 52, 36, 62, 44, 18, col="pcb")
    add_chip(m, "pmos_transistor", 10, 12, 4.4, 54, 44, top_d, pins=False)
    m.add(box(8, 6, 0.8, 54, 54, top_d + 0.5), "pmos_tab", "steel")
    add_header(m, "driver_terminals", 78, 44, top_d, 3, pitch=5)
    # Arduino Uno front centre
    top_u = add_uno(m, "arduino_uno", -64, -56, 18)
    # TMP36 sensor on a small breakout near the load, wired to A0 side
    top_s = add_pcb(m, "tmp36_breakout", 30, 20, -8, -18, 18, col="pcb_blue")
    m.add(rbox(5, 4, 5, -8, -18, top_s + 2.5, fillet=1.6), "tmp36_sensor", "dark")
    add_header(m, "tmp36_header", -8, -27, top_s, 3)
    m.add(pipe([(-8, -10, 24), (-30, 8, 34), (-52, 26, 44)], 1.6), "tmp36_probe_lead", "sky")
    m.add(cyl(3, 22, -58, 32, 48, "X"), "tmp36_probe_tip", "steel")
    # LCD on posts front right
    m.add(mkcompound([cyl(3, 30, x, -72, 27, "Z") for x in (36, 104)]), "lcd_posts", "steel")
    add_lcd1602(m, "lcd", 70, -66, 50, tilt_deg=-24)
    # 80-pixel NeoPixel strip along the front edge: 80 domes, one compound
    m.add(rbox(252, 14, 4, 0, -94, 14, fillet=3), "neopixel_strip_substrate", "dark")
    pixels = []
    for i in range(80):
        x = -123 + i * (246 / 79)
        pixels.append(box(2.6, 2.6, 1.6, x, -94, 16.8))
    m.add(mkcompound(pixels), "neopixel_pixels_80", "screen")
    m.add(mkcompound([box(2.6, 2.6, 1.8, -123 + i * (246 / 79), -94, 16.9)
                      for i in range(0, 80, 8)]), "neopixel_pixels_lit", "amber")
    # wiring: Uno D6 PWM to driver, driver to fan, Uno to LCD/strip
    m.add(pipe([(-40, -40, 26), (10, -6, 26), (44, 34, 24)], 1.8), "fan_pwm_d6_lead", "violet")
    m.add(pipe([(80, 44, 26), (52, 52, 40), (34, 48, 52)], 2.0), "fan_power_lead", "red")
    m.add(pipe([(-30, -66, 26), (16, -76, 30), (44, -70, 42)], 1.7), "lcd_lead", "sky")
    m.add(pipe([(-88, -78, 24), (-110, -90, 20), (-124, -94, 17)], 1.7), "neopixel_data_lead", "lime")
    m.add(pipe([(-16, -24, 24), (-38, -44, 26)], 1.5), "tmp36_a0_lead", "amber")
    return m.done()


def build_smart_parking():
    """Two-bay parking scale model: lot base with bay markings, two
    HC-SR04 modules (45 x 20 mm class) at bay heads, bay LEDs, LCD1602,
    SG90 gate servo with barrier arm, Arduino Uno, two scale cars.
    Lot and car sizes are design choices for the scale model."""
    m = M("smart-parking-assistant")
    m.add(rbox(340, 240, 12, 0, 0, 6, fillet=10), "lot_base", "graphite")
    # bay markings: two bays side by side, entry lane at front
    marks = []
    for x in (-128, -8, 112):
        marks.append(box(5, 150, 1.6, x, 28, 12.8))
    marks.append(box(245, 5, 1.6, -8, 103, 12.8))
    for i in range(6):
        marks.append(box(26, 4, 1.6, -140 + i * 48, -78, 12.8))
    m.add(mkcompound(marks), "bay_markings", "label")
    m.add(rbox(112, 142, 2, -68, 28, 12.6, fillet=4), "bay1_surface", "slate")
    m.add(rbox(112, 142, 2, 52, 28, 12.6, fillet=4), "bay2_surface", "slate")

    def car(name, cx, cy, col):
        m.add(rbox(58, 118, 20, cx, cy, 24, fillet=9), name + "_body", col)
        m.add(rbox(50, 58, 18, cx, cy - 4, 42, fillet=8), name + "_cabin", "screen_dk")
        m.add(rbox(52, 20, 6, cx, cy + 44, 36, fillet=3), name + "_bonnet", col)
        wheels = [cyl(11, 8, cx + dx, cy + dy, 15, "X") for dx in (-27, 27) for dy in (-38, 38)]
        m.add(mkcompound(wheels), name + "_wheels", "rubber")
        m.add(mkcompound([cyl(5, 9, cx + dx, cy + dy, 15, "X")
                          for dx in (-27, 27) for dy in (-38, 38)]), name + "_hubcaps", "alu")
        m.add(mkcompound([box(12, 3, 6, cx + dx, cy + 59, 26) for dx in (-17, 17)]),
              name + "_headlights", "label")
        m.add(mkcompound([box(12, 3, 6, cx + dx, cy - 59, 26) for dx in (-17, 17)]),
              name + "_taillights", "red")

    car("car_bay1", -68, 6, "sky")
    car("car_bay2", 52, 44, "orange")
    # HC-SR04 modules on posts at each bay head, transducers facing cars
    for i, cx in enumerate((-68, 52)):
        m.add(rbox(12, 10, 44, cx, 112, 34, fillet=3), "bay%d_sensor_post" % (i + 1), "slate")
        m.add(rbox(45, 4, 20, cx, 104, 62, fillet=2), "bay%d_hc_sr04_board" % (i + 1), "pcb_blue")
        m.add(mkcompound([cyl(8, 10, cx + dx, 97, 62, "Y") for dx in (-12, 12)]),
              "bay%d_hc_sr04_transducers" % (i + 1), "alu")
        m.add(mkcompound([cyl(5.5, 11, cx + dx, 96.5, 62, "Y") for dx in (-12, 12)]),
              "bay%d_hc_sr04_grilles" % (i + 1), "dark")
        # bay status LEDs on the post
        m.add(sphere(4.5, cx - 14, 100, 84), "bay%d_led_green" % (i + 1), "lime")
        m.add(sphere(4.5, cx + 14, 100, 84), "bay%d_led_red" % (i + 1), "red")
        m.add(rbox(40, 6, 10, cx, 104, 84, fillet=2), "bay%d_led_bar" % (i + 1), "dark")
    # entry gate: SG90 servo (22 x 12 mm class) + barrier arm
    m.add(rbox(36, 36, 52, 142, -52, 38, fillet=6), "gate_post", "gold")
    m.add(rbox(23, 12, 22, 142, -52, 72, fillet=3), "gate_servo_sg90", "blue")
    m.add(cyl(6, 8, 142, -64, 78, "Y"), "gate_servo_horn", "label")
    arm = rbox(150, 8, 10, 0, 0, 0, fillet=3)
    stripes = mkcompound([box(16, 8.6, 10.6, -58 + i * 30, 0, 0) for i in range(5)])
    for shape, nm, col in ((arm, "gate_barrier_arm", "label"), (stripes, "gate_barrier_stripes", "red")):
        s = rotz(shape, 0).translate(Vector(62, -64, 78))
        m.add(s, nm, col)
    m.add(rbox(12, 12, 66, -18, -64, 45, fillet=4), "gate_rest_post", "slate")
    # controller corner: Uno + LCD on posts
    add_uno(m, "arduino_uno", -118, -92, 18)
    m.add(mkcompound([cyl(3, 28, x, -98, 26, "Z") for x in (36, 104)]), "lcd_posts", "steel")
    add_lcd1602(m, "lcd", 70, -92, 48, tilt_deg=-24)
    # wiring from sensors / servo back to Uno corner (along lot edge)
    m.add(pipe([(-68, 108, 52), (-118, 104, 30), (-140, 20, 20), (-132, -70, 22)], 1.7),
          "bay1_sensor_cable", "sky")
    m.add(pipe([(52, 108, 52), (120, 104, 30), (146, 10, 20), (140, -40, 30)], 1.7),
          "bay2_sensor_cable", "amber")
    m.add(pipe([(142, -66, 66), (128, -92, 34), (104, -96, 40)], 1.6), "gate_servo_cable", "violet")
    return m.done()


BUILDERS = {
    "bldc-driver-board": lambda: build_existing("bldc-driver-board"),
    "bldc-drive": build_bldc_drive,
    "tandem-sim": build_tandem_sim,
    "plc-can-motor-rig": build_plc_can,
    "motor-test-rig": lambda: build_existing("motor-test-rig"),
    "fpga-uart-spi": build_fpga,
    "rtos-task-scheduler": build_rtos,
    "joint-cad-fea": lambda: build_existing("joint-cad-fea"),
    "tandem-control-model": build_tandem_control,
    "predictive-maintenance-ml": build_predictive,
    "imu-robotic-arm": lambda: build_existing("imu-robotic-arm"),
    "dc-circuit-analyzer": build_dc_circuit,
    "parallax-research": build_parallax,
    "clearshift": build_clearshift,
    "sentinel": build_sentinel,
    "clause-check": build_clause_check,
    "heat-management-system": build_heat,
    "smart-parking-assistant": build_smart_parking,
}

if __name__ == "__main__":
    slugs = sys.argv[1:] or list(BUILDERS)
    unknown = [s for s in slugs if s not in BUILDERS]
    if unknown:
        sys.exit("unknown slug(s): %s" % ", ".join(unknown))
    report = {}
    report_path = os.path.join(HERE, "build_report.json")
    if os.path.exists(report_path) and len(slugs) < len(BUILDERS):
        report = json.load(open(report_path))
    for slug in slugs:
        print("== building", slug, flush=True)
        report[slug] = BUILDERS[slug]()
        print("   parts", len(report[slug]["parts"]),
              "extents_mm", report[slug]["extents_mm"], flush=True)
    json.dump(report, open(report_path, "w"), indent=1)
    print("wrote", report_path)
