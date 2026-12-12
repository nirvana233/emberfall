"""Glacial sword: tuned ice, air pressure, propagating cracks and fragments."""
from __future__ import annotations

import numpy as np

from dsp import TAU, add, gate, hz, noise, phase, rng, samples, time, unit
from sfx import clang, glint, gliss, grit, knock, master, render_bank, swish, thump

CUES = {
    'iceSwing': (.343, 3, -13.7), 'iceHeavy': (.581, 2, -11.7),
    'iceDash': (.524, 2, -13.8), 'iceJump': (.35, 1, -15.3),
    'iceRise': (.684, 1, -12.1), 'iceRush': (.565, 1, -12.1),
    'iceSpin': (.943, 1, -13.1), 'iceWave': (.94, 1, -12.8),
    'iceLeap': (.531, 1, -13.9), 'iceSlam': (1.015, 1, -10.2),
    'iceUltimate': (1.24, 1, -10.9), 'iceFinish': (1.326, 1, -9.6),
    'iceCut': (.181, 3, -13.7), 'iceHit': (.286, 3, -10.1),
    'iceCrit': (.574, 2, -9.7), 'iceArmor': (.396, 1, -11),
    'iceParry': (.789, 1, -12.2), 'freeze': (1.078, 2, -10.9),
}


def glass(d, root):
    """Short resonances of an ice plate with partials that detune as it cracks."""
    t = time(d)
    slope = 1 - .024*(1-np.exp(-17*t)) + .002*np.sin(TAU*32*t)
    p = phase(root*slope)
    x = np.zeros_like(t)
    for i, ratio in enumerate([1,1.023,2.41,3.92,5.65,7.46]):
        if ratio*root > 11600:
            break
        partial = np.sin(p*ratio + rng.uniform(0, TAU))
        x += partial*np.exp(-(4.1 + .76*i)*t/d) / (1 + .81*i)
    return unit(x*gate(t,.0019,.031))


def frost(name, take, d, target):
    x = np.zeros((samples(d),2),np.float32)
    mix = lambda at, wave, gain=1, side=0: add(x, at, wave, gain, side)
    scale = [1,.895,1.118][take]
    wet = .17

    def crystals(at, duration, count, volume):
        # Keep clusters asymmetric. A fundamental shimmer survives phone speakers.
        for i in range(count):
            u = rng.random()**1.66
            delay = duration*u
            root = hz(int(rng.choice([84,86,89,91,93,96,98,100,103]))) * rng.uniform(.958,1.045)
            length = rng.uniform(.056, .195)
            mix(at+delay, glass(length,root), volume*(1-u)*rng.uniform(.36,.91), rng.uniform(-.87,.87))

    def arc(at, duration, gain, rising=False):
        a,b = (119,2460) if rising else (2640,300)
        mix(at,swish(duration,a*scale,b*scale,.24,.59),gain)
        mix(at+.015,swish(duration*.77,a*.53,b*.67,.27,.72),gain*.72,-.16)
        mix(at+.014,gliss(duration*.78,a*.39,b*.34),gain*.206)
        mix(at+.03,glass(duration*1.3,1260*scale),gain*.18,.19)

    def crack(at, weight, resonance=1):
        mix(at,thump(.257,78,269,.31),weight*.86)
        mix(at,knock(.099,320,9820,361,.22),weight*.91)
        mix(at+.004,knock(.122,1660,11300,933,.18),weight*.58)
        mix(at+.009,glass(.247,786*scale),weight*.53*resonance)
        mix(at+.016,grit(.156,1970,12100,21),weight*.51,.28)
        mix(at+.022,swish(.158,1530,248,.16,.94),weight*.43,-.27)

    def drift(at, duration, gain):
        t = time(duration)
        mist = (noise(t,441,1200)+.49*noise(t,2400,9100))*np.sin(np.pi*t/duration)**1.45
        mix(at,unit(mist),gain,-.31)
        mix(at+.025,unit(mist[::-1]),gain*.83,.31)

    def glints(at, tones, gap, gain, length=.42):
        for i, n in enumerate(tones):
            mix(at+gap*i,glint(length,hz(n),.89),gain*(1-i*.045),(-1)**i*.32)

    def fracture(at, gain):
        mix(at,thump(.62,45,342,.62),gain)
        mix(at,knock(.236,98,6210,169,.26),gain)
        mix(at+.015,swish(.53,930,65,.13,.8),gain*.91)
        mix(at+.022,glass(.71,322),gain*.47)
        for i in range(2):
            mix(at+.028+i*.053,grit(.55,191,8000,43),gain*.58,(-1)**i*.54)
        crystals(at+.076,.52,27,gain*.22)

    if name == 'iceSwing':
        arc(0,.219,.97)
        mix(.016,thump(.127,131,116),.31)
        crystals(.059,.163,6,.18)
    elif name == 'iceHeavy':
        arc(0,.334,.91)
        mix(.068,thump(.335,65,217),.61)
        mix(.079,glass(.436,558*scale),.38)
        mix(.058,grit(.254,1210,9170,23),.47)
        crystals(.075,.261,11,.24)
    elif name == 'iceDash':
        mix(0,swish(.362,1570,137,.22,.8),.94)
        mix(.014,thump(.135,69,122),.38)
        mix(.013,grit(.304,870,6200,34),.53)
        drift(.046,.336,.46)
        glints(.024,[94,90,85],.041,.135,.32)
        crystals(.021,.276,9,.18)
    elif name == 'iceJump':
        mix(0,knock(.089,120,5210,277,.3),.47)
        mix(.016,grit(.181,640,8450,24),.57)
        mix(.013,swish(.262,128,1330,.26),.72)
        mix(.062,glass(.214,948),.16)
    elif name == 'iceRise':
        arc(0,.327,.95,True)
        mix(.052,thump(.31,81,209),.56)
        mix(.095,grit(.327,1620,9400,31),.49)
        glints(.06,[76,83,90,95],.063,.246)
        crystals(.094,.321,17,.19)
    elif name == 'iceRush':
        mix(0,thump(.28,69,145),.57)
        arc(.005,.32,.88)
        mix(.036,grit(.347,920,9400,49),.47,-.49)
        mix(.121,grit(.327,1360,11100,39),.47,.48)
        drift(.011,.387,.57)
        crystals(.019,.295,12,.21)
    elif name == 'iceSpin':
        drift(0,.72,.75)
        mix(.019,swish(.624,195,1259,.36),.71)
        mix(.036,swish(.65,990,222,.49),.58)
        for i in range(4):
            mix(.072+.141*i,swish(.238,2160,257,.22),.58,(-1)**i*.64)
        glints(.039,[83,86,90,95,93,90,86],.091,.174,.354)
        crystals(.044,.645,28,.23)
    elif name == 'iceWave':
        mix(0,glass(.521,721),.46)
        mix(.008,swish(.265,173,2890,.42),.67)
        mix(.115,thump(.386,65,172),.54)
        arc(.116,.482,.87)
        glints(.156,[95,90,86,83],.051,.234,.51)
        crystals(.122,.508,22,.225)
        wet = .26
    elif name == 'iceLeap':
        mix(0,swish(.322,178,1910,.39),.82)
        mix(.024,clang(.41,871,.12),.34)
        drift(.036,.384,.57)
        glints(.014,[71,78,86],.061,.25,.314)
    elif name == 'iceSlam':
        fracture(0,.98)
        crack(.021,.69)
        mix(.043,thump(.402,48,98),.81)
        mix(.044,glass(.736,492),.34)
        wet = .24
    elif name == 'iceUltimate':
        mix(0,thump(.367,51,203),.72)
        mix(.007,glass(.612,575),.41)
        mix(.014,swish(.332,131,2840,.68),.87)
        mix(.026,gliss(.251,156,824),.19)
        glints(.028,[71,78,83,86,90,95],.043,.273,.673)
        crack(.28,.67)
        arc(.281,.449,.74)
        drift(.327,.751,.72)
        crystals(.332,.717,39,.246)
        wet = .24
    elif name == 'iceFinish':
        fracture(0,1.1)
        crack(.008,.93)
        mix(.04,swish(.672,1080,206,.19),.76)
        mix(.057,glass(1.14,698),.42)
        mix(.088,thump(.77,43,94),.68)
        glints(.087,[90,86,83,78],.092,.215,.88)
        crystals(.103,.922,42,.245)
        wet = .29
    elif name == 'iceCut':
        mix(0,swish(.14,3180*scale,394,.18,.67),.94)
        mix(.009,glass(.137,1360*scale),.37)
        mix(.016,thump(.103,138,114),.48)
        mix(.02,grit(.099,1300,9030,10),.31)
    elif name == 'iceHit':
        crack(0,1)
        crystals(.017,.124,8,.168)
    elif name == 'iceCrit':
        crack(0,1.01)
        mix(.018,thump(.383,53,221),.89)
        mix(.017,glass(.467,1190*scale),.52)
        mix(.047,knock(.137,234,8140,574,.24),.57)
        crystals(.027,.337,24,.264)
    elif name == 'iceArmor':
        crack(0,.78)
        mix(.002,clang(.304,471,.56,False),.83)
        mix(.034,glass(.307,1160),.35)
    elif name == 'iceParry':
        mix(0,knock(.164,1410,12000,885,.24),.85)
        mix(.007,clang(.658,830,.52),.76)
        mix(.013,glass(.655,1242),.86)
        mix(.019,thump(.21,83,253),.53)
        crystals(.069,.399,18,.31)
        glints(.048,[86,93,98],.054,.218,.459)
        wet = .28
    elif name == 'freeze':
        crack(0,.89)
        mix(.002,glass(.541,491*scale),.51)
        # The first brittle snap branches outwards into smaller, brighter shards.
        for i in range(6):
            at = .017 + i*.019
            mix(at,knock(.138,420+i*280,11340,540+i*102,.24),.63-i*.066,(-1)**i*.61)
            mix(at+.012,glass(.352,670*scale+i*124),.36-i*.021,(-1)**i*.51)
        mix(.097,thump(.492,56,143),.73)
        mix(.129,grit(.46,1370,10710,59),.62)
        crystals(.107,.765,39,.291)
        drift(.124,.619,.355)
        wet = .27
    return master(x,d,target,wet)


def render(verbose=False):
    render_bank('frost', CUES, frost, 2947, verbose)
