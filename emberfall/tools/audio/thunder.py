"""曜鸣. Close, dry martial arts foley with an electric arc and a second, leonine voice."""
from __future__ import annotations

import numpy as np
from scipy import signal

from dsp import (SR, TAU, add, curve, filt, gate, hz, noise, phase, rng, samples,
                 time, unit)
from sfx import grit, knock, master, render_bank, thump

# Length, number of takes, target LUFS of the strongest 50 ms.
CUES = {
    'lionJab': (.232, 2, -13.5), 'lionCross': (.306, 2, -13.2),
    'lionKick': (.457, 2, -11.5), 'lionDive': (.36, 2, -13.1),
    'lionDash': (.464, 2, -14), 'lionJump': (.317, 2, -15),
    'lionLand': (.312, 2, -14), 'lionUpper': (.618, 2, -12),
    'lionRush': (.49, 1, -12), 'lionSpin': (.825, 1, -13),
    'lionRise': (.49, 1, -13), 'lionSlam': (1.01, 2, -10),
    'lionWave': (.931, 1, -13), 'lionUltimate': (1.376, 1, -11),
    'lionFinish': (1.427, 1, -9.5), 'lionStrike': (.168, 3, -13),
    'lionBeat': (.159, 2, -13), 'lionWhirl': (.18, 2, -13),
    'lionHit': (.274, 3, -9.5), 'lionBoot': (.353, 2, -9.5),
    'lionCrit': (.524, 2, -9), 'lionArmor': (.339, 2, -11),
    'lionParry': (.795, 2, -12), 'lionHurt': (.474, 2, -10),
    'thunder': (1.083, 2, -10.5),
    'lionCharge1': (.329, 1, -14.5), 'lionCharge2': (.371, 1, -14.5),
    'lionCharge3': (.63, 1, -13.7), 'lionArc2': (.32, 1, -13), 'lionArc3': (.409, 1, -13),
}


def breath(d, root, lift=0, lion=False):
    """Wordless exertion. Pulsed airflow through three moving vocal formants.

    A second rough register and a much longer tract give the guardian its voice.
    Change pitch, effort and vowel together rather than repitching a single cry.
    """
    t = time(d)
    u = t/d
    contour = curve(u, 0, .82, .16, 1.12, .35, 1.07, .58, .98, .88, .79, 1, .64)
    pitch = root * (contour + lift * np.sin(u*np.pi*.76))
    pitch *= 1 + noise(t, 4, 57)*(.06 if lion else .027) + .022*np.sin(TAU*21*t)
    p = phase(pitch)
    # Asymmetric closure. The glottis opens briefly and constricts before release.
    cycle = (p / TAU) % 1
    source = np.exp(-((cycle-.235)/.156)**2) - 1.36*np.exp(-((cycle-.48)/.056)**2)
    rough = np.sin(.493*p + .87*np.sin(p*.16))
    source *= 1 + (.61 if lion else .28)*rough
    source += noise(t, 70, 3300)*(.34 if lion else .135)
    source *= curve(u, 0,0, .07,0, .16,1, .46,.87, .65,.78, .87,.25, 1,0)
    source += noise(t, 320, 4200) * curve(u, 0,0, .06,.53, .13,.17, .39,.03, .83,.19, 1,0)
    dark = (475, 1020, 2220)
    opened = (735, 1270, 2590)
    if lion:
        dark, opened = (254, 508, 1090), (416, 793, 1388)
    shape = curve(u, 0,0, .09,.25, .21,.86, .37,1, .63,.67, .95,.03, 1,0)
    x = .24 * filt(source, 46, 300)
    for partials, env in ((dark, 1-shape), (opened, shape)):
        voice = np.zeros_like(t)
        for f, width, gain in zip(partials, (135, 195, 240), (1.16, .89, .61)):
            freq = f*rng.uniform(.96, 1.04)
            b, a = signal.iirpeak(freq, freq/width, fs=SR)
            voice += gain * signal.lfilter(b, a, source)
        x += voice * env
    expel = noise(t, 1100, 6300)*.11*curve(u, 0,0, .046,1, .2,.067, .84,.24, 1,0)
    return unit((np.tanh(x*2.5) + expel) * gate(t, .003, .025))


def piston(d, at, start, end):
    """A puff of air, heavier sleeve ripple and a dry pressure snap at extension."""
    t = time(d)
    u = t/d
    f = start * (end/start)**u
    band = (noise(t, 19, 158)*np.cos(phase(f)) + noise(t, 40, 215)*np.sin(phase(f)))
    env = np.exp(-((t-at) / np.where(t < at, at*.68, (d-at)*.39))**2)
    air = noise(t, 340, 1750)*.64 + noise(t, 1100, 5200)*.37
    air += noise(t, 3750, 9650)*np.exp(-((t-at)/.016)**2)*.45
    buffeting = noise(t, 56, 217)*.93 + .34*noise(t, 80, 420)
    x = env*(air + .89*band) + np.sqrt(env)*buffeting
    return unit(np.tanh(.46*x) * gate(t, .004, .028))


def arc(d, root, rise=False):
    """Branching electrical discharge with a pitch-bending ionized tail."""
    t = time(d)
    u = t/d
    i = u if rise else 1 - u
    p = phase(root * (1 + 1.45*i**2 + noise(t, 5, 46)*.067))
    driver = np.sin(p + .61*np.sin(p*2.98))
    corona = np.tanh(2.4*driver) + noise(t, 340, 1600)*.56
    corona *= 1 + .71*np.cos(p*.27+noise(t, 0, 16))
    sparks = np.zeros_like(t)
    # A few snapped strokes, with irregular reignition along the same path.
    for tick in [d*.01] + list(rng.uniform(.004, d, int(21*d)+1)):
        decay = rng.uniform(.005, .031)
        w = time(decay)
        s = noise(w, 1200, 8700) + .51*noise(w, 480, 1520)
        s *= gate(w, .00018, .002) * np.exp(-w*4/decay)
        add(sparks, tick, s, 3.9)
        add(sparks, tick+rng.uniform(.002,.014), s, -1.78)
    env = (.19 + i**1.5) if rise else np.exp(-3.85*u)
    return unit((filt(corona, 180, 4900)*.58 + sparks)*env*gate(t, .0012, .017))


def crack(d):
    """The short, bright edge of a thunderclap, audible on small speakers."""
    t = time(d)
    snap = noise(t, 1010, 7360) + .43*noise(t, 590, 1680)
    env = np.exp(-5*t/d)
    for start, gain in ((0, .64), (.003, .91), (.011, .71), (.019, .47), (.037, .41)):
        age = t-start
        env += gain*(age >= 0)*np.exp(-np.maximum(0, age)*227)
    return unit(np.tanh(snap*.94) * env * gate(t, .00057, .026))


def palm(d, f, crack):
    """Soft leather slapping a much denser body, with a pair of off-axis taps."""
    t = time(d)
    p = phase(f * (1 + .97*np.exp(-80*t)))
    body = noise(t, 145, 455)*.92 + .44*np.sin(p) + .58*np.sin(1.71*p)
    x = np.tanh(.99*body) * np.exp(-5.4*t/d)
    for i, gain in ((0, 1), (.0036, .65), (.0104, .35)):
        at = i*rng.uniform(.86, 1.16)
        snap = knock(d*.47, 625, 5910, f*3, .06)
        add(x, at, snap, crack*gain)
    return unit(x * gate(t, .00048, .019))


def rumble(d):
    """Rolling low end after the first return stroke. Irregular distant echoes."""
    t = time(d)
    env = np.exp(-3.3*t/d) * (.85 + .15*noise(t, 4, 27))
    x = noise(t, 34, 159)*env + .27*noise(t, 159, 820)*env
    for i in range(5):
        add(x, d*rng.uniform(.04,.15)*(i+1), thump(.32, rng.uniform(31,67), 69, .93), .89/(i+1))
    return unit(x * gate(t, .012, .079))


def coil(d, note):
    """The lion's resonant call, a rough open fifth over a low octave."""
    t = time(d)
    p = phase(hz(note) * (1 + .17*np.exp(-35*t) + .005*noise(t, 2, 10)))
    x = np.sin(p) + .74*np.sin(p*1.501) + .56*np.sin(p*1.997) + .34*np.sin(2.999*p)
    return unit(np.tanh(x*.94) * np.exp(-3.44*t/d)*gate(t, .005, .044))


def effect(name, take, d, target):
    x = np.zeros((samples(d), 2), np.float32)
    space = .146
    side = 1 if take % 2 else -1
    pitch = rng.uniform(.935, 1.06)

    def mix(at, wave, gain=1., pan=0.):
        add(x, at, wave, gain, pan)

    def fist(at, weight=1.):
        mix(at, palm(.152*weight, 169*pitch/weight, 1.32), .87)
        mix(at+.006, thump(.215*weight, 84*pitch/weight, 241, .67), .91)
        mix(at+.022, knock(.097, 278, 1140, 264*pitch, .23), .46, .21*side)

    def bolt(at, length, gain=1.):
        mix(at, crack(.197), 1.19*gain)
        mix(at, arc(length*.46, 395*pitch), .77*gain)
        mix(at+.009, palm(.117, 134, 1.74), .47*gain)
        for s in (-1, 1):
            mix(at+.026+.013*s, arc(length*.73, 225*pitch), .42*gain, s*.81)
            mix(at+.054+.037*s, rumble(length*.93), gain*.56, s*.48)

    if name == 'lionJab':
        mix(0, piston(.203, .064, 715, 169), .91)
        mix(.071, knock(.098, 632, 2970, 395*pitch, .07), .49)
        mix(.083, thump(.118, 121, 136, .83), .46)
        mix(.053, arc(.112, 415), .32, side*.47)
    elif name == 'lionCross':
        mix(0, piston(.236, .074, 955, 126))
        mix(.077, palm(.143, 212, .81), .49)
        mix(.084, arc(.202, 416*pitch), .51, side*.41)
        if take == 0:
            mix(.005, breath(.25, 127), .64)
    elif name in ('lionKick', 'lionDive'):
        high = name == 'lionKick'
        at = .121 if high else .051
        mix(0, piston(d*.88, at, 156 if high else 848, 1030 if high else 86))
        mix(at, thump(.263, 72*pitch, 144, .9), .9)
        mix(at+.007, palm(.137, 123, .92), .55)
        mix(at+.018, arc(.221, 329*pitch), .57, side*.5)
        if take or high:
            mix(.008, breath(.323 if high else .24, 149*pitch, .15 if high else 0), .74)
    elif name in ('lionDash', 'lionJump'):
        dash = name == 'lionDash'
        mix(0, knock(.116, 275, 1960, 242, .33), .64)
        mix(.004, thump(.177, 72, 124, .95), .72)
        mix(.013, piston(d*.87, .058, 815 if dash else 137, 151 if dash else 780))
        mix(.028, arc(d*.75, 316, not dash), .47 if dash else .28, side*.3)
        mix(.036, grit(.167, 527, 3690, 9), .4, -side*.34)
    elif name == 'lionLand':
        mix(.001, thump(.194, 60, 146, .74))
        mix(.012, palm(.142, 114, .8), .65)
        mix(.006, grit(.245, 248, 3180, 18), .77)
        mix(.045, knock(.111, 186, 1060, 249, .26), .52, .32*side)
    elif name == 'lionUpper':
        mix(0, piston(.441, .097, 91, 1280))
        mix(.008, breath(.43, 135*pitch, .45), .89)
        mix(.016, arc(.135, 287, True), .66)
        mix(.112, thump(.369, 51, 197, .47), .88)
        mix(.119, palm(.144, 127, .98), .69)
        mix(.15, arc(.397, 359), .85, side*.56)
        mix(.139, coil(.395, 50), .36)
        space = .227
    elif name == 'lionRush':
        mix(0, piston(.323, .061, 530, 102))
        mix(.004, breath(.36, 133, .18), .89)
        mix(.038, thump(.253, 63, 128, .73), .73)
        mix(.054, arc(.38, 231), .69, .52)
        mix(.083, arc(.33, 372), .6, -.52)
    elif name == 'lionSpin':
        mix(0, breath(.461, 151, .15), .94)
        mix(.002, piston(.362, .071, 165, 745), .87)
        mix(.056, coil(.631, 43), .43)
        for i in range(2):
            mix(.05+i*.21, piston(.485, .149, 465, 92), .65, (.53 if i else -.53))
            mix(.058+i*.21, arc(.448, 217), .58, (-.53 if i else .53))
        space = .228
    elif name == 'lionRise':
        # Preparation for the ground strike. Its landing follows the simulation.
        mix(0, thump(.183, 64, 118, .75))
        mix(0, piston(.269, .052, 89, 844))
        mix(.019, breath(.302, 118, .3), .8)
        mix(.093, arc(.283, 258, True), .68)
        mix(.211, piston(.222, .151, 790, 45), .87)
    elif name == 'lionSlam':
        fist(0, 1.34)
        bolt(.008, .944, 1.18)
        mix(.006, thump(.575, 47, 133, .6), 1.17)
        mix(.019, breath(.495, 85, .14, True), .54)
        for s in (-1, 1):
            mix(.034, grit(.583, 99, 1120, 38), .84, s*.62)
            mix(.148, grit(.573, 540, 4530, 27), .52, s*.78)
        space = .286
    elif name == 'lionWave':
        mix(0, arc(.157, 244, True), .68)
        mix(.006, breath(.468, 145, .29), .85)
        mix(.058, piston(.393, .095, 692, 82))
        mix(.143, palm(.197, 192, 1.7), .92)
        mix(.144, crack(.149), .66)
        mix(.15, thump(.453, 62, 157), 1.1)
        mix(.154, coil(.621, 45), .64)
        for s in (-1, 1):
            mix(.153, arc(.655, 298+s*14), .84, s*.65)
            mix(.19, piston(.504, .079, 814, 135), .46, s*.43)
        space = .29
    elif name == 'lionUltimate':
        # The guardian answers the first shout and shadows the eight live hits.
        mix(0, thump(.331, 46, 126), .86)
        mix(.005, crack(.136), .57)
        mix(.003, breath(.483, 117, .65), .87)
        mix(.018, arc(.261, 215, True), .78)
        mix(.078, piston(.693, .181, 65, 1208))
        mix(.107, breath(1.165, 66, .26, True), .88)
        mix(.262, coil(1.032, 38), .7)
        bolt(.265, .946, .86)
        for s in (-1, 1):
            mix(.425, arc(.752, 204, True), .38, s*.83)
            mix(.299, piston(.788, .082, 978, 86), .52, s*.65)
        space = .29
    elif name == 'lionFinish':
        fist(.001, 1.46)
        bolt(0, 1.31, 1.27)
        mix(.016, thump(.755, 39, 169, .52), 1.13)
        mix(.025, breath(.814, 63, .16, True), .68)
        mix(.03, coil(1.286, 38), .69)
        mix(.124, palm(.292, 134, 1.14), .56)
        for s in (-1, 1):
            mix(.032, grit(.831, 360, 3810, 61), .82, s*.71)
            mix(.104, arc(.973, 179), .51, s*.94)
        space = .35
    elif name in ('lionBeat', 'lionWhirl', 'lionStrike'):
        # These are triggered on each active frame, including air punches.
        whirl = name == 'lionWhirl'
        mix(0, piston(d, .025, 277 if whirl else 730, 1049 if whirl else 86))
        mix(.008, palm(.101, (133 if whirl else 193)*pitch, 1.41), .75)
        mix(.013, thump(.12, 109*pitch, 129, .81), .69)
        if name == 'lionStrike':
            mix(.004, arc(.144, 422*pitch), 1.04)
        elif whirl:
            mix(.03, arc(.121, 252*pitch), .47)
        space = .084
    elif name in ('lionHit', 'lionBoot', 'lionCrit', 'lionArmor'):
        crit, boot = name == 'lionCrit', name == 'lionBoot'
        fist(0, 1.26 if boot else (1.16 if crit else 1.))
        mix(.002, knock(.087, 1860, 7870, 594*pitch, .09), .66)
        mix(.018, grit(.19, 325, 1790, 9), .51, side*.33)
        if crit:
            bolt(.001, .473, 1.)
            mix(.012, thump(.388, 49, 267, .44), .94)
            mix(.03, coil(.434, 50), .46)
            space = .215
        elif name == 'lionArmor':
            mix(.001, knock(.246, 910, 4700, 394*pitch, .71), .83)
            mix(.008, arc(.263, 278), .71)
        elif boot:
            mix(.018, thump(.26, 56, 111, .68), .59)
            mix(.012, palm(.208, 87, 1.), .51)
            mix(.036, arc(.229, 234*pitch), .51)
        else:
            mix(.012, arc(.139, 376*pitch), .49)
    elif name == 'lionParry':
        mix(.002, palm(.141, 254, 1.32), .96)
        mix(.007, thump(.279, 65, 158, .45))
        mix(.016, arc(.342, 476*pitch), .97)
        mix(.026, coil(.592, 57), .54)
        mix(.074, coil(.566, 64), .37)
        mix(.04, piston(.375, .048, 915, 205), .62)
        space = .31
    elif name == 'lionHurt':
        fist(.002)
        mix(0, breath(.396, 115*pitch, -.18), 1.04)
        mix(.032, piston(.246, .05, 421, 82), .48)
    elif name == 'thunder':
        # A close two-pronged crack and the lion's open fifth. The low rolling
        # tail leaves the upper mids free for the skill and its impact.
        mix(.001, arc(.235, 396*pitch), .92)
        mix(.001, crack(.103), .77)
        mix(.009, coil(.796, 50), .53)
        mix(.021, breath(.671, 71*pitch, .29, True), .72)
        bolt(.035, .939, .93)
        mix(.051, thump(.458, 48, 167, .43), .89)
        mix(.111, coil(.741, 57), .36)
        mix(.129, arc(.622, 287*pitch), .65, side*.54)
        mix(.197, rumble(.837), .69, -side*.41)
        space = .283
    elif name in ('lionCharge1', 'lionCharge2', 'lionCharge3'):
        # Ascending D–A–D. Let the fist land before the gauntlet responds.
        note = {'lionCharge1': 62, 'lionCharge2': 69, 'lionCharge3': 74}[name]
        mix(.026, arc(.083, hz(note)*.68, True), .64)
        mix(.077, coil(.239, note), .73)
        mix(.076, knock(.091, 930, 4780, hz(note), .42), .64)
        if name == 'lionCharge3':
            mix(.095, coil(.489, note-12), .46)
            mix(.118, arc(.307, 442), .64, .52)
            mix(.125, arc(.357, 294), .64, -.52)
        space = .26
    elif name in ('lionArc2', 'lionArc3'):
        # The simulation resolves a whole chain on one tick. Space the two
        # returns by ear, preserving the separately panned hit positions.
        second = name == 'lionArc2'
        at = .058 if second else .119
        mix(at-.021, arc(.037, 214 if second else 324, True), .59)
        mix(at, crack(.113), .93)
        mix(at+.004, arc(.223, 314 if second else 487), 1.12)
        mix(at+.006, thump(.145, 94 if second else 105, 139), .86)
        mix(at+.014, coil(.186, 57 if second else 62), .49)
        space = .22
    else:
        raise KeyError(name)
    # Make room for the following strikes without turning down the attack.
    if name in ('lionSlam', 'lionFinish', 'lionCrit', 'lionParry', 'thunder'):
        x *= curve(time(d), 0,1, .072,1, .254,.72, .46,.59, d,.49)[:, None]
    if name == 'lionUltimate':
        x *= curve(time(d), 0,1, .35,1, .53,.73, .74,.61, d,.43)[:, None]
    x += .29*filt(x, 1070, 7940)
    return master(x, d, target, space)


def render(verbose=False):
    render_bank('thunder', CUES, effect, 7351, verbose)
