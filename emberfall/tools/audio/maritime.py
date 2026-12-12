"""Reeds, strings, hand percussion and brass for the Ice Tide chapter."""
from __future__ import annotations

import numpy as np

from dsp import TAU, filt, gate, noise, peaking, phase, rng, time


def concertina(f, d, take):
    """Tremolo tuning across two reeds, with a quieter low reed underneath."""
    t = time(d+.082)
    y = np.zeros_like(t)
    for ratio, strength in [(.497,.23), (.993, .91), (1.005, .78)]:
        p = TAU*f*ratio*(t-.00019*(1-np.exp(-t*75)))+rng.uniform(0, TAU)
        for k in range(1, min(16, int(9700/(f*ratio)))):
            a = (1 if k%2 else .58) * np.exp(-k*.088) / k**.66
            y += strength*a*np.sin(p*k + .091*k)
    y += .042*noise(t, 412,6890) + .155*noise(t,180,3700)*np.exp(-t*116)
    pressure = .9 + .073*np.sin(TAU*(4.19+.16*take)*t)
    y = peaking(peaking(y,775,2.02,2.4),2310,1.59,2.63)
    return filt(np.tanh(.93*y),177,7210)*pressure*gate(t,min(.026,.25*d),.085)


def whistle(f, d, take):
    t = time(d+.096)
    vibrato = .0051*np.sin(TAU*(5.91-.17*take)*t+.4)*np.minimum(1,t/.31)
    tongue = .025*np.exp(-73*t)
    p = phase(f*(1-tongue+vibrato+.0018*noise(t,5,29)))
    y = .95*np.sin(p)+.27*np.sin(p*2.003+.52)+.109*np.sin(p*2.997)
    y += .047*np.sin(p*4.003)+.047*np.sin(p*5.001)
    y += (.081+.18*np.exp(-t*49))*noise(t,1210,6980)
    trem = .915 + .033*np.sin(TAU*5.48*t) + .048*noise(t,8,36)
    return filt(y,211,7910)*trem*np.sin(gate(t,min(.021,d*.23),.086)*1.57)**.72


def strings(f, d, take, mandolin):
    t = time(d+(.244 if mandolin else .32))
    point = .21 + .014*take
    slope = t + .000086*(1-np.exp(-t*108))
    y = np.zeros_like(t)
    for k in range(1,min(24,int(10500/f))):
        a = np.sin(np.pi*k*point)/k**(1.28 if mandolin else 1.65)
        a *= np.exp(-(2.84 + .53*k if mandolin else 1.91 + .76*k)*t)
        p = TAU*f*k*slope*(1+.000022*k*k)
        y += a*(np.cos(p)+(.8 if mandolin else .33)*np.cos(p*1.0047+.77))
    y += (.29 if mandolin else .116)*noise(t,680,9500)*np.exp(-133*t)
    y += .06*noise(t,145,1240)*np.exp(-55*t)
    y = peaking(y,194 if mandolin else 122,2,3.5)
    y = peaking(y,2180 if mandolin else 1130,2.06,2.11)
    return filt(y,91,8890 if mandolin else 6160)*gate(t,.0014,.23 if mandolin else .29)


def mallet(f, d, take, kind):
    length = {'pan':.44,'marimba':.311,'rhodes':.53}[kind]
    t = time(d+length)
    p = TAU*f*(t+.000062*(1-np.exp(-128*t)))
    if kind == 'pan':
        # Two tuned upper modes and a wavery fifth, characteristic of a steel pan.
        y = np.sin(p + .32*np.sin(2*p)*np.exp(-21*t))*np.exp(-3.2*t)
        y += .59*np.sin(2.005*p+.8)*np.exp(-5.1*t)
        y += .49*np.sin(3.009*p+.2)*np.exp(-6.64*t)
        y += .23*np.sin(4.29*p)*np.exp(-22*t)
        y += .28*noise(t,711,7450)*np.exp(-t*109)
    elif kind == 'marimba':
        y = np.sin(p)*np.exp(-5.2*t)
        y += .355*np.sin(4.016*p)*np.exp(-14.36*t)
        y += .184*np.sin(9.05*p)*np.exp(-29*t)
        y += .55*noise(t,270,4900)*np.exp(-t*163)
    else:
        hammer = (.931+.07*take)*np.exp(-17*t)+.22*np.exp(-1.82*t)
        y = np.sin(p + hammer*np.sin(p*2.01))*np.exp(-1.53*t)
        y += .56*np.sin(1.003*p+.54)*np.exp(-1.89*t)
        y += .108*np.sin(7.027*p)*np.exp(-7.65*t)
        y += .17*noise(t,210,3100)*np.exp(-t*142)
        y *= .93 + .07*np.sin(TAU*4.7*t+.71*take)
    return filt(y,88,8950)*gate(t,.0021,length*.98)


def crystal(f, d, take):
    t = time(d+.62)
    p = phase(f*(1+.0016*np.sin(TAU*(4.73+.24*take)*t)))
    y = np.sin(p)+.31*np.sin(p*2.002+.47)+.22*np.sin(p*3.003)
    y += .18*np.sin(p*3.721)*np.exp(-3.82*t)
    y += .157*np.cos(p*.997)*np.exp(-.89*t)
    y += .081*noise(t,f*1.88,min(15400,f*2.14))
    return y*gate(t,min(.097,d*.43),.61)**1.33


def hardanger(f, d, take):
    """Bowed lead with lingering, softly ringing sympathetic strings."""
    t = time(d+.216)
    pitch = 1 - .014*np.exp(-t*47) + .0064*np.sin(TAU*(5.52+.09*take)*t+.24)
    p = phase(f*(pitch+.0018*noise(t,3,26)))
    y = np.zeros_like(t)
    for k in range(1, min(23,int(10400/f))):
        a = (.73+.27*np.cos(k*1.19))/k**.96
        y += a*(np.sin(p*k) + .42*np.sin(1.003*p*k+1.28))
    y += (.047+.08*np.exp(-t*62))*noise(t,430,8950)
    y = peaking(peaking(y,579,1.74,1.3), 2630,1.46,2.74)
    y = np.tanh(.91*y)*gate(t,min(.039,d*.31),.181)
    echo = (.19*np.sin(TAU*f*1.998*t)+.081*np.sin(TAU*f*3.002*t))
    return filt(y + echo*gate(t,.085,.208),131,7710)


def brass(f, d, take):
    t = time(d+.157)
    swell = (1-np.exp(-51*t))*(.82+.18*np.exp(-3.7*t))
    y = np.zeros_like(t)
    for i in [-1,0,1]:
        pitch = 1+.0037*i-.018*np.exp(-82*t)+.0018*np.sin(TAU*4.34*t+i)
        p = phase(f*pitch)+rng.uniform(0,TAU)
        for k in range(1,min(17,int(9000/f))):
            a = (1.36 if k in (2,3,4) else 1) / k**1.04
            y += a*np.sin(p*k+.015*take*k)*(swell if k<5 else swell**3)
    y += .073*noise(t,190,2910)*np.exp(-42*t)
    y = peaking(y,1290,1.58,2.7)
    return filt(np.tanh(y*.68),71,6160)*gate(t,.008,.147)


def organ(f, d, take):
    t = time(d+.33)
    p = TAU*f*t*(1+.0009*(take-1))
    y = np.zeros_like(t)
    for ratio, strength in [(.5,.69),(1,1),(2,.6),(3,.38),(4,.47),(6,.23),(8,.13)]:
        y += strength*(np.sin(ratio*p)+.45*np.sin(ratio*1.0021*p+.94))
    y += .031*noise(t,174,3470)
    return filt(y,76,7100)*gate(t,min(.046,.4*d),.305)


def timbre(kind, f, d, take):
    if kind in ('nylon','mandolin'):
        return strings(f,d,take,kind=='mandolin')
    if kind in ('rhodes','marimba','pan'):
        return mallet(f,d,take,kind)
    return {
        'concertina':concertina, 'whistle':whistle, 'crystal':crystal,
        'hardanger':hardanger, 'brass':brass, 'organ':organ,
    }[kind](f,d,take)
