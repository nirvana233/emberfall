"""绯璃 · 星火术师. A wordless mezzo voice, glowing glass, wingbeats and fire."""
from __future__ import annotations

import numpy as np
from scipy import signal

from dsp import (SR, TAU, add, curve, filt, gate, hz, noise, peaking, phase, rng,
                 samples, time, unit)
from sfx import grit, knock, master, render_bank, thump

# Seconds, takes, loudest 50 ms in LUFS. The hand movement, release and impact
# are separate clips so travel time, misses and hit-stop all sound different.
CUES = {
    'starFocus': (.162, 2, -15.2), 'starCharge': (.264, 2, -13.7),
    'starGlide': (.19, 1, -15), 'starShot': (.269, 2, -13.1),
    'starPair': (.294, 2, -13.1), 'starVolley': (.429, 2, -11.9),
    'starDive': (.317, 2, -13.2),
    'starJump': (.338, 1, -15), 'starLand': (.321, 2, -14),
    'starDash': (.479, 2, -14), 'starParry': (.727, 1, -12.3),
    'starRise': (.39, 2, -13.6), 'starPillar': (.649, 1, -11.9),
    'starRush': (.432, 1, -12.4), 'starStep': (.185, 2, -13.4),
    'starSpin': (.854, 1, -13.1), 'starVortex': (.209, 2, -13.4),
    'starSummon': (.512, 1, -13), 'starMeteor': (1.093, 1, -10.1),
    'starWave': (.43, 1, -13.1), 'starComet': (.823, 1, -12.7),
    'starChant': (1.239, 1, -11.5), 'starPhoenix': (1.005, 1, -12.8),
    'starFeather': (.183, 3, -13.1), 'starFinish': (1.441, 1, -9.8),
    'starHit': (.307, 3, -10.1), 'starNova': (.415, 2, -10),
    'starCrit': (.526, 2, -9.4), 'starArmor': (.342, 2, -11),
    'starHurt': (.451, 2, -10.1), 'reflux': (.738, 1, -12.8),
}


# Three moving vocal tract resonances, each with an independent bandwidth.
VOWELS = {
    'm': (273, 1110, 2220), 'u': (385, 943, 2480), 'o': (523, 1045, 2540),
    'a': (842, 1410, 2760), 'e': (586, 2090, 2760), 'i': (354, 2330, 2910),
}
# Vowel path, fundamental in Hz and relative effort. The first interval is
# aspiration, not a note. Wide vowel transitions and a falling release keep
# the inflection conversational even on the short attacks.
PHRASES = {
    'ha': ('oaa', (172, 233, 222, 172, 155), (.05,.96,1,.61,.12)),
    'ya': ('iaa', (189, 242, 276, 235, 191), (.15,.86,1,.87,.19)),
    'eh': ('eao', (204, 246, 217, 181, 165), (.13,1,.86,.49,.11)),
    'ho': ('uoa', (164, 217, 237, 181, 162), (.18,.91,1,.74,.13)),
    'hu': ('oou', (182, 219, 194, 161, 152), (.12,1,.77,.45,.12)),
    'aah': ('eao', (182, 227, 204, 162, 149), (.24,1,.74,.41,.04)),
    'low': ('mio', (174, 219, 220, 248, 239), (.32,.77,.96,.78,.38)),
    'call': ('eaa', (208, 287, 294, 261, 217), (.16,.92,1,.83,.18)),
}


def mezzo(d, syllable, tune=1):
    """Airflow derivative through a smoothly changing vocal tract.

    The fundamental stays in a low adult female register. Scale-length
    changes are independent of pitch; no sped-up or borrowed recordings.
    """
    t = time(d)
    u = t/d
    shape, freqs, effort = PHRASES[syllable]
    contour = np.interp(u, [0,.159,.36,.716,1], freqs)
    level = np.interp(u, [0,.167,.373,.671,1], effort)
    vibrato = np.sin(TAU*t*rng.uniform(5.16,5.79))*np.minimum(1,t/.22)
    f = tune*contour*(1+.012*vibrato+.0067*noise(t,4,61))
    q = (phase(f)/TAU)%1
    # A slow opening and a faster closure excite the harmonics of the voice.
    opening, closing = .43, .139-.016*level
    flow = np.where(q<opening, np.sin(np.pi*q/opening),
                    np.where(q<opening+closing, -opening/closing*np.sin(np.pi*(q-opening)/closing),0))
    voiced = flow*(1+.042*noise(t,3,54))*level*gate(t,min(.034,d*.144),.052)
    aspiration = curve(u,0,0,.055,.56,.144,.127,.43,.05,.72,.114,.912,.174,1,0)
    air = noise(t,230,6380)*aspiration
    source = voiced+air
    # Interpolate resonances rather than switching vowels at syllable boundaries.
    x = .208*filt(voiced,98,413)
    throat = rng.uniform(.987,1.012)
    pos = curve(u,0,0,.118,.27,.352,1,.57,1.18,.86,1.94,1,2)
    for j,letter in enumerate(shape):
        weight = np.maximum(0,1-abs(pos-j))
        y = np.zeros_like(t)
        for gain,width,center in zip((1.04,.85,.72),(124,172,229),VOWELS[letter]):
            freq = center*throat
            b,a = signal.iirpeak(freq,freq/width,fs=SR)
            y += gain*signal.lfilter(b,a,source)
        if letter=='m':
            y = .59*filt(y,113,851)
        x += y*weight
    x += .077*filt(air,2020,6320)
    x = peaking(np.tanh(1.36*x),1130,1.25,-1.85)
    return unit(filt(x,107,6590)*gate(t,.004,.036))


def pearl(d, note):
    """Felt on warm opal glass. No exposed high or piercing sine sweeps."""
    t = time(d)
    f = hz(note)*rng.uniform(.994,1.006)
    p = TAU*f*(t+.000047*(1-np.exp(-83*t)))
    x = .88*np.sin(p)+.42*np.sin(1.004*p+.69)
    for ratio,strength,speed in [(2.004,.39,4.1),(3.014,.19,6.93),(3.737,.12,10.4),(4.71,.07,14.8)]:
        x += strength*np.sin(p*ratio+.21)*np.exp(-speed*t)
    x += noise(t,692,3660)*.21*np.exp(-164*t)
    return unit(x*np.exp(-3.58*t/d)*gate(t,min(.006,d*.051),d*.184))


def halo(d, note, rising=False):
    """Bow-like pressure and slow beating across a hollow fifth."""
    t = time(d)
    u = t/d
    p = phase(hz(note)*(1+.006*np.sin(TAU*4.59*t)+.002*noise(t,2,12)))
    x = np.sin(p)+.56*np.sin(1.501*p+.16)+.47*np.sin(1.994*p)
    x += .21*np.cos(2.997*p)+.18*noise(t,223,1560)
    env = np.sin(np.pi*u)**.766 if rising else np.exp(-3.88*u)
    return unit(np.tanh(x*.78)*env*gate(t,.021,d*.19))


def plume(d, peak=.21, rising=False):
    """Fire moving through air, with its own turbulent, breathing edge."""
    t = time(d)
    u = t/d
    curve_at = u if rising else 1-u
    speed = 168+916*curve_at**1.62
    p = phase(speed*(1+.074*noise(t,3,42)))
    moving = noise(t,26,268)*np.sin(p)+noise(t,24,283)*np.cos(p)
    warm = .94*noise(t,69,355)+.64*noise(t,328,1720)+.29*noise(t,1990,7160)
    ash = noise(t,410,3170)*(.67+.26*noise(t,4,59))
    env = np.exp(-((u-peak)/np.where(u<peak,.18,.339))**2)
    y = .78*warm+.74*moving+.49*ash
    return unit(np.tanh(y*.64)*np.sqrt(env)*gate(t,.004,d*.147))


def fire(d):
    """Air popping between hot coals, with short rolling clusters of sparks."""
    t = time(d)
    x = np.zeros_like(t)
    for _ in range(3+int(55*d)):
        at = d*rng.random()**1.42
        w = time(rng.uniform(.009,.032))
        spark = noise(w,710,4860)+.54*noise(w,279,865)
        spark *= np.exp(-w*213)*gate(w,.00053,.005)
        gain = rng.uniform(.34,.89)*np.exp(-2.1*at/d)
        add(x,at,spark,gain)
        if rng.random()<.43:
            add(x,at+.014,spark,-.59*gain)
    y = noise(t,183,2780)*(.97+.21*noise(t,5,88))*.28
    return unit((x+y*np.exp(-4*t/d))*gate(t,.002,.023))


def feathers(d):
    """Broad wing pressure with closely staggered fluttering tips."""
    t = time(d)
    x = plume(d,.186)
    for i in range(6):
        w = time(d*.375)
        speed = rng.uniform(14,29)
        tip = noise(w,437,4520)*(.65+.29*np.sin(TAU*speed*w))
        env = np.sin(np.pi*w/(d*.375))**1.37
        add(x,d*(.038+i*.047),tip*env,.146)
    return unit(x*gate(t,.005,.048))


def phoenix(d):
    """A breathy, trilling bird call doubled at a lower, rougher register."""
    t = time(d)
    u = t/d
    trill = np.sin(TAU*t*(12.3+6.49*u))
    f = curve(u,0,317,.196,489,.33,527,.56,454,.83,329,1,257)
    p = phase(f*(1+.027*trill+.007*noise(t,7,46)))
    effort = curve(u,0,0,.17,.78,.279,1,.47,.86,.57,.59,.68,.77,.915,.194,1,0)
    y = np.sin(p+.29*np.sin(2*p))+.41*np.sin(2.005*p+.3)
    y += .63*np.sin(.503*p+.19*trill)+.22*np.sin(1.497*p)
    y += noise(t,582,3020)*.44+noise(t,273,880)*.31
    y = peaking(np.tanh(.67*y),1324,1.97,1.68)
    return unit(filt(y,156,5090)*effort*(.89+.11*trill)*gate(t,.018,.042))


def astral(name, take, d, target):
    x = np.zeros((samples(d),2),np.float32)
    side = 1 if take%2 else -1
    pitch = rng.uniform(.956,1.043)
    wet = .206

    def mix(at,wave,gain=1,pan=0):
        add(x,at,wave,gain,pan)

    def sing(at,length,syllable,gain=1,pan=0):
        mix(at,mezzo(length,syllable,pitch),gain,pan)

    def stars(at,length,count,gain):
        for _ in range(count):
            u = rng.uniform(.016,1)
            n = int(rng.choice([62,66,69,71,74,78,81]))
            mix(at+u*length,pearl(rng.uniform(.09,.227),n),gain*(1-.68*u),rng.uniform(-.81,.81))

    def gust(at,length,gain,up=False):
        mix(at,plume(length,.16,up),gain)
        mix(at+.011,plume(length*.86,.29,up),.49*gain,side*.42)
        mix(at+.021,fire(length*.81),.72*gain,-side*.36)

    def impact(at,weight=1,scale=1):
        mix(at,thump(.234*scale,85*pitch/scale,211,.61),.91*weight)
        mix(at+.001,knock(.122,540,7130,268*pitch,.237),.91*weight)
        mix(at+.004,knock(.096,1430,7430,537*pitch,.16),.52*weight,-.24)
        mix(at+.009,plume(.181*scale,.115),.54*weight)
        mix(at+.011,fire(.268*scale),.72*weight,.19*side)

    if name in ('starFocus','starCharge','starGlide'):
        # The first fingers move before the projectile exists.
        heavy = name=='starCharge'
        mix(0,plume(d*.93,.421,True))
        mix(.002,pearl(.19 if heavy else .122,62+7*take)[::-1],.48)
        mix(.012,fire(d*.85),.42,-side*.36)
        if heavy:
            sing(.002,.25,'ha' if take else 'eh',.88)
            mix(.016,halo(.211,50,True),.49)
        elif name=='starGlide':
            mix(.001,feathers(.172),.58,.37)
    elif name in ('starShot','starPair','starVolley','starDive'):
        large = name=='starVolley'
        root = {'starShot':62,'starPair':66,'starVolley':69,'starDive':64}[name]
        gust(0,d*.937,1,name=='starPair')
        mix(.002,knock(.095,411,3810,318*pitch,.21),.66)
        mix(.005,thump(.253 if large else .16,73 if large else 98,151,.43),.83)
        mix(.011,pearl(d*.88,root),.46,.19*side)
        if name=='starPair':
            mix(.051,pearl(.195,73),.34,-.41*side)
            mix(.046,plume(.179,.142,True),.54)
        elif name=='starDive':
            mix(.012,feathers(.253),.66,.28)
        elif large:
            mix(.007,halo(.381,50),.57)
            mix(.042,feathers(.317),.56,-.33*side)
            stars(.053,.23,6,.235)
    elif name=='starJump':
        mix(.001,knock(.109,292,2610,367,.25),.66)
        mix(.002,thump(.13,114,183,.77),.6)
        mix(.011,feathers(.286))
        mix(.045,pearl(.218,66),.34,.27)
    elif name=='starLand':
        mix(.003,thump(.218,69,167,.64),.91)
        mix(.008,knock(.129,210,1340,266,.38),.74)
        mix(.021,grit(.195,250,2570,15),.64)
        mix(.021,plume(.207,.189),.49)
        mix(.061,fire(.179),.43,-side*.19)
    elif name=='starDash':
        gust(0,.283,.82)
        mix(.011,feathers(.355),.92)
        mix(.043,thump(.227,83,164,.8),.73)
        mix(.143,plume(.269,.217,True),.53,side*.49)
        stars(.076,.29,7,.243)
    elif name=='starParry':
        impact(0,.84)
        mix(.003,halo(.617,57),.71)
        mix(.018,pearl(.561,71),.56)
        mix(.063,pearl(.479,78),.37,-.37)
        mix(.026,feathers(.386),.52,.36)
        stars(.075,.378,9,.26)
        wet = .319
    elif name=='starRise':
        sing(0,.352,'ya' if take else 'eh',.97)
        mix(.002,feathers(.259)[::-1],.49)
        mix(.004,plume(.184,.46,True),.79)
        mix(.009,pearl(.124,57)[::-1],.48)
    elif name=='starPillar':
        impact(0,.95,1.23)
        gust(.009,.48,.83,True)
        mix(.015,halo(.516,50),.55)
        for s in (-1,1):
            mix(.042,fire(.476),.64,s*.62)
            mix(.05,plume(.472,.28,True),.31,s*.51)
        stars(.072,.329,8,.204)
        wet = .26
    elif name=='starRush':
        sing(0,.258,'hu',.83)
        mix(.001,feathers(.225)[::-1],.71,-.36)
        mix(.008,plume(.161,.432,True),.84)
        mix(.034,halo(.26,54),.47)
        mix(.075,plume(.316,.165),.92,.36)
        stars(.081,.209,6,.221)
    elif name=='starStep':
        mix(0,plume(.159,.19,True))
        mix(.002,pearl(.16,62+7*take),.41,.21*side)
        mix(.006,thump(.146,116,175,.66),.59)
        mix(.014,fire(.134),.46,-.28*side)
        wet = .128
    elif name=='starSpin':
        sing(.002,.478,'ho',.82)
        mix(.003,plume(.279,.184,True),.84)
        mix(.041,halo(.768,47),.67)
        for j in range(3):
            s = 1 if j%2 else -1
            mix(.043+j*.168,plume(.405,.243,True),.61,.73*s)
            mix(.079+j*.165,fire(.356),.53,-s*.43)
        stars(.097,.581,11,.236)
        wet = .275
    elif name=='starVortex':
        mix(.001,plume(.193,.24,True))
        mix(.006,halo(.164,54+5*take),.64)
        mix(.011,fire(.163),.58,side*.37)
        wet = .134
    elif name=='starSummon':
        sing(.002,.406,'ya',.96)
        mix(0,feathers(.295),.81)
        mix(.032,thump(.193,81,137,.63),.61)
        mix(.076,halo(.387,50,True),.48)
        mix(.19,plume(.239,.736),.86)
        mix(.233,fire(.198)[::-1],.47,.42)
    elif name=='starMeteor':
        impact(0,1.09,1.33)
        gust(.008,.719,.76)
        mix(.006,thump(.617,46,152,.66),1.19)
        mix(.047,thump(.527,63,132,.89),.62)
        mix(.014,halo(.833,45),.47)
        for s in (-1,1):
            mix(.027,grit(.697,154,1520,46),.73,s*.76)
            mix(.093,fire(.785),.67,s*.69)
            mix(.114,plume(.638,.154),.35,s*.56)
        stars(.11,.619,14,.191)
        wet = .304
    elif name=='starWave':
        sing(.005,.392,'call',.91)
        mix(.001,plume(.251,.466,True),.87)
        mix(.022,halo(.217,57,True),.49)
        mix(.038,pearl(.126,69)[::-1],.46,-.34)
    elif name=='starComet':
        impact(0,.78,1.23)
        mix(.001,feathers(.472),.81)
        mix(.006,halo(.713,50),.63)
        for s in (-1,1):
            mix(.032,plume(.615,.213),.53,s*.65)
            mix(.061,fire(.512),.73,s*.72)
        for j,n in enumerate((57,62,66,69)):
            mix(.027+j*.052,pearl(.371,n),.27,.48-j*.32)
        stars(.141,.464,9,.181)
        wet = .281
    elif name=='starChant':
        # A short, rising invocation. The guardian is released by a later
        # strike event, so the incantation can stand on its own if interrupted.
        sing(0,.389,'low',1.11)
        sing(.286,.667,'call',.94)
        mix(.01,thump(.377,54,137,.39),.67)
        mix(.006,halo(.716,50,True),.47)
        mix(.039,plume(.346,.587,True),.53)
        mix(.283,halo(.864,57),.39)
        for s in (-1,1):
            mix(.045,mezzo(.498,'low',.748+s*.004),.25,s*.64)
            mix(.372,mezzo(.68,'call',.749+s*.006),.27,-s*.66)
        stars(.054,.618,12,.159)
        wet = .337
    elif name=='starPhoenix':
        mix(0,feathers(.653),.85)
        mix(.005,thump(.402,59,148,.47),.89)
        mix(.031,phoenix(.874),.72)
        mix(.024,halo(.846,50),.47)
        for s in (-1,1):
            mix(.043,fire(.737),.67,s*.63)
            mix(.142,feathers(.674),.47,s*.73)
        wet = .326
    elif name=='starFeather':
        mix(.001,feathers(.173),.95)
        mix(.009,thump(.136,127,151,.71),.71)
        mix(.015,fire(.131),.56,side*.31)
        mix(.019,pearl(.153,(57,62,66)[take]),.29)
        wet = .104
    elif name=='starFinish':
        impact(0,1.12,1.37)
        mix(.003,thump(.728,42,196,.57),1.16)
        mix(.016,plume(.426,.142),.87)
        mix(.018,phoenix(.938),.58)
        mix(.026,halo(1.261,50),.61)
        for s in (-1,1):
            mix(.019,feathers(.841),.69,s*.66)
            mix(.026,fire(.937),.73,s*.74)
            mix(.19,grit(.873,550,3510,47),.48,s*.66)
        stars(.188,.842,21,.177)
        wet = .338
    elif name in ('starHit','starNova','starCrit','starArmor'):
        crit = name=='starCrit'
        large = name=='starNova'
        impact(0,1.02,1.16 if large or crit else 1)
        mix(.003,knock(.099,650,4270,372*pitch,.24),.61)
        mix(.016,pearl(.251,57+take*5),.31)
        if large or crit:
            mix(.036,thump(.318,64,159,.78),.74)
            mix(.006,fire(.353),.7,-side*.41)
        if crit:
            mix(.007,knock(.183,961,6580,414,.149),.74)
            mix(.016,halo(.472,57),.46)
            mix(.085,feathers(.314),.48,.35*side)
            stars(.024,.241,7,.23)
            wet = .257
        elif name=='starArmor':
            mix(.003,knock(.219,689,3460,376*pitch,.73),.83)
            mix(.011,pearl(.314,64),.39,-side*.39)
        else:
            mix(.014,grit(.191,579,3960,12),.41,.41*side)
    elif name=='starHurt':
        impact(.001,.84)
        sing(.005,.377,'aah' if take else 'hu',1.14)
        mix(.038,plume(.245,.188),.56)
    elif name=='reflux':
        # A return of energy after the impact, echoed in the opposite channel.
        mix(.013,feathers(.19)[::-1],.57)
        mix(.026,fire(.19)[::-1],.54)
        for j,n in enumerate((69,66,62,69,74)):
            mix(.036+.066*j,pearl(.35,n),.43 if j<3 else .58,-.47+j*.236)
        mix(.153,halo(.546,50),.42)
        mix(.178,plume(.351,.143,True),.39)
        stars(.21,.299,8,.184)
        wet = .32
    else:
        raise KeyError(name)
    # A small lift to the body of fire, with room left for combat transients.
    if name in ('starMeteor','starFinish'):
        x *= curve(time(d),0,1,.08,1,.36,.71,.7,.49,d,.38)[:,None]
    elif name=='starChant':
        x *= curve(time(d),0,1,.31,1,.52,.74,.78,.53,d,.42)[:,None]
    elif name=='starHurt':
        x *= curve(time(d),0,1,.067,1,.22,.64,d,.41)[:,None]
    x += .19*filt(x,896,5130)
    return master(x,d,target,wet)


def render(verbose=False):
    render_bank('astral', CUES, astral, 26573, verbose)
