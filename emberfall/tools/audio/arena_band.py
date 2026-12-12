"""赤霞演武台. Silk strings, a buzzing bamboo membrane and hand percussion."""
from __future__ import annotations

import numpy as np

from dsp import TAU, add, curve, filt, gate, noise, peaking, phase, rng, time, unit
from instruments import norm


def pipa(f, d, take, roll=False):
    """Pluck near the bridge, then pull the stopped string sideways.

    A full wheel alternates four fingers and the returning thumb. Each finger
    has a different contact point and its own string excitation.
    """
    out = np.zeros_like(time(d+.238))
    if roll:
        count = max(3, round(d*15.7))
        fingers = [(0.,1.), (.207,.71), (.407,.8), (.601,.69), (.816,.89)]
        strokes = [((i//5+fingers[i%5][0])*d*5/count, fingers[i%5][1]) for i in range(count)]
    else:
        strokes = [(0.,1.)]
    for j,(at,strength) in enumerate(strokes):
        length = min(.298 if roll else d+.238, d+.238-at)
        t = time(length)
        finger = (take+j)%5
        point = [.135,.158,.17,.148,.109][finger]
        bend = .009*np.exp(-134*t) + .0034*np.sin(33*(t+at)) * np.minimum(1,t/.09)
        if not roll and d>=.22 and take:
            bend += (.042 if take==2 else .026) * np.exp(-((t-.147)/.049)**2)
        p = phase(f*(1+bend))
        x = np.zeros_like(t)
        for k in range(1,min(32,int(12600/f))):
            stiff = k*np.sqrt(1+.000087*k*k)
            bridge = np.sin(np.pi*point*k) * (.74+.26*np.cos(.69*k))
            amp = bridge*np.exp(-(3.4+.57*k)*t)/k**1.11
            x += amp*(np.cos(stiff*p)+.195*np.cos(1.0017*stiff*p+.46))
        x += noise(t,1730,9650)*.174*np.exp(-158*t)
        x += noise(t,180,1650)*.082*np.exp(-76*t)
        x = peaking(peaking(x,418,1.49,1.93),2180,1.89,3.17)
        env = gate(t,.0011,min(.169,length*.53))
        add(out,at,filt(x,95,9360)*env,strength)
    return out*gate(time(d+.238),.00053,.132)


def dizi(f, d, take):
    """A dimo membrane rattles in sympathy with the upper partials."""
    t = time(d+.091)
    wobble = np.sin(TAU*(5.91+.147*take)*t+take*.51)*np.minimum(1,t/.237)
    pitch = 1+.0059*wobble+.0018*noise(t,7,31)-(.027+.007*take)*np.exp(-95*t)
    if d>.22 and take==2:
        # A quick finger cut on the upper neighbour.
        pitch += .101*curve(t,0,0,.072,0,.081,1,.096,.88,.112,0)
    p = phase(f*pitch)
    body = np.sin(p)+.39*np.sin(2*p+.54)+.21*np.sin(3*p-.25)
    body += .113*np.sin(4*p+.226)+.087*np.sin(5*p)
    tension = np.sin(2*p)+.46*np.sin(3*p+.23)
    buzz = filt(np.tanh(2.14*tension),1580,6850)
    body += buzz*(.187+.049*wobble+.13*np.exp(-19*t))
    body += noise(t,1160,8150)*(.061+.239*np.exp(-62*t))
    body = peaking(peaking(body,1280,1.43,1.46),3350,1.51,-1.94)
    env = np.sin(gate(t,min(.024,d*.24),.087)*1.57)**.82
    return filt(body,188,8050)*env*(.95+.05*wobble)


def erhu(f, d, take):
    """Narrow wooden body and a sympathetic, slightly unstable skin resonance."""
    t = time(d+.126)
    wiggle = np.sin(TAU*(5.24+.17*take)*t+.58*take)
    pitch = 1-.069*np.exp(-38*t)+.013*wiggle*np.minimum(1,t/.176)
    if take==2 and d>=.28:
        pitch -= .052*np.exp(-((t-d*.79)/.059)**2)
    p = phase(f*(pitch+.0014*noise(t,3,31)))
    x = np.zeros_like(t)
    for k in range(1,min(26,int(9740/f))):
        gain = (1 if k%2==1 else .568)/k**.91
        x += gain*np.sin(k*p+.14*k+.036*wiggle*k)
    x += noise(t,469,6450)*(.042+.054*np.exp(-55*t))
    x = peaking(peaking(x,727,2.11,3.24),1140,2.63,2.87)
    x = peaking(peaking(x,1950,1.42,1.39),3400,1.82,-2.23)
    env = np.sin(gate(t,min(.036,d*.31),.123)*1.57)
    return filt(np.tanh(x),123,6940)*env*(.93+.057*wiggle)


def tanggu(f, take):
    """A heavy stick, a skin bending under load and two short cavity modes."""
    d = .56 if f<100 else .382
    t = time(d)
    p = phase(f*(1+.24*np.exp(-36*t)+.46*np.exp(-192*t)+.005*(take-1)))
    x = np.sin(p)+.57*np.sin(p*1.588+.18)+.33*np.sin(p*2.137+.39)
    x += .241*np.sin(p*2.68-.11)*np.exp(-9.8*t)
    x *= np.exp(-5.92*t/d)
    x += noise(t,133,931)*.64*np.exp(-37*t)
    x += noise(t,780,7540)*.69*np.exp(-176*t)
    x = peaking(np.tanh(x*1.41),488,1.23,2.17)
    return norm(filt(x,36,8900)*gate(t,.00079,.043))


def clapper(take):
    """Two hinged hardwood plates close a few milliseconds apart."""
    t = time(.132)
    f = [659,761,715,803][take]
    p = TAU*f*t
    x = np.sin(p)+.71*np.sin(1.84*p)+.54*np.sin(3.402*p)
    strike = x*np.exp(-94*t)+.93*noise(t,975,9150)*np.exp(-139*t)
    y = strike.copy()
    add(y,.0069+.00055*take,strike,.68)
    return norm(peaking(y,1710,1.77,2.18)*gate(t,.0005,.023))


def bronze(d, fundamental, small=False):
    """Large descending gong or a small rising signal gong.

    The hammer starts the central mode. The rim opens up later, with
    beating pairs of modes and a broad, increasingly diffuse shimmer.
    """
    t = time(d)
    u = t/d
    pitch = 1 + (.125 if small else -.108)*(1-np.exp(-9.3*u))
    p = phase(fundamental*pitch)
    x = np.zeros_like(t)
    partials = [(1,1), (1.483,.584), (1.987,.61), (2.337,.49), (2.717,.36),
                (3.116,.38), (3.607,.33), (4.59,.29), (5.192,.21),
                (6.716,.186), (7.343,.15), (8.682,.106), (10.781,.082)]
    for i,(k,strength) in enumerate(partials):
        if k*fundamental>10700:
            break
        decay = (3.7+.27*i) if small else (3.17+.216*i)
        delay = .007+.003*i if small else .015+.01*i
        envelope = np.exp(-u*decay)*(1-.79*np.exp(-t/delay))
        drift = .0047*np.sin(TAU*(2.1+.36*i)*t)
        ring = np.sin(k*p+drift*i)+.39*np.sin(p*k*(1+.0028+.00014*i)+.61*i)
        x += ring*strength*envelope
    bloom = (1-np.exp(-t*(37 if small else 13)))*np.exp(-u*4.04)
    x += noise(t,1430,9350)*bloom*(.23 if small else .32)
    x += noise(t,392,1910)*bloom*.27
    x += noise(t,600,6550)*.57*np.exp(-149*t)
    return unit(filt(x,73,10320)*gate(t,.0012,d*.19))


def terrace(d):
    """Distant cheering, punctuated by small groups of clapping hands."""
    t = time(d)
    u = t/d
    body = noise(t,235,1040)+.49*noise(t,920,2680)
    row = np.zeros_like(t)
    for j in range(12):
        f = rng.uniform(223,487)
        v = noise(t,2,9)*.022+.22*np.exp(-((u-rng.uniform(.14,.78))/.23)**2)
        p = phase(f*(1+v))
        shout = np.sin(p)+.46*np.sin(2*p)+.26*np.sin(3*p)
        row += shout*np.exp(-((u-rng.uniform(.2,.8))/.24)**2)
    crowd = peaking(body+.155*row,630,1.23,2.4)
    for _ in range(round(31*d)):
        at = rng.uniform(.04,d)
        w = time(.039)
        hand = noise(w,730,5200)*np.exp(-127*w)*gate(w,.00092,.008)
        add(crowd,at,hand,rng.uniform(.84,2.81))
    return unit(filt(crowd,220,4700)*np.sin(np.pi*u)**1.43)


def timbre(kind,f,d,take):
    if kind=='dizi':
        return dizi(f,d,take)
    if kind=='erhu':
        return erhu(f,d,take)
    return pipa(f,d,take,kind=='wheel')
