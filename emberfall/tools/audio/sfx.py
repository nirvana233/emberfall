"""Arcade foley: friction, ringing steel, earth, ice, sparks, charms, and reward cues."""
from __future__ import annotations

import numpy as np
from dsp import (TAU, SR, add, curve, db, db_gain, filt, gate, hz, max_loudness, mp3, noise,
                 phase, rng, room, samples, seed, time, unit)

# Duration, number of distinct takes, loudest 50 ms in LUFS.
CUES = {
    'swing': (.37, 3, -13.5), 'heavy': (.55, 2, -11.5), 'hit': (.32, 3, -9.5),
    'crit': (.63, 2, -9), 'hurt': (.52, 2, -10), 'parry': (.85, 2, -12),
    'dash': (.53, 2, -14), 'jump': (.36, 2, -15), 'land': (.31, 2, -14),
    'step': (.18, 4, -16), 'launch': (.59, 2, -12), 'slam': (.85, 2, -10),
    'skill': (.85, 2, -13), 'ultimate': (1.34, 1, -11), 'magic': (.84, 2, -15),
    'projectile': (.48, 2, -15), 'danger': (.68, 2, -14), 'enemyHit': (.39, 2, -12),
    'enemyDown': (.68, 2, -12), 'boss': (1.64, 1, -11), 'bossDown': (2.22, 1, -10),
    'coin': (.45, 3, -14), 'loot': (.64, 2, -14), 'potion': (.88, 2, -15),
    'equip': (.53, 2, -14), 'upgrade': (1.18, 1, -12), 'level': (1.48, 1, -12),
    'portal': (1.41, 1, -14), 'clear': (1.35, 1, -13),
    'victory': (3.12, 1, -11.8), 'defeat': (2.88, 1, -13),
    'hover': (.17, 1, -19), 'click': (.23, 2, -17), 'open': (.35, 1, -17),
    'close': (.33, 1, -17), 'error': (.37, 1, -16),
    'rush': (.59, 1, -12), 'spin': (.88, 1, -13), 'wave': (.92, 1, -13),
    'finish': (1.24, 1, -9.5), 'armor': (.29, 2, -11), 'flurry': (.17, 3, -13),
    'quake': (1.1, 1, -10.5), 'blessing': (1.536, 1, -12.5),
    'round': (1.733, 1, -12), 'bell': (.836, 1, -12),
    'point': (1.529, 1, -12), 'knockout': (.948, 1, -9.5),
}


def swish(d, f0, f1, peak=.3, grit=.4):
    """A moving air band plus a darker pressure wave and blade whistle."""
    t = time(d)
    u = t / d
    p = phase(f0 * (f1/f0)**u)
    env = np.exp(-((u-peak)/np.where(u < peak, .17, .32))**2)
    air = noise(t, 120, 6800) * .32 + noise(t, 1800, 10500) * grit * .27
    air += noise(t, 25, 230)*np.cos(p) + noise(t, 25, 230)*np.sin(p)
    pressure = noise(t, 62, 235) * np.exp(-((u-peak-.04) / .23)**2)
    wave = .52 * pressure + env * (air + .39 * np.sin(p*.52))
    return unit(wave * gate(t, .009, .027))


def clang(d, root, brightness=.55, ring=True):
    t = time(d)
    x = .17*noise(t, 2100, 9500)*np.exp(-115*t)
    for i, ratio in enumerate([1, 1.487, 2.035, 2.635, 3.98, 4.084, 5.36, 6.833, 8.122, 9.41]):
        f = root * ratio * rng.uniform(.996, 1.004)
        if f > 12200:
            break
        decay = (4.4 if ring else 8.5) * (1 + .14*i)
        gain = (1 + i*.38) ** (-1.55 + brightness)
        p = TAU*f*(t + .00006 * (1 - np.exp(-t*210)))
        x += gain * np.sin(p + rng.random()*TAU) * np.exp(-t*decay/d)
    return unit(x * gate(t, .00065, d*.13))


def thump(d, base=60, start=225, rough=.4):
    t = time(d)
    p = phase(base + start*np.exp(-t*70) + 29*np.exp(-t*14))
    x = np.sin(p) + .3*np.sin(1.97*p) + noise(t, 60, 300)*rough
    x = np.tanh(x * 1.85)*np.exp(-4.8*t/d)
    return unit(x * gate(t, .0017, .026))


def knock(d, lo, hi, pitch, wood=.5):
    t = time(d)
    grain = noise(t, lo, hi) * np.exp(-6.5*t/d)
    p = TAU*pitch*t
    x = (np.sin(p) + .57*np.sin(p*2.38) + .37*np.sin(p*4.18))*np.exp(-7.6*t/d)
    x = x * wood + grain * (1 - wood)
    return unit(np.tanh(1.3*x) * gate(t, .0004, .014))


def glint(d, f, soft=.6):
    t = time(d)
    p = TAU*f*t
    x = np.zeros_like(t)
    for ratio, gain, fall in [(1, 1, 4.15), (2.002, .52, 6), (2.999, .26, 8), (4.025, .15, 14)]:
        x += gain*np.sin(p*ratio)*np.exp(-fall*t/d)
    x += (1-soft)*.4*noise(t, 2300, 10400)*np.exp(-140*t)
    return unit(x * gate(t, .001 + .006*soft, .045))


def gliss(d, f0, f1):
    t = time(d)
    p = phase(f0 * np.exp(np.log(f1/f0)*t/d))
    x = np.sin(p) + .23*np.sin(p*2.003) + .21*np.sin(p*3.004)
    return unit(x * np.sin(np.pi*t/d)**1.3)


def grit(d, lo, hi, rate=23):
    """Irregular sparks or loose pebbles, not constant noise."""
    t = time(d)
    x = np.zeros_like(t)
    for _ in range(rate):
        i = rng.uniform(0, d)
        length = rng.uniform(.012, .057)
        n = knock(length, lo, hi, rng.uniform(lo, min(hi, lo*4.2)), .24)
        add(x, i, n, rng.uniform(.15, .93)*np.exp(-2.7*i/d))
    return unit(x * gate(t, .006, .04))


def roar(d, root, falling=False):
    t = time(d)
    u = t/d
    if falling:
        pitch = 1.6 - u*.99
    else:
        pitch = 1 + .64*np.sin(u*3.44)
    p = phase(root * pitch * (1 + .034*np.sin(t*64) + noise(t, 5, 40)*.024))
    raw = sum(np.sin(i*p + i*2.24) / (i**.42) for i in range(1, 19))
    raw += noise(t, 38, 1060)*1.14
    env = curve(u, 0,0, .087,1, .34,.85, .52,.93, .78,.49, 1,0)
    x = filt(np.tanh(raw), 36, 3600) * env * (.83 + .17*np.sin(p*.39))
    return unit(x)


def chord(d, notes):
    t = time(d)
    x = np.zeros_like(t)
    for note in notes:
        f = hz(note)
        for j in (-1, 1):
            p = TAU*t*f*(1 + .0029*j)
            for k in range(1, 8):
                x += np.sin(k*p + k*.3) / k**1.35
    env = curve(t/d, 0,0, .046,1, .25,.61, .51,.52, .75,.29, 1,0)
    return unit(filt(x, 100, 4600) * env)


def effect(name, take, duration, target):
    x = np.zeros((samples(duration), 2), np.float32)
    dry = lambda at, wave, volume=1, pan=0: add(x, at, wave, volume, pan)
    tint = [1, .89, 1.135, .955][take]
    space = .12

    def shimmer(at, notes, interval, volume=.36, d=.38):
        for i, key in enumerate(notes):
            dry(at+i*interval, glint(d, hz(key), .76), volume, (-1)**i*.35)

    def land(at, volume=1):
        dry(at, thump(.225, 77, 124), .64*volume)
        dry(at, knock(.118, 120, 4200, 230, .16), .7*volume)
        dry(at+.014, knock(.15, 210, 1700, 322, .22), .47*volume)
        dry(at+.024, grit(.2, 1100, 7600, 16), .4*volume)

    def contact(at, volume=1, steel=.34):
        dry(at, thump(.196, 72, 252), .82*volume)
        dry(at, knock(.119, 620, 11700, 326, .31), .98*volume)
        dry(at+.006, knock(.15, 93, 2900, 235, .19), .76*volume)
        dry(at+.012, clang(.29, 767*tint, .32, False), steel*volume)
        dry(at+.018, swish(.145, 840, 115, .18), .48*volume)
        dry(at+.024, grit(.22, 2600, 10000, 20), .25*volume)

    def smash(at, volume=1):
        dry(at, thump(.61, 47, 314, .75), .97*volume)
        dry(at, knock(.26, 72, 4520, 164, .2), .97*volume)
        dry(at+.012, knock(.29, 630, 10220, 223, .16), .65*volume)
        dry(at+.025, swish(.51, 462, 65, .17), .84*volume)
        dry(at+.045, grit(.61, 410, 6320, 38), .53*volume, .27)
        dry(at+.054, grit(.58, 220, 4900, 30), .39*volume, -.27)

    if name == 'swing':
        dry(0, swish(.23, 1450*tint, 145*tint, .26, .8))
        dry(.018, swish(.176, 3740*tint, 240, .31, 1), .47)
        dry(.025, clang(.276, 1020*tint, .2, False), .16)
        dry(.014, thump(.138, 112, 126), .32)
    elif name == 'heavy':
        dry(0, swish(.364, 1120, 93, .27, 1))
        dry(.024, swish(.257, 3200, 182, .28, 1.1), .85)
        dry(.068, thump(.305, 60, 173), .52)
        dry(.04, clang(.405, 567*tint, .25), .2)
        dry(.091, grit(.28, 1100, 8120, 18), .23)
    elif name == 'hit':
        contact(0)
    elif name == 'crit':
        contact(0, 1, .68)
        dry(.013, clang(.52, 1090*tint, .75), .53)
        dry(.024, thump(.41, 52, 180, .55), .93)
        dry(.042, grit(.41, 3200, 10600, 33), .44)
        dry(.012, gliss(.126, 2000, 390), .25)
    elif name == 'hurt':
        land(0)
        dry(0, thump(.37, 62, 263), .86)
        dry(.005, knock(.145, 300, 8200, 155, .42))
        dry(.016, roar(.32, 102*tint, True), .41)
        dry(.029, clang(.31, 428, .13, False), .16)
    elif name == 'parry':
        dry(0, knock(.16, 1000, 12000, 690), .84)
        dry(.004, clang(.77, 1042*tint, .6))
        dry(.008, clang(.63, 702*tint, .48), .47)
        dry(.018, thump(.234, 99, 220), .6)
        dry(.023, grit(.35, 2210, 9600, 31), .39)
        dry(.044, gliss(.17, 914, 2100), .13)
        space = .23
    elif name == 'dash':
        dry(0, swish(.384, 2330, 100, .22, .97))
        dry(.04, swish(.29, 370, 1550, .26, .36), .36)
        dry(.016, grit(.31, 740, 7800, 18), .42)
        dry(.012, thump(.2, 83, 97), .48)
        dry(.092, clang(.29, 1618, .17, False), .11)
    elif name == 'jump':
        land(0, .53)
        dry(.013, swish(.29, 250, 1500, .28), .79)
    elif name == 'land':
        land(0)
    elif name == 'step':
        dry(0, knock(.068, 75, 3400, 284*tint, .37), .95)
        dry(.013, knock(.087, 80, 710, 148*tint, .27), .78)
        dry(.014, grit(.129, 1250, 9100, 12), .26)
        dry(.033, swish(.117, 1300, 390, .19), .28)
        space = .053
    elif name == 'launch':
        dry(0, swish(.31, 130, 3950, .38), .96)
        dry(.01, thump(.26, 68, 216), .7)
        dry(.028, gliss(.231, 206, 1060), .21)
        dry(.067, clang(.372, 1080*tint, .32), .4)
        dry(.089, swish(.295, 850, 1900, .17), .51)
        dry(.125, grit(.328, 2240, 12340, 22), .21)
    elif name == 'slam':
        smash(0)
        dry(.034, clang(.46, 334, .43), .39)
        dry(.069, thump(.46, 57, 103), .52)
        space = .25
    elif name == 'skill':
        dry(0, clang(.48, 622*tint, .35), .48)
        dry(.017, swish(.42, 130, 2780, .44), .86, -.15)
        dry(.012, gliss(.228, 188, 712), .26)
        dry(.112, swish(.41, 1790, 134, .2), .87, .15)
        dry(.147, thump(.373, 74, 240), .41)
        shimmer(.16, [81, 88, 93], .041, .16)
        space = .22
    elif name == 'rush':
        # A flame front for the moving attack, individual cuts triggered by the sim.
        dry(0, thump(.38, 62, 141), .69)
        dry(0, swish(.369, 1060, 130, .21, 1.2), 1)
        dry(.012, swish(.344, 2450, 531, .35, 1.3), .72)
        dry(.035, grit(.38, 1160, 10500, 52), .52, -.32)
        dry(.079, grit(.418, 2420, 11700, 43), .38, .29)
        dry(.049, roar(.392, 76, True), .46)
    elif name == 'spin':
        dry(0, swish(.66, 145, 960, .41), .9)
        dry(.023, swish(.664, 1550, 439, .53), .57)
        for i in range(4):
            dry(.021+.156*i, swish(.244, 2140, 210, .32), .64, (-1)**i*.57)
        dry(.043, gliss(.554, 128, 413), .12)
        dry(.052, clang(.642, 628, .19), .21)
        space = .21
    elif name == 'wave':
        dry(0, clang(.647, 1090, .31), .36)
        dry(0, swish(.274, 120, 3140, .49), .66)
        dry(.084, gliss(.2, 1140, 350), .29)
        dry(.125, thump(.357, 62, 118), .62)
        dry(.12, swish(.564, 1340, 169, .16), .92)
        shimmer(.153, [93, 88, 83, 81], .064, .28, .46)
        space = .29
    elif name == 'flurry':
        dry(0, swish(.139, 2340*tint, 354*tint, .21, .91), .99)
        dry(.013, clang(.118, 1060*tint, .21, False), .28)
        dry(.009, thump(.101, 128, 150), .4)
    elif name == 'armor':
        dry(0, knock(.09, 490, 7300, 319, .28), .83)
        dry(.002, thump(.157, 78, 186), .72)
        dry(.003, clang(.24, 515*tint, .47, False), .87)
        dry(.024, grit(.198, 1780, 8750, 18), .44)
    elif name == 'quake':
        smash(0, .93)
        smash(.139, .64)
        dry(.04, roar(.808, 45, True), .54)
        dry(.075, grit(.868, 222, 5300, 54), .66, -.4)
        dry(.134, grit(.81, 126, 3740, 47), .57, .4)
        space = .26
    elif name == 'ultimate':
        # Wind-up ends at tick 17. The finisher comes separately after hit-stop.
        dry(0, thump(.43, 49, 155), .91)
        dry(0, clang(.58, 777, .58), .58)
        dry(.027, swish(.343, 96, 3300, .69), .9)
        dry(.018, gliss(.267, 107, 690), .25)
        shimmer(.055, [74, 76, 81, 86, 93], .041, .16)
        dry(.27, swish(.46, 3420, 232, .14), .96)
        dry(.284, thump(.38, 51, 281), .79)
        dry(.337, swish(.718, 163, 2400, .61), .69)
        dry(.308, grit(.851, 1800, 12300, 64), .4, .41)
        dry(.344, grit(.78, 1560, 11500, 58), .41, -.41)
        space = .22
    elif name == 'finish':
        smash(0, 1.21)
        dry(.006, swish(.36, 3790, 185, .14), 1)
        dry(.009, clang(1.13, 585, .63), .68)
        dry(.026, grit(.99, 2400, 12700, 55), .48, .53)
        dry(.043, roar(.98, 49, True), .47)
        dry(.057, grit(1.02, 1580, 11900, 62), .51, -.53)
        dry(.083, thump(.83, 43, 82), .64)
        space = .28
    elif name == 'magic':
        dry(0, swish(.495, 445, 2330, .28), .83)
        dry(.022, gliss(.23, 336, 1330), .18)
        dry(.021, clang(.49, 1360*tint, .13), .19)
        dry(.1, swish(.435, 2440, 460), .48)
        shimmer(.046, [76, 81, 86, 88, 93], .056, .29)
        space = .31
    elif name == 'projectile':
        dry(0, knock(.094, 160, 3600, 290, .31))
        dry(.009, swish(.279, 1980, 182, .26, 1.13))
        dry(.021, grit(.316, 1170, 10300, 38), .4)
        dry(.022, gliss(.176, 630, 197), .17)
    elif name == 'danger':
        dry(0, clang(.63, 476*tint, .28), .59)
        dry(.007, gliss(.36, 165, 352), .27)
        dry(.023, swish(.48, 136, 646, .45), .68)
        dry(.155, clang(.415, 596*tint, .41), .51)
        dry(.168, thump(.28, 62, 100), .46)
    elif name == 'enemyHit':
        dry(0, thump(.19, 91, 147))
        dry(.01, knock(.176, 124, 5100, 221, .34), .82)
        dry(.012, roar(.255, 146*tint, True), .49)
        dry(.019, grit(.24, 1020, 7250, 16), .35)
    elif name == 'enemyDown':
        dry(0, roar(.529, 110*tint, True), .73)
        land(.075, .92)
        dry(.009, swish(.45, 980, 108, .33), .62)
        dry(.113, grit(.342, 970, 8300, 24), .38)
        space = .23
    elif name == 'boss':
        dry(0, thump(.69, 45, 151), .93)
        dry(.008, clang(.84, 164, .58), .61)
        dry(.027, roar(1.34, 66), .91)
        dry(.07, roar(1.14, 41), .68, -.24)
        dry(.19, swish(.91, 196, 830, .36), .49)
        dry(.28, grit(.73, 311, 5320, 39), .25)
        space = .37
    elif name == 'bossDown':
        smash(0)
        dry(0, roar(1.48, 71, True), .85)
        dry(.041, clang(1.15, 340, .33), .49)
        dry(.09, roar(1.28, 59, True), .66, -.18)
        smash(.722, .84)
        dry(.796, grit(.85, 211, 7900, 47), .63)
        space = .38
    elif name == 'coin':
        dry(0, clang(.275, 1460*tint, .1), .46)
        dry(.006, glint(.223, 1395*tint, .24), .72)
        dry(.071, glint(.31, 1975*tint, .28), .91)
    elif name == 'loot':
        dry(0, knock(.083, 920, 7400, 450), .36)
        dry(.012, swish(.25, 510, 3150), .48)
        shimmer(.006, [81, 88, 90], .065, .72, .414)
        space = .28
    elif name == 'potion':
        for i in range(7):
            f = rng.uniform(264, 675) + i*86
            dry(.006 + .054*i, gliss(.057, f, 1.81*f), .65, rng.uniform(-.34, .34))
        dry(0, knock(.101, 120, 2500, 412), .55)
        dry(.06, swish(.497, 256, 2100, .45), .46)
        shimmer(.165, [74, 81, 86], .083, .47, .458)
        space = .24
    elif name == 'equip':
        dry(0, knock(.102, 560, 7500, 660), .96)
        dry(.013, clang(.26, 665*tint, .29), .65)
        dry(.062, knock(.139, 220, 3650, 438), .94)
        dry(.064, clang(.385, 1047*tint, .35), .52)
        dry(.049, swish(.26, 2275, 614), .53)
    elif name == 'upgrade':
        dry(0, knock(.129, 290, 6200, 372))
        dry(.005, clang(.551, 587, .52), .75)
        dry(.028, swish(.442, 109, 2600, .5), .75)
        dry(.034, grit(.46, 2200, 10500, 31), .36)
        dry(.25, thump(.419, 73, 130), .61)
        shimmer(.19, [74, 81, 86, 90, 93], .067, .55, .55)
        space = .28
    elif name == 'blessing':
        from observatory import celesta, dulcimer, escapement
        # The tower's fifth-up, fourth-down motif opens into a suspended chord.
        # Leave out the third so this also fits the boss's C-sharp minor.
        dry(.001, escapement(0), .61, -.27)
        dry(.079, escapement(1), .39, .29)
        dry(.013, swish(.349, 270, 2450, .41), .34)
        for i,(at,note) in enumerate(((.012,71),(.107,78),(.196,73),(.271,76),(.347,78),(.49,83))):
            side = -.46+.184*i
            dry(at, celesta(hz(note), .36 if i==5 else .149, 1), .54 if i==5 else .43, side)
            dry(at+.008, dulcimer(hz(note-12), .26, 0), .46, -side)
        dry(.471, thump(.457, hz(47), 131, .18), .51)
        dry(.479, chord(.953, [52, 59, 66, 71, 76]), .48)
        dry(.496, swish(.695, 1430, 186, .17), .31)
        shimmer(.524, [83, 90, 95], .082, .26, .768)
        space = .36
    elif name in ('round','bell','point','knockout'):
        from arena_band import bronze, clapper, dizi, pipa, tanggu, terrace
        if name == 'round':
            # The body of the large gong settles downward after the hammer.
            dry(0, tanggu(76,0), .88)
            dry(.004, knock(.167,274,3680,351,.26), .68)
            gong = bronze(1.697,178)
            dry(.007, gong+.68*filt(gong,487,9560), 1.43)
            dry(.029, thump(.572,58,122,.45), .6)
            dry(.407, clapper(0), .31, -.38)
            dry(.533, clapper(1), .26, .38)
            dry(.15, terrace(1.37), .28, .24)
            space = .36
        elif name == 'bell':
            # A much brighter, rising pair keeps the start signal distinct.
            dry(0, clapper(2), .81)
            dry(.002, bronze(.615,747,True), 1.04)
            dry(.003, glint(.499,hz(86),.27), .59)
            dry(.009, knock(.118,427,4820,514,.24), .47)
            dry(.111, bronze(.695,892,True), .83)
            dry(.116, glint(.639,hz(93),.38), .43)
            dry(.119, tanggu(137,1), .69)
            space = .23
        elif name == 'point':
            # A–D–E–F# from the opening measure, answered by the upper pipa.
            dry(.001, tanggu(99,1), .74)
            dry(.009, clapper(1), .49)
            for i,(at,n,d) in enumerate(((.008,69,.081),(.107,74,.074),(.203,76,.067),
                                        (.296,78,.213),(.524,81,.116),(.666,86,.34))):
                dry(at, pipa(hz(n-12),d,i%3,i in (3,5)), .71, -.21)
                dry(at+.008, dizi(hz(n if i<5 else 78),d,i%2), .41, .17)
            dry(.312, bronze(.734,558,True), .32, -.4)
            dry(.663, tanggu(82,2), .83)
            dry(.669, chord(.853,[50,57,62,66,69]), .57)
            dry(.68, glint(.683,hz(86)), .47)
            dry(.27, terrace(1.215), .38, .32)
            space = .31
        else:
            # A dry initial crack followed by a low court drum and a choked gong.
            dry(0, knock(.13,761,9540,319,.11), .97)
            dry(.001, tanggu(73,0), 1.18)
            dry(.004, thump(.514,47,329,.61), 1.25)
            dry(.007, clapper(2), .83, -.29)
            dry(.015, swish(.25,2580,108,.12), .91)
            dry(.036, bronze(.644,218), .71)
            dry(.068, knock(.138,370,5260,171,.17), .67, .41)
            dry(.094, tanggu(61,2), .87)
            dry(.081, grit(.412,1190,8120,29), .63, -.41)
            dry(.119, terrace(.731), .47)
            space = .2
    elif name == 'level':
        dry(0, swish(.45, 180, 2800, .39), .77)
        shimmer(.025, [69, 74, 76, 81, 86, 90, 93], .073, .54, .64)
        dry(.307, thump(.486, 73, 192), .64)
        dry(.307, chord(.93, [50, 57, 62, 66, 69]), .53)
        space = .29
    elif name == 'portal':
        dry(0, swish(.74, 205, 1370, .42), .8, -.43)
        dry(.049, swish(.86, 374, 2240, .44), .74, .43)
        dry(.303, swish(.853, 647, 112, .27), .85)
        dry(.284, thump(.54, 51, 91), .56)
        shimmer(.02, [86, 81, 76, 74, 69], .098, .34, .72)
        space = .39
    elif name in ('clear', 'victory'):
        dry(0, thump(.48, 73, 179), .64)
        dry(0, clang(.62, 588, .37), .43)
        dry(.007, swish(.45, 330, 2510), .48)
        if name == 'clear':
            shimmer(.01, [74, 81, 86, 90], .089, .68, .74)
            dry(.18, chord(.79, [50, 57, 62, 66, 69]), .44)
        else:
            for at, notes, duration_ in [
                (0, [50, 57, 66, 69], .32), (.24, [52, 59, 67, 71], .29),
                (.46, [54, 61, 69, 73], .32), (.68, [55, 62, 67, 71, 74], .56),
                (1.13, [45, 57, 64, 69, 73], .32), (1.38, [38, 50, 57, 62, 66, 74], 1.4)
            ]:
                dry(at, chord(duration_, notes), .73)
                dry(at, glint(.63, hz(notes[-1]+12)), .48)
                dry(at, thump(.4, hz(notes[0]-12), 85), .48)
            shimmer(1.385, [74, 78, 81, 86, 90, 93, 98], .059, .44, .81)
            dry(1.38, clang(.91, 586, .43), .39)
        space = .33
    elif name == 'defeat':
        dry(0, thump(.75, 48, 149), .71)
        dry(.007, clang(1.03, 219, .25), .49)
        for i, notes in enumerate([[50, 57, 65], [48, 55, 64], [46, 53, 62], [45, 52, 61]]):
            dry(.326*i, chord(1.44 if i == 3 else .57, notes), .59)
            dry(.326*i, glint(.98, hz(notes[-1])), .44)
        space = .38
    elif name == 'hover':
        dry(0, knock(.045, 1300, 5600, 1010), .46)
        dry(.003, glint(.13, 1092, .75), .48)
    elif name == 'click':
        dry(0, knock(.067, 750, 8010, 638), .78)
        dry(.021, knock(.062, 360, 4620, 398), .73)
        dry(.015, clang(.172, 986*tint, .17, False), .21)
    elif name in ('open', 'close'):
        freqs = [587, 881] if name == 'open' else [881, 587]
        dry(0, knock(.081, 760, 5400, 630), .68)
        dry(.009, swish(.176, freqs[0], freqs[1]*1.7), .61)
        dry(.007, glint(.165, freqs[0]), .49)
        dry(.071, glint(.198, freqs[1]), .51)
    elif name == 'error':
        for t in (0, .104):
            dry(t, knock(.115, 135, 2520, 239), .68)
            dry(t, glint(.164, 184 if t else 219), .49)

    return master(x, duration, target, space)


def master(x, duration, target, space):
    x += room(x, min(duration, 1.39), hi=5600) * space
    x = filt(x, 38 if duration < .4 else 31, 14900)
    x *= gate(time(duration), .0003, min(.074, duration*.16))[:, None]
    # Tame solitary crack transients while preserving comparable perceived level.
    x *= db_gain(target - max_loudness(x))
    x = .86*np.tanh(x/.86)
    x *= min(db_gain(target - max_loudness(x)), .84/np.max(np.abs(x)))
    return x.astype(np.float32)


GAP = samples(.063)


def layout(cues):
    atlas = {}
    cursor = GAP
    for name, (duration, count, _) in cues.items():
        atlas[name] = []
        length = samples(duration)
        for _ in range(count):
            # Allow MP3 decoders that keep a small encoder delay.
            offset = cursor / SR - .004
            atlas[name].append((round(offset, 6), round(length / SR + .048, 6)))
            cursor += length + GAP
    return atlas


def render_bank(filename, cues, make, random_seed, verbose=False):
    seed(random_seed)
    gap = np.zeros((GAP, 2), np.float32)
    chunks = [gap]
    for name, (duration, count, target) in cues.items():
        for i in range(count):
            wave = make(name, i, duration, target)
            assert len(wave) == samples(duration)
            if verbose:
                print(f'{name:12}{i+1}  peak {db(np.max(np.abs(wave))):5.1f}  LUFS50 {max_loudness(wave):5.1f}')
            chunks.extend((wave, gap))
    bank = np.concatenate(chunks)
    print(f'{filename}: {(len(chunks)-1)//2} takes · {len(bank)/SR:.2f}s')
    mp3(filename, bank, 160)


def render(verbose=False):
    render_bank('events', CUES, effect, 2007, verbose)
