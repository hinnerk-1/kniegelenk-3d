"""Berechnet die Beugung des 3D-Knies (0°–100°) aus der Form der Gelenkflächen.

Aufruf (Ausgangsform ist die Blender-Datei aus Commit fd25933):

    git show fd25933:modell-3d/knie.blend > /tmp/knie-ausgang.blend
    blender --background /tmp/knie-ausgang.blend --python modell-3d/bewegung.py -- <Zielordner>

Schreibt knie.blend und knie.glb in den Zielordner.

Aufbau:
  1. Schienbein: Der Oberschenkelknochen steht fest. Für jeden Winkel wird das Schienbein so weit
     herangeführt, dass die innere Gelenkrolle aufliegt; der Schienbeinknorpel wird danach so
     angepasst, dass innen und außen über den ganzen Weg Kontakt besteht.
  2. Kniescheibe: gleitet auf der Gleitrinne, das Kniescheibenband behält seine Länge.
  3. Weichteile: Jedes Band und jeder Muskel ist ein Schlauch aus Ringen. Seine Mittellinie wird je
     Winkel als gespanntes Seil über die Knochen gelegt und durch eine Knochenkette (Rig) abgebildet.

Achsen in Blender: +x innen (medial), -y vorn, +z oben. 1 Einheit = 10 cm.
"""

import math
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

ZIEL = sys.argv[sys.argv.index("--") + 1]
ENDE = 100  # so weit reicht der ausgegebene Clip
WINKEL = list(range(0, ENDE + 9, 3))  # Stützstellen in Grad; etwas weiter, damit die Glättung am Ende ruhig ausläuft
MM = 0.01

# ---------------------------------------------------------------- Bewegung des Schienbeins
ROLLENMITTE = np.array([0.0, 0.042, 0.3345])  # Mitte zwischen den Kreismitten beider Gelenkrollen
ROLLEN_ABKLINGEN = 35.0  # Rollen überwiegt am Anfang der Beugung, danach das Gleiten
VERSATZ = 3.0 * MM  # Die Rollen sitzen in Streckung etwas weiter hinten im Plateau als im Ausgangsmodell
RUECKLAUF = 5.0 * MM  # Rollenmitte wandert auf dem Plateau nach hinten
INNENDREHUNG = 8.0  # Schienbein dreht beim Beugen nach innen (Schlussrotation rückwärts)
NEIGUNG = (4.0, 9.0)  # seitliche Neigung bei 0° und 90° (danach gleichmäßig weiter), gleicht die ungleich hohen Rollen aus
KNORPELSPALT_KNOCHEN = 3.6 * MM  # Abstand innen vom Rollenknorpel zum Schienbeinknochen
KNORPEL_MAX = {1: 3.6 * MM, -1: 5.7 * MM}  # größte Dicke des Schienbeinknorpels innen / außen
KONTAKT = 0.15 * MM  # sichtbarer Kontakt ohne Überschneidung

# ---------------------------------------------------------------- Kniescheibe
RINNE_MITTE = np.array([-0.091, 0.412])  # Kreis durch den Grund der Gleitrinne (y, z)
PATELLA_KIPPUNG = 0.72  # Die Kniescheibe kippt weniger, als sie um die Rolle wandert

rad = math.radians
unit = lambda v: v / (np.linalg.norm(v) + 1e-12)


def rot_x(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def rot_y(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def rot_z(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


def rot_achse(achse, a):
    x, y, z = unit(achse)
    K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) + math.sin(a) * K + (1 - math.cos(a)) * K @ K


def rot_von_nach(a, b):
    a, b = unit(a), unit(b)
    v, c = np.cross(a, b), float(a @ b)
    if np.linalg.norm(v) < 1e-9:
        return np.eye(3)
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + K + K @ K / (1 + c)


class Lage:
    """Starre Lage: x -> R x + t"""

    def __init__(self, R=np.eye(3), t=np.zeros(3)):
        self.R, self.t = np.asarray(R, float), np.asarray(t, float)

    def __call__(self, p):
        return np.asarray(p) @ self.R.T + self.t

    def __matmul__(self, o):
        return Lage(self.R @ o.R, self.R @ o.t + self.t)

    def inv(self):
        return Lage(self.R.T, -self.R.T @ self.t)

    def matrix(self):
        M = np.eye(4)
        M[:3, :3], M[:3, 3] = self.R, self.t
        return M


# ---------------------------------------------------------------- Ausgangsnetze lesen
arm_alt = bpy.data.objects["Armature_Knie"]
arm_alt.data.pose_position = "REST"
bpy.context.view_layer.update()
OBJ = {o.name: o for o in bpy.data.objects if o.type == "MESH" and not o.name.startswith("Studio")}


def lese(o):
    M = np.array(o.matrix_world)
    v = np.empty(len(o.data.vertices) * 3)
    o.data.vertices.foreach_get("co", v)
    return v.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]


def dreiecke(o):
    o.data.calc_loop_triangles()
    t = np.empty(len(o.data.loop_triangles) * 3, dtype=int)
    o.data.loop_triangles.foreach_get("vertices", t)
    return t.reshape(-1, 3)


V = {n: lese(o) for n, o in OBJ.items()}  # Punkte in der Ausgangslage
TRI = {n: dreiecke(o) for n, o in OBJ.items()}


def baum(*namen, punkte=None):
    vs, ts, n = [], [], 0
    for name in namen:
        p = (punkte or V)[name]
        vs.append(p)
        ts.append(TRI[name] + n)
        n += len(p)
    return BVHTree.FromPolygons([tuple(p) for p in np.vstack(vs)], [tuple(map(int, t)) for t in np.vstack(ts)])


def strahl(tree, o, d, weit=10.0):
    r = tree.ray_cast(Vector(o), Vector(d), weit)
    return r[3] if r[0] is not None else None


# ================================================================ 1. Schienbein
FEMUR = baum("oberschenkelknochen", "gelenkknorpel_oberschenkel")
FEMUR_KNORPEL = baum("gelenkknorpel_oberschenkel")
TIBIA = baum("schienbein")
gx, gy = np.arange(0.10, 0.33, 0.02), np.arange(-0.16, 0.24, 0.015)

plateau = {}
for s in (1, -1):
    for x in gx:
        for y in gy:
            h = strahl(TIBIA, (s * x, y, 0.2), (0, 0, -1))
            if h is not None:
                plateau[(s, x, y)] = 0.2 - h


def verlauf(th):
    return (1 - math.exp(-th / ROLLEN_ABKLINGEN)) / (1 - math.exp(-90 / ROLLEN_ABKLINGEN))


def tibia_lage(th, hoehe):
    R = rot_x(rad(th)) @ rot_y(rad(NEIGUNG[0] + (NEIGUNG[1] - NEIGUNG[0]) * th / 90)) @ rot_z(rad(INNENDREHUNG * verlauf(th)))
    p = np.array([0.0, ROLLENMITTE[1] + VERSATZ + RUECKLAUF * verlauf(th), hoehe])
    return Lage(R, ROLLENMITTE - R @ p)


def rolle_ueber(th, lage, x, y):
    """Höhe der Oberschenkelfläche über der Stelle (x, y) des Schienbeins, im Schienbeinsystem."""
    h = strahl(FEMUR_KNORPEL, lage(np.array([x, y, -1.2])), lage.R @ np.array([0, 0, 1.0]))
    return None if h is None else h - 1.2


def glaetten(werte, sigma):
    """Glättet eine Folge über den Winkel, an den Enden gespiegelt (Punktspiegelung)."""
    w = np.asarray(werte, float)
    n = len(w)
    k = np.exp(-0.5 * (np.arange(-3 * sigma, 3 * sigma + 1) / sigma) ** 2)
    k /= k.sum()
    m = len(k) // 2
    links = 2 * w[0] - w[1 : m + 1][::-1]
    rechts = 2 * w[-1] - w[-m - 1 : -1][::-1]
    g = np.concatenate([links, w, rechts])
    out = np.array([np.tensordot(k, g[i : i + len(k)], axes=(0, 0)) for i in range(n)])
    # Enden festhalten, damit 0° und 90° exakt bleiben
    out[0], out[-1] = w[0], w[-1]
    return out


hoehen = []
for th in WINKEL:
    lage = tibia_lage(th, 0.0)
    spalt = []
    for (s, x, y), zb in plateau.items():
        if s > 0:
            z = rolle_ueber(th, lage, s * x, y)
            if z is not None:
                spalt.append(z - zb)
    hoehen.append(KNORPELSPALT_KNOCHEN - min(spalt))
hoehen = glaetten(hoehen, 2)
TIB = [tibia_lage(th, h) for th, h in zip(WINKEL, hoehen)]

# ---------------------------------------------------------------- Menisken: Weg auf dem Plateau
MENISKUSWEG = {"innenmeniskus": 4.0 * MM, "aussenmeniskus": 7.5 * MM}
MENISKUS_KEIL = {"innenmeniskus": 1.8, "aussenmeniskus": 1.25}  # höchstens so stark erhöhen


def plateau_steigung(s):
    p = [(y, z) for (t, x, y), z in plateau.items() if t == s and 0.16 <= x <= 0.26 and -0.08 <= y <= 0.12]
    return np.polyfit(*zip(*p), 1)[0]


MEN = {}
for name, weg in MENISKUSWEG.items():
    m = plateau_steigung(1 if name == "innenmeniskus" else -1)
    MEN[name] = [Lage(t=[0, weg * verlauf(th), weg * verlauf(th) * m]) for th in WINKEL]


def huelle(x, y, versatz=None):
    """Tiefster Punkt der Oberschenkelrolle über (x, y) während der ganzen Beugung."""
    tief = None
    for i in range(0, sum(w <= ENDE + 2 for w in WINKEL), 2):
        L = TIB[i] if versatz is None else TIB[i] @ versatz[i]
        for tree in (FEMUR,):
            h = strahl(tree, L(np.array([x, y, -1.2])), L.R @ np.array([0, 0, 1.0]))
            if h is not None and (tief is None or h - 1.2 < tief):
                tief = h - 1.2
    return tief


def normalen(name, p):
    t = TRI[name]
    fn = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
    n = np.zeros_like(p)
    for k in range(3):
        np.add.at(n, t[:, k], fn)
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)


# Schienbeinknorpel: Oberseite je Seite so weit anheben oder abtragen, dass die Rolle aufliegt
K = "gelenkknorpel_schienbein"
kn_neu = V[K].copy()
kn_norm = normalen(K, V[K])
for s in (1, -1):
    ids = np.where(V[K][:, 0] * s > 0)[0]
    oben = [i for i in ids if kn_norm[i, 2] > 0.35]
    rand = [i for i in ids if abs(kn_norm[i, 2]) <= 0.35]
    U = {i: huelle(*V[K][i, :2]) for i in oben}
    y = np.array([V[K][i, 1] for i in oben if U[i] is not None])
    luft = np.array([U[i] - V[K][i, 2] for i in oben if U[i] is not None])
    stuetz = np.linspace(y.min(), y.max(), 15)
    kante = np.array([luft[np.abs(y - q) < 0.02].min() if (np.abs(y - q) < 0.02).any() else np.nan for q in stuetz])
    kante = np.interp(stuetz, stuetz[~np.isnan(kante)], kante[~np.isnan(kante)])
    kante = glaetten(kante, 1)
    zentrum = V[K][ids, :2].mean(0)
    rp = V[K][rand, :2]
    for i in oben:
        p = V[K][i]
        abstand = np.min(np.linalg.norm(rp - p[:2], axis=1)) if len(rp) else 1
        f = min(1.0, abstand / (3.5 * MM))
        f = f * f * (3 - 2 * f)
        z = p[2] + f * np.interp(p[1], stuetz, kante)
        if U[i] is not None:
            z = min(z, U[i] - KONTAKT)
        b = strahl(TIBIA, (p[0], p[1], 0.2), (0, 0, -1))
        if b is not None:
            z = min(max(z, 0.2 - b + 0.8 * MM), 0.2 - b + KNORPEL_MAX[s])
        kn_neu[i, 2] = z
    dicke = [kn_neu[i, 2] - (0.2 - strahl(TIBIA, (V[K][i, 0], V[K][i, 1], 0.2), (0, 0, -1))) for i in oben]
    print(f"KNORPEL {'innen' if s > 0 else 'aussen'}: Dicke {min(dicke)/MM:.1f} bis {max(dicke)/MM:.1f} mm")
V[K] = kn_neu

# Menisken: zwischen Gelenkrolle (oben) und Schienbein samt Knorpel (unten) einpassen
UNTEN = baum("schienbein", K)


def ringe(name, teil=None):
    """Punktnummern je Querschnitt. Alle Schläuche tragen ihre Längsrichtung in UV.y."""
    me = OBJ[name].data
    n = len(me.vertices)
    v = np.zeros(n)
    uv = me.uv_layers[0].data
    for l in me.loops:
        v[l.vertex_index] = round(uv[l.index].uv[1], 3)
    idx = np.arange(n) if teil is None else teil
    return [idx[v[idx] == w] for w in np.unique(v[idx])]


for name in MENISKUSWEG:
    p = V[name].copy()
    oberseite = normalen(name, p)[:, 2] > 0.2
    grund = np.full(len(p), np.nan)
    decke = np.full(len(p), np.nan)
    for i, q in enumerate(p):
        o = huelle(q[0], q[1], MEN[name])
        decke[i] = np.nan if o is None else o - 0.1 * MM
        for j in (0, len(WINKEL) // 2, len(WINKEL) - 1):
            v = MEN[name][j].t
            h = strahl(UNTEN, (q[0] + v[0], q[1] + v[1], 0.25), (0, 0, -1))
            if h is not None:
                grund[i] = np.nanmax([grund[i], 0.25 - h - v[2] + 0.2 * MM])
    schnitte = ringe(name)
    # Keilhöhe je Querschnitt an die Gelenkrolle heranführen (hinten ist der Keil höher als vorn)
    faktor = []
    for r in schnitte:
        f = [(decke[i] - grund[i]) / (p[i, 2] - grund[i]) for i in r
             if np.isfinite(decke[i] + grund[i]) and p[i, 2] - grund[i] > 2 * MM]
        faktor.append(np.clip(min(f), 0.6, MENISKUS_KEIL[name]) if f else np.nan)
    faktor = np.array(faktor)
    ok = np.isfinite(faktor)
    faktor = np.interp(np.arange(len(faktor)), np.where(ok)[0], faktor[ok])
    for _ in range(4):
        faktor[1:-1] = 0.25 * faktor[:-2] + 0.5 * faktor[1:-1] + 0.25 * faktor[2:]
    for r, f in zip(schnitte, faktor):
        for i in r:
            z = p[i, 2]
            if np.isfinite(grund[i]):
                z = grund[i] + (z - grund[i]) * f
            if np.isfinite(decke[i]):
                z = min(z, decke[i])
            p[i, 2] = z if np.isnan(grund[i]) else max(z, grund[i])
    # leicht glätten, damit der eingepasste Rand keine Facetten zeigt
    nachbar = [set() for _ in p]
    for a, b, c in TRI[name]:
        nachbar[a] |= {b, c}
        nachbar[b] |= {a, c}
        nachbar[c] |= {a, b}
    d = p[:, 2] - V[name][:, 2]
    for _ in range(2):
        d = np.array([0.5 * d[i] + 0.5 * d[list(nachbar[i])].mean() for i in range(len(d))])
    # Die Oberseite bleibt über dem Knorpel, der dünne Innenrand taucht sauber ein
    p[:, 2] = V[name][:, 2] + d
    p[oberseite, 2] = np.fmax(p[oberseite, 2], grund[oberseite])
    print(f"MENISKUS {name}: Hoehenaenderung {d.min()/MM:.1f} bis {d.max()/MM:.1f} mm")
    V[name] = p

# ================================================================ 2. Kniescheibe
def mittellinie(name, teil=None):
    return np.array([V[name][r].mean(0) for r in ringe(name, teil)])


pk = V["gelenkknorpel_kniescheibe"]
pk_mitte = np.vstack([pk, V["kniescheibe"]]).mean(0)
pk_norm = normalen("gelenkknorpel_kniescheibe", pk)
hinten = pk[pk_norm[:, 1] > 0.2]


def patella_lage(b):
    """Kniescheibe um b Grad um die Gleitrinne gewandert und auf den Knorpel aufgelegt."""
    R = rot_x(rad(b * PATELLA_KIPPUNG))
    n = rot_x(rad(b)) @ np.array([0, 1.0, 0])  # Richtung Gelenk
    ziel = np.array([pk_mitte[0], *RINNE_MITTE]) - n * 0.9
    lage = Lage(R, ziel - R @ pk_mitte)
    luft = [strahl(FEMUR, q, n) for q in lage(hinten)]
    luft = min(h for h in luft if h is not None)
    lage.t = lage.t + n * (luft - KONTAKT)
    return lage


pl = mittellinie("patellaband")
PB_OBEN, PB_UNTEN = pl[4], pl[-4]
BANDLAENGE = None
raster = np.arange(-14, 112, 2.0)
pat_raster = [patella_lage(a) for a in raster]
pat_t = glaetten([L.t + L.R @ pk_mitte for L in pat_raster], 2)


def pat(b):
    R = rot_x(rad(b * PATELLA_KIPPUNG))
    m = np.array([np.interp(b, raster, pat_t[:, k]) for k in range(3)])
    return Lage(R, m - R @ pk_mitte)


def bandlaenge(a, tib):
    return np.linalg.norm(pat(a)(PB_OBEN) - tib(PB_UNTEN))


# Das Band ist in Streckung bei leicht nach hinten gekippter Kniescheibe gespannt
PATELLA_START = 0.0
BANDLAENGE = bandlaenge(PATELLA_START, TIB[0])
kipp = []
for tib in TIB:
    lo, hi = (kipp[-1] if kipp else PATELLA_START) - 1, 110.0
    feld = np.linspace(lo, hi, 200)
    f = np.array([bandlaenge(a, tib) - BANDLAENGE for a in feld])
    k = np.where(np.sign(f[:-1]) != np.sign(f[1:]))[0]
    i = k[0] if len(k) else int(np.argmin(abs(f)))
    kipp.append(feld[i] - f[i] * (feld[i + 1] - feld[i]) / (f[i + 1] - f[i]) if len(k) else feld[i])
kipp = glaetten(kipp, 1)
PAT = [pat(a) for a in kipp]
print("KNIESCHEIBE Kippung", [round(float(a) * PATELLA_KIPPUNG, 1) for a in kipp[::5]], "Weg", [round(float(a), 1) for a in kipp[::5]], "Bandlaenge mm", round(BANDLAENGE / MM, 1))
print("KNIESCHEIBE Bandlaenge je Winkel", [round(np.linalg.norm(P(PB_OBEN) - T(PB_UNTEN)) / MM, 1) for P, T in zip(PAT[::5], TIB[::5])])

if "--nur-knochen" in sys.argv:
    np.save(ZIEL + "/knochen.npy", {"TIB": [t.matrix() for t in TIB], "PAT": [t.matrix() for t in PAT], "MEN": {k: [m.matrix() for m in v] for k, v in MEN.items()}, "V": {k: V[k] for k in (K, "innenmeniskus", "aussenmeniskus")}}, allow_pickle=True)
    sys.exit(0)


# ================================================================ 3. Weichteile
N = 41  # Stützpunkte je Mittellinie
FEM = [Lage() for _ in WINKEL]
OBERFLAECHE = {
    "Femur": (baum("oberschenkelknochen", "gelenkknorpel_oberschenkel"), FEM),
    "Tibia": (baum("schienbein", "wadenbein", K), TIB),
    "Innenmeniskus": (baum("innenmeniskus"), [t @ m for t, m in zip(TIB, MEN["innenmeniskus"])]),
    "Aussenmeniskus": (baum("aussenmeniskus"), [t @ m for t, m in zip(TIB, MEN["aussenmeniskus"])]),
}


def bogen(c):
    return np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))])


def abtasten(c, s_neu):
    """Punkte auf dem Linienzug c an den Bogenlängen s_neu, am Ende geradlinig verlängert."""
    s = bogen(c)
    p = np.array([np.interp(s_neu, s, c[:, k]) for k in range(3)]).T
    ueber = np.asarray(s_neu) > s[-1]
    p[ueber] = c[-1] + unit(c[-1] - c[-3]) * (np.asarray(s_neu)[ueber] - s[-1])[:, None]
    return p


def gleichmaessig(c, n=N):
    return abtasten(c, np.linspace(0, bogen(c)[-1], n))


def tangenten(c):
    t = np.gradient(c, axis=0)
    return t / np.linalg.norm(t, axis=1, keepdims=True)


def teile(name):
    """Zusammenhängende Teilnetze (z. B. die beiden Köpfe der Wadenmuskulatur)."""
    n = len(V[name])
    e = list(range(n))

    def f(a):
        while e[a] != a:
            e[a] = e[e[a]]
            a = e[a]
        return a

    for t in TRI[name]:
        for a, b in ((t[0], t[1]), (t[1], t[2])):
            a, b = f(int(a)), f(int(b))
            if a != b:
                e[a] = b
    g = {}
    for i in range(n):
        g.setdefault(f(i), []).append(i)
    return [np.array(sorted(i)) for i in sorted(g.values(), key=min) if len(i) > 20]


class Schlauch:
    """Ein Netz (oder Teilnetz) mit Ringen, das an einer Mittellinie hängt."""

    def __init__(self, name, linie, teil=None):
        self.name = name
        self.teil = np.arange(len(V[name])) if teil is None else teil
        self.s = np.zeros(len(V[name]))
        gesamt = bogen(linie)
        fein = np.linspace(0, gesamt[-1], 600)
        fp = abtasten(linie, fein)
        for r in ringe(name, self.teil):
            m = V[name][r].mean(0)
            self.s[r] = fein[np.argmin(np.linalg.norm(fp - m, axis=1))]


def halbmesser(linie, schlaeuche):
    """Abstände der Oberfläche von der Mittellinie, je Stützpunkt."""
    s = bogen(linie)
    out = []
    for k, sk in enumerate(s):
        o = []
        for h in schlaeuche:
            i = h.teil[np.abs(h.s[h.teil] - sk) < 1.2 * s[-1] / (len(s) - 1)]
            if len(i):
                o.append(V[h.name][i] - abtasten(linie, h.s[i]))
        out.append(np.vstack(o) if o else np.zeros((1, 3)))
    return out


def rahmen(linie0, linie, R_a, R_b):
    """Drehung je Stützpunkt: Quertransport ab Ende A, Verdrehung bis Ende B gleichmäßig verteilt."""
    t0, t = tangenten(linie0), tangenten(linie)
    D = [rot_von_nach(R_a @ t0[0], t[0]) @ R_a]
    for k in range(1, len(linie)):
        R = D[-1]
        D.append(rot_von_nach(R @ t0[k], t[k]) @ R)
    ziel = rot_von_nach(R_b @ t0[-1], t[-1]) @ R_b
    quer = unit(np.cross(t0[-1], [1.0, 0.3, 0.2]))
    a, b = D[-1] @ quer, ziel @ quer
    twist = math.atan2(np.cross(a, b) @ t[-1], a @ b)
    u = np.linspace(0, 1, len(linie))
    return [rot_achse(t[k], twist * u[k]) @ D[k] for k in range(len(linie))]


def seil(linie0, A, B, fest_a, fest_b, hindernisse, radien, steif=6.0, rampe=6, dicke=1.0, eben=False, bis=1.0, sanft=1):
    """Legt die Mittellinie je Winkel als gespanntes, biegesteifes Seil über die Hindernisse.

    eben: nur in der Beugeebene ausweichen, damit ein Muskel nicht seitlich abrutscht.
    bis: Anteil der Linie ab Ende A, der Hindernissen ausweicht.
    sanft: Glättung über den Beugewinkel, in Stützstellen.
    """
    n = len(linie0)
    L = np.zeros((n, n))
    for k in range(n - 1):
        L[k, k] += 1; L[k + 1, k + 1] += 1; L[k, k + 1] -= 1; L[k + 1, k] -= 1
    Bi = np.zeros((n, n))
    for k in range(1, n - 1):
        v = np.zeros(n); v[k - 1], v[k], v[k + 1] = 1, -2, 1
        Bi += np.outer(v, v)
    frei = np.arange(fest_a, n - fest_b)
    fest = np.setdiff1d(np.arange(n), frei)
    H = np.eye(n) + 4.0 * (L + steif * Bi)
    Hi = np.linalg.inv(H[np.ix_(frei, frei)])
    Hf = H[np.ix_(frei, fest)]
    u = np.linspace(0, 1, n)[:, None]
    gewicht = np.clip(np.minimum((np.arange(n) - fest_a + 1) / rampe, (n - fest_b - np.arange(n)) / rampe), 0, 1)
    gewicht = gewicht * np.clip((bis - np.linspace(0, 1, n)) / 0.12 + 1, 0, 1)
    # Im Ausgangsmodell liegen manche Stränge näher am Knochen, als ihre Form vermuten lässt
    ruhe = {}
    for h in hindernisse:
        ruhe[h] = np.full(n, np.inf)
        if h in ("Femur", "Tibia"):
            for k in range(n):
                f = OBERFLAECHE[h][0].find_nearest(Vector(linie0[k]))
                d = linie0[k] - np.array(f[0])
                ruhe[h][k] = max(0.0, float(np.sign(d @ np.array(f[1])) * np.linalg.norm(d)))
    wege = []
    c = None
    for i in range(len(WINKEL)):
        pa, pb = A[i](linie0), B[i](linie0)
        if c is None:
            c = pa * (1 - u) + pb * u
        c[:fest_a] = pa[:fest_a]
        c[n - fest_b:] = pb[n - fest_b:]
        for it in range(260 if i == 0 else 120):
            c[frei] = Hi @ (c[frei] - Hf @ c[fest])
            for _ in range(2):
                for h in hindernisse:
                    baumh, lagen = OBERFLAECHE[h]
                    inv = lagen[i].inv()
                    q = inv(c)
                    for k in frei:
                        r = baumh.find_nearest(Vector(q[k]))
                        d = q[k] - np.array(r[0])
                        nrm = np.array(r[1])
                        abst = float(np.linalg.norm(d))
                        innen = d @ nrm < 0
                        richt = nrm if innen or abst < 1e-6 else d / abst
                        wr = lagen[i].R @ richt
                        radius = max(0.0, float((radien[k] @ -wr).max()))
                        noetig = gewicht[k] * (min(dicke * radius, max(ruhe[h][k], 0.3 * radius)) + 0.2 * MM)
                        ist = -abst if innen else abst
                        if ist < noetig:
                            if eben:
                                wr = unit(wr * [0, 1, 1])
                            c[k] = c[k] + wr * (noetig - ist)
        glatt = c.copy()
        for _ in range(3):  # Reste der Kontaktsuche entlang der Linie ausgleichen
            glatt[1:-1] = 0.25 * glatt[:-2] + 0.5 * glatt[1:-1] + 0.25 * glatt[2:]
            glatt[fest] = c[fest]
        wege.append(glatt)
    return glaetten(np.array(wege), sanft)


def spannband(linie0, A, B, hindernisse, radien, richtung, dicke):
    """Flaches Band zwischen zwei Ansatzpunkten: gerade gespannt, mit der Wölbung des Ausgangsmodells.

    Wo ein Knochen oder Meniskus im Weg ist, wölbt sich das ganze Band gleichmäßig nach außen.
    """
    n = len(linie0)
    u = np.linspace(0, 1, n)[:, None]
    richtung = np.asarray(richtung, float)
    sehne0 = linie0[-1] - linie0[0]
    woelbung = linie0 - (linie0[0] * (1 - u) + linie0[-1] * u)
    form = np.sin(np.pi * u)
    linien, hub = [], []
    for i in range(len(WINKEL)):
        pa, pb = A[i](linie0[0]), B[i](linie0[-1])
        c = pa * (1 - u) + pb * u + woelbung @ rot_von_nach(sehne0, pb - pa).T
        noetig = 0.0
        for h in hindernisse:
            baumh, lagen = OBERFLAECHE[h]
            inv = lagen[i].inv()
            for k in range(int(0.25 * n), int(0.7 * n)):  # die Enden liegen am Knochen an
                # von außen nach innen messen, wie weit die Knochenoberfläche nach außen reicht
                o = c[k] + richtung * 0.5
                d = strahl(baumh, inv(o), inv.R @ -richtung, 1.0)
                if d is not None:
                    radius = max(0.0, float((radien[k] @ -richtung).max()))
                    fehlt = 0.5 - d + dicke * radius
                    noetig = max(noetig, fehlt / form[k, 0])
        linien.append(c)
        hub.append(noetig)
    hub = np.maximum(glaetten(hub, 2), 0)
    print("SPANNBAND Woelbung nach aussen mm", (hub[::5] / MM).round(1))
    return np.array([c + a * form * richtung for c, a in zip(linien, hub)])


def bauch(weg, laenge0, anteil, richtung):
    """Entlastete Bänder: ein Teil des Längenüberschusses wird als leichter Bogen sichtbar."""
    out = []
    for c in weg:
        L = bogen(c)[-1]
        ziel = L + max(0.0, anteil * (laenge0 - L))
        form = np.sin(np.pi * np.linspace(0, 1, len(c)))[:, None] ** 2 * np.asarray(richtung, float)
        lo, hi = 0.0, 0.15
        for _ in range(30):
            m = (lo + hi) / 2
            if bogen(c + m * form)[-1] < ziel:
                lo = m
            else:
                hi = m
        out.append(c + lo * form)
    return np.array(out)


KETTEN = []  # (Name, Schläuche, Mittellinie Ausgang, Linien je Winkel, Drehungen, Querfaktor, Zahl der Knochen)


def kette(name, schlaeuche, linie0, linien, R_a, R_b, quer=None, knochen=8):
    dreh = [rahmen(linie0, linien[i], R_a[i], R_b[i]) for i in range(len(WINKEL))]
    if quer is None:
        quer = np.ones((len(WINKEL), len(linie0)))
    KETTEN.append(dict(name=name, schlaeuche=schlaeuche, linie0=linie0, linien=np.array(linien), dreh=dreh, quer=quer, knochen=knochen))


def drehungen(lagen):
    return [l.R for l in lagen]


# --- Kreuzbänder. Die Ansätze am Oberschenkel sitzen 4 mm (vorderes) und 3 mm (hinteres) weiter vorn. So bleiben
#     beide Bänder fast gleich lang, und das hintere ist bei 90° am straffsten.
VKB_ANSATZ = [Lage(t=[0, -4.0 * MM, 0]) for _ in WINKEL]
HKB_ANSATZ = [Lage(t=[0, -3.0 * MM, 1.0 * MM]) for _ in WINKEL]
for name, kn, A in (("vorderes_kreuzband", "VKB", VKB_ANSATZ), ("hinteres_kreuzband", "HKB", HKB_ANSATZ)):
    l0 = gleichmaessig(mittellinie(name))
    h = Schlauch(name, l0)
    # Das hintere läuft frei durch die Grube zwischen den Rollen; an deren Innenwand würde es sonst ab 95° hängen bleiben
    w = seil(l0, A, TIB, 2, 2, ["Femur", "Tibia"] if kn == "VKB" else ["Tibia"], halbmesser(l0, [h]), steif=4, dicke=0.4)
    kette(kn, [h], l0, w, drehungen(A), drehungen(TIB), knochen=6)

# --- Seitenbänder: straff in Streckung, beim Beugen leicht gebogen
for name, kn, men, aussen in (("inneres_seitenband", "Innenband", "Innenmeniskus", 1), ("aeusseres_seitenband", "Aussenband", "Aussenmeniskus", -1)):
    l0 = gleichmaessig(mittellinie(name))
    h = Schlauch(name, l0)
    ab = np.array([1.5 * MM if aussen > 0 else 0.0, 0, 0])  # das Innenband liegt außen auf dem Knochen auf
    w = spannband(l0, FEM, TIB, ["Femur", "Tibia", men], halbmesser(l0, [h]), [aussen, 0, 0], dicke=0.6) + ab
    w = bauch(w, bogen(w[0])[-1], 0.08 if aussen > 0 else 0.15, [aussen, 0, 0])  # das Außenband wird lockerer
    kette(kn, [h], l0, w, drehungen(FEM), drehungen(TIB), knochen=8)

# --- Kniescheibenband: feste Länge, gerade von der Kniescheibe zum Schienbeinhöcker
l0 = gleichmaessig(mittellinie("patellaband"))
h = Schlauch("patellaband", l0)
w = seil(l0, PAT, TIB, 6, 5, ["Tibia", "Femur"], halbmesser(l0, [h]), steif=6)
kette("Patellaband", [h], l0, w, drehungen(PAT), drehungen(TIB), knochen=8)
PB_WEG = w

# --- Wadenmuskel: zwei Köpfe, hinten am Oberschenkelknochen entspringend
for teil, kn in zip(teile("wadenmuskel"), ("Wade_aussen", "Wade_innen")):
    l0 = gleichmaessig(mittellinie("wadenmuskel", teil))
    h = Schlauch("wadenmuskel", l0, teil)
    w = seil(l0, FEM, TIB, 1, 6, ["Femur", "Tibia"], halbmesser(l0, [h]), steif=60, rampe=10, dicke=0.7, eben=True, sanft=2)
    L = np.array([bogen(c)[-1] for c in w])
    quer = np.sqrt(L[0] / L)[:, None] * np.ones((1, N))
    kette(kn, [h], l0, w, drehungen(FEM), drehungen(TIB), quer, knochen=11)


# --- Strecker und Beuger: Sehne fester Länge, der Muskel darüber dehnt oder verkürzt sich.
#     Das abgeschnittene obere Ende gleitet ein Stück mit, weil nur der untere Teil des Muskels zu sehen ist.
MITGLEITEN = 0.4
VOLUMEN = 0.4  # 0.5 wäre volumentreu; etwas weniger, weil das obere Ende offen ist


def muskelzug(kn, sehne, muskel, muskelteile, unten, hindernisse, fest, steif, knochen, bis):
    sl = mittellinie(sehne)
    if sl[0][2] > sl[-1][2]:
        sl = sl[::-1]  # von der Ansatzstelle nach oben
    ml = np.mean([mittellinie(muskel, t) for t in muskelteile], axis=0) if len({len(ringe(muskel, t)) for t in muskelteile}) == 1 else np.mean([gleichmaessig(mittellinie(muskel, t), 28) for t in muskelteile], axis=0)
    if ml[0][2] > ml[-1][2]:
        ml = ml[::-1]
    linie = np.vstack([sl, ml[ml[:, 2] > sl[-1][2] + 0.06]])
    for _ in range(6):
        linie[1:-1] = 0.25 * linie[:-2] + 0.5 * linie[1:-1] + 0.25 * linie[2:]
    l0 = gleichmaessig(linie)
    s0 = bogen(l0)
    hs = Schlauch(sehne, l0)
    hm = [Schlauch(muskel, l0, t) for t in muskelteile]
    beginn = min(h.s[h.teil].min() for h in hm)  # hier geht die sichtbare Sehne in den Muskel über
    radien = halbmesser(l0, [hs] + hm)
    oben = [Lage() for _ in WINKEL]
    w = seil(l0, unten, oben, fest, 1, hindernisse, radien, steif=steif, bis=bis)
    zug = np.array([bogen(c)[-1] for c in w])
    richt = unit(l0[-1] - l0[-4])
    oben = [Lage(t=-richt * MITGLEITEN * (z - zug[0])) for z in zug]
    w = seil(l0, unten, oben, fest, 1, hindernisse, radien, steif=steif, bis=bis)
    L = np.array([bogen(c)[-1] for c in w])
    eins = [np.eye(3)] * len(WINKEL)
    # Sehne: Bogenlänge unverändert ab der Ansatzstelle
    kette(kn + "sehne", [hs], l0, [abtasten(c, s0) for c in w], drehungen(unten), eins, knochen=knochen)
    # Muskel: bis zum Übergang wie die Sehne, darüber gleichmäßig gedehnt, Volumen bleibt erhalten
    bezug = L[0]
    linien, quer = [], []
    for c, Li in zip(w, L):
        lam = (Li - beginn) / (s0[-1] - beginn)
        s = np.where(s0 < beginn, s0, beginn + (s0 - beginn) * lam)
        linien.append(abtasten(c, s))
        u = np.clip((s0 - beginn) / (0.25 * (s0[-1] - beginn)), 0, 1)
        lam0 = (bezug - beginn) / (s0[-1] - beginn)
        quer.append(1 + ((lam0 / lam) ** VOLUMEN - 1) * u * u * (3 - 2 * u))
    kette(kn + "muskel", hm, l0, linien, drehungen(unten), eins, np.array(quer), knochen=knochen)
    print(f"{kn}: Muskel {bogen(linien[0])[-1]/MM - beginn/MM:.0f} -> {bogen(linien[-1])[-1]/MM - beginn/MM:.0f} mm, oberes Ende gleitet {MITGLEITEN*(zug[-1]-zug[0])/MM:.0f} mm")


muskelzug("Streck", "quadrizepssehne", "streckmuskulatur", teile("streckmuskulatur"), PAT, ["Femur"], 5, 12, 9, bis=0.45)
bt = teile("beugemuskulatur")
muskelzug("Beuge_aussen_", "beugesehne_aussen", "beugemuskulatur", [bt[0]], TIB, ["Femur", "Tibia"], 1, 6, 8, bis=0.6)
muskelzug("Beuge_innen_", "beugesehne_innen", "beugemuskulatur", [bt[1]], TIB, ["Femur", "Tibia"], 1, 6, 8, bis=0.6)

# --- Fettkörper: füllt den Raum hinter dem Kniescheibenband und wird beim Beugen flacher
fett0 = V["hoffa_fettkoerper"].mean(0)
fett_tiefe = float(np.ptp(V["hoffa_fettkoerper"][:, 1]))
fett_roh = []
for i in range(len(WINKEL)):
    c = PB_WEG[i]
    m = c[int(N * 0.38)]
    t = unit(c[int(N * 0.52)] - c[int(N * 0.24)])
    n = unit(np.cross([1.0, 0, 0], t))  # vom Band zum Gelenk
    platz = []
    for dx in (-0.06, 0.0, 0.06):
        for dt in (-0.07, 0.0, 0.07):
            o = m + np.array([dx, 0, 0]) + t * dt + n * 0.03
            for h in ("Femur", "Tibia"):
                tree, lagen = OBERFLAECHE[h]
                inv = lagen[i].inv()
                r = strahl(tree, inv(o), inv.R @ n, 0.4)
                if r is not None:
                    platz.append(r)
    tiefe = max(min(platz + [1.2 * fett_tiefe]), 0.55 * fett_tiefe)  # weich: darf sich leicht eindrücken
    fett_roh.append(np.concatenate([m + n * (0.03 + tiefe / 2), [tiefe / fett_tiefe, math.atan2(-t[1], -t[2])]]))
fett_roh = glaetten(np.array(fett_roh), 2)
print("FETTKOERPER Dicke relativ", fett_roh[::5, 3].round(2))

# ================================================================ 4. Rig aufbauen und ausgeben
STARR = {
    "oberschenkelknochen": "Femur", "gelenkknorpel_oberschenkel": "Femur",
    "schienbein": "Tibia", "wadenbein": "Tibia", K: "Tibia",
    "kniescheibe": "Patella", "gelenkknorpel_kniescheibe": "Patella",
    "innenmeniskus": "Meniskus_Innen", "aussenmeniskus": "Meniskus_Aussen",
    "hoffa_fettkoerper": "Hoffa",
}


def mat(R, t, s=(1, 1, 1)):
    M = np.eye(4)
    M[:3, :3], M[:3, 3] = R * np.asarray(s), t
    return M


# Lage jedes Knochens je Winkel als 4x4-Matrix, bezogen auf die Ausgangsnetze
POSE = {}
ORT = {"Femur": [0, 0, 0.3], "Tibia": [0, 0.068, 0.325], "Patella": list(pk_mitte), "Meniskus_Innen": [0.17, 0.04, 0.02], "Meniskus_Aussen": [-0.19, -0.02, 0.02]}
starre_lagen = {
    "Femur": FEM, "Tibia": TIB, "Patella": PAT,
    "Meniskus_Innen": [t @ m for t, m in zip(TIB, MEN["innenmeniskus"])],
    "Meniskus_Aussen": [t @ m for t, m in zip(TIB, MEN["aussenmeniskus"])],
}
BIND = {}  # Bindematrix im Ausgangsnetz
for b, lagen in starre_lagen.items():
    BIND[b] = mat(np.eye(3), ORT[b])
    POSE[b] = [l.matrix() @ BIND[b] for l in lagen]
BIND["Hoffa"] = mat(np.eye(3), fett0)
POSE["Hoffa"] = [mat(rot_x(-q[4]), q[:3], (1.0, q[3], 1.0)) for q in fett_roh]


def grundrahmen(t):
    x = unit(np.cross(t, [0, 1.0, 0.02]))
    return np.column_stack([x, t, np.cross(x, t)])


def gewichte(x, anzahl):
    """Einfluss der Knochen an der Stelle x der Kette: quadratisch weich, an den Enden linear."""
    j = int(round(x))
    t = x - j
    if 0 < j < anzahl - 1:
        return [(j - 1, 0.5 * (0.5 - t) ** 2), (j, 0.75 - t * t), (j + 1, 0.5 * (0.5 + t) ** 2)]
    a = min(int(x), anzahl - 2)
    return [(a, 1 - (x - a)), (a + 1, x - a)]


GEWICHT = {n: {} for n in OBJ if n not in STARR}
for k in KETTEN:
    s0 = bogen(k["linie0"])
    stellen = np.linspace(0, len(s0) - 1, k["knochen"]).round().astype(int)
    t0 = tangenten(k["linie0"])
    namen = [f"{k['name']}_{j:02d}" for j in range(len(stellen))]
    for b, e in zip(namen, stellen):
        F0 = grundrahmen(t0[e])
        BIND[b] = mat(F0, k["linie0"][e])
        POSE[b] = []
        for i in range(len(WINKEL)):
            L = bogen(k["linien"][i])
            a, z = max(0, e - 1), min(len(s0) - 1, e + 1)
            laengs = (L[z] - L[a]) / (s0[z] - s0[a])
            q = k["quer"][i][e]
            POSE[b].append(mat(k["dreh"][i][e] @ F0, k["linien"][i][e], (q, laengs, q)))
    for h in k["schlaeuche"]:
        lage = np.interp(h.s[h.teil], s0[stellen], np.arange(len(stellen)))
        for v, x in zip(h.teil, lage):
            GEWICHT[h.name][int(v)] = [(namen[j], w) for j, w in gewichte(x, len(stellen))]

# Querband: hängt an den Vorderrändern beider Menisken
qb = OBJ["querband"]
gr = {g.index: g.name for g in qb.vertex_groups}
for v in qb.data.vertices:
    GEWICHT["querband"][v.index] = [(gr[g.group], g.weight) for g in v.groups]


def verformt(name, i):
    p = np.c_[V[name], np.ones(len(V[name]))]
    if name in STARR:
        b = STARR[name]
        return (p @ (POSE[b][i] @ np.linalg.inv(BIND[b])).T)[:, :3]
    T = {}
    out = np.zeros((len(p), 3))
    for v, w in GEWICHT[name].items():
        summe = sum(x for _, x in w)
        for b, x in w:
            if b not in T:
                T[b] = POSE[b][i] @ np.linalg.inv(BIND[b])
            out[v] += x / summe * (T[b] @ p[v])[:3]
    return out


# Die Ruhelage des neuen Modells ist die Streckung (0°)
RUHE = {n: verformt(n, 0) for n in OBJ}


def bewegt(name, i):
    """Verformung ab der Ruhelage, wie Blender und three.js sie rechnen."""
    p = np.c_[RUHE[name], np.ones(len(RUHE[name]))]
    paare = [[(STARR[name], 1.0)]] * len(p) if name in STARR else [GEWICHT[name][v] for v in range(len(p))]
    T, out = {}, np.zeros((len(p), 3))
    for v, w in enumerate(paare):
        summe = sum(x for _, x in w)
        for b, x in w:
            if b not in T:
                T[b] = POSE[b][i] @ np.linalg.inv(POSE[b][0])
            out[v] += x / summe * (T[b] @ p[v])[:3]
    return out


def ohne_skala(M):
    R = M[:3, :3] / np.linalg.norm(M[:3, :3], axis=0)
    return mat(R, M[:3, 3])


bpy.context.scene.frame_set(0)
for o in OBJ.values():
    if o.data.shape_keys:
        o.shape_key_clear()
    o.modifiers.clear()
    o.vertex_groups.clear()
    o.parent = None
    o.matrix_world = Matrix()
    o.data.vertices.foreach_set("co", RUHE[o.name].ravel())
    o.data.update()
for akt in list(bpy.data.actions):
    bpy.data.actions.remove(akt)

arm_alt.animation_data_clear()
arm_alt.data.pose_position = "POSE"
bpy.context.view_layer.objects.active = arm_alt
arm_alt.hide_set(False)
arm_alt.hide_viewport = False
bpy.ops.object.mode_set(mode="EDIT")
eb = arm_alt.data.edit_bones
for b in list(eb):
    eb.remove(b)
wurzel = eb.new("Root")
wurzel.head, wurzel.tail = (0, 0, 0), (0, 0, 0.2)
for b in POSE:
    e = eb.new(b)
    e.head, e.tail = (0, 0, 0), (0, 0.05 if "_" in b and b not in STARR.values() else 0.12, 0)
    e.parent = wurzel
    e.use_connect = False
    e.matrix = Matrix(ohne_skala(POSE[b][0]))
bpy.ops.object.mode_set(mode="POSE")

ruhe_inv = {b: np.linalg.inv(np.array(arm_alt.data.bones[b].matrix_local)) for b in POSE}
ruhe_skala = {b: np.linalg.norm(POSE[b][0][:3, :3], axis=0) for b in POSE}
for b, lagen in POSE.items():
    pb = arm_alt.pose.bones[b]
    pb.rotation_mode = "QUATERNION"
    vor = None
    for th, M in zip(WINKEL, lagen):
        P = M.copy()
        P[:3, :3] = P[:3, :3] / ruhe_skala[b]
        loc, q, sk = Matrix(ruhe_inv[b] @ P).decompose()
        if vor is not None and vor.dot(q) < 0:
            q.negate()
        vor = q.copy()
        pb.location, pb.rotation_quaternion, pb.scale = loc, q, sk
        for pfad in ("location", "rotation_quaternion", "scale"):
            pb.keyframe_insert(pfad, frame=th)
bpy.ops.object.mode_set(mode="OBJECT")
akt = arm_alt.animation_data.action
akt.name = f"Kniebeugung_0_{ENDE}"
for schicht in akt.layers:
    for streifen in schicht.strips:
        for beutel in streifen.channelbags:
            for fc in beutel.fcurves:
                for kp in fc.keyframe_points:
                    kp.interpolation = "LINEAR"

bpy.context.scene.frame_set(0)
bpy.context.view_layer.update()
for n, o in OBJ.items():
    if n in STARR:
        o.parent = arm_alt
        o.parent_type = "BONE"
        o.parent_bone = STARR[n]
        bpy.context.view_layer.update()
        o.matrix_world = Matrix()
    else:
        o.parent = arm_alt
        o.parent_type = "OBJECT"
        gruppen = {}
        for v, w in GEWICHT[n].items():
            summe = sum(x for _, x in w)
            for b, x in w:
                if x > 1e-4:
                    gruppen.setdefault(b, []).append((v, x / summe))
        for b, eintraege in gruppen.items():
            g = o.vertex_groups.new(name=b)
            for v, x in eintraege:
                g.add([v], x, "REPLACE")
        m = o.modifiers.new("Armature", "ARMATURE")
        m.object = arm_alt
bpy.context.view_layer.update()

# Gegenprobe: Blender muss dieselbe Verformung zeigen wie die Rechnung
for i in (0, 10, 20, 30, 33):
    bpy.context.scene.frame_set(WINKEL[i])
    dg = bpy.context.evaluated_depsgraph_get()
    schlimm = 0
    for n, o in OBJ.items():
        e = o.evaluated_get(dg)
        me = e.to_mesh()
        v = np.empty(len(me.vertices) * 3)
        me.vertices.foreach_get("co", v)
        M = np.array(e.matrix_world)
        v = v.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
        schlimm = max(schlimm, np.abs(v - bewegt(n, i)).max())
        e.to_mesh_clear()
    print(f"GEGENPROBE {WINKEL[i]} Grad: groesste Abweichung {schlimm/MM:.3f} mm")
bpy.context.scene.frame_set(0)

# Die offenen Muskelenden lagen mit allen Ecken auf einem Texturpunkt im dunklen Schattenstreifen und wirkten schwarz.
# Sie bekommen eine saubere rote Stelle der Muskeltextur; die blassen Enden an den Sehnen bleiben.
for n in ("streckmuskulatur", "beugemuskulatur", "wadenmuskel"):
    me = OBJ[n].data
    uv = me.uv_layers[0].data
    for p in me.polygons:
        ecken = np.array([uv[l].uv for l in p.loop_indices])
        if np.ptp(ecken, axis=0).max() > 1e-5 or ecken[0][1] < 0.5:
            continue
        for l in p.loop_indices:
            co = me.vertices[me.loops[l].vertex_index].co
            uv[l].uv = (0.79 + 0.03 * math.sin(co.x * 8), 0.75 + 0.1 * math.sin(co.y * 8))

bpy.context.scene.frame_start, bpy.context.scene.frame_end = 0, ENDE
bpy.ops.wm.save_as_mainfile(filepath=ZIEL + "/knie.blend", compress=True, copy=True)
for o in bpy.data.objects:
    o.select_set(o in OBJ.values() or o == arm_alt)
bpy.ops.export_scene.gltf(
    filepath=ZIEL + "/knie.glb", export_format="GLB", use_selection=True, export_yup=True,
    export_animations=True, export_animation_mode="ACTIVE_ACTIONS",
    export_nla_strips_merged_animation_name=f"Kniebeugung_0_{ENDE}", export_frame_range=True, export_frame_step=2, export_force_sampling=True,
    export_optimize_animation_size=True, export_skins=True, export_morph=False, export_def_bones=False,
    export_image_format="AUTO", export_apply=False, export_extras=False, export_cameras=False, export_lights=False,
)
print("FERTIG")
