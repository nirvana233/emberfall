"""Small acoustic/electric instrument rack for the four original stage scores."""
from __future__ import annotations

from functools import lru_cache

import numpy as np

from dsp import TAU, SR, curve, filt, gate, hz, noise, peaking, phase, rng, samples, time, unit


def norm(x):
    # Controlled crest factor across different notes, without changing the tail.
    peak = np.max(np.abs(x))
    e = np.cumsum(np.r_[0, x*x])
    n = min(samples(.075), len(x))
    energy = np.sqrt(np.max(e[n:] - e[:-n]) / n)
    return np.asarray(x / (peak*.24 + energy*1.75 + 1e-9), np.float32)


def settle(t, speed):
    return 1 - np.exp(-speed*t)


def reed(f, d, take, bow=False):
    """Melodic bamboo flute or a bowed fiddle with a slight attack scoop."""
    t = time(d + (.124 if bow else .079))
    wobble = np.sin(TAU*(5.28+.14*take)*t + .6*take)
    v = (.0082 if bow else .006)*wobble*settle(t, 4.1)
    pitch = f*(1 + v + noise(t, 3, 19)*.0015 - (.024+.008*take)*np.exp(-91*t))
    p = phase(pitch)
    env = gate(t, min(.047 if bow else .031, d*.26), .12 if bow else .078)
    env = np.sin(1.57*env)**.74 * (.93 + .047*wobble + .04*noise(t, 3, 11))
    if bow:
        x = np.zeros_like(t)
        for k in range(1, min(23, int(10000/f))):
            gain = (.76 + .24*np.cos(1.15*k)) / k**.9
            x += gain * np.sin(k*p + .35*k + .07*np.sin(t*46))
        x += .039*noise(t, 450, 8700)
        x = peaking(peaking(x, 1390, 2, 2.6), 2860, 2.3, 3.1)
        x = .4*x + .6*np.tanh(x)
    else:
        x = np.sin(p) + (.335 + .11*wobble)*np.sin(2*p+.22)
        x += (.25 - .11*settle(t, 8))*np.sin(3*p+.12) + .071*np.sin(4*p+1.41)
        x += .067*np.sin(5*p) + .021*np.sin(6*p+.7)
        x += (.056 + .23*np.exp(-t*22))*noise(t, 575, 6700)
        x += .037*noise(t, f*.8, f*1.2)
        x = peaking(x, 1680, 1.36, 1.35)
    return norm(filt(x*env, 178, 9000))


def pluck(f, d, take, bell=False):
    """Pluck position, string stiffness, and bridge resonances shape each note."""
    t = time(d + (.57 if bell else .305))
    u = t + .000047 * settle(t, 115)
    pickup = .12 + .006*take
    point = .174 + .014*take
    x = np.zeros_like(t)
    b = .00037 if bell else .000046
    for k in range(1, min(30, int(13000/f))):
        s = np.sin(k*point*np.pi) * np.sin(k*pickup*np.pi) / k**1.64
        rate = (.96 + .147*k) if bell else (2.54 + .32*k)
        a = TAU*f*k*np.sqrt(1+b*k*k)
        x += s*np.exp(-rate*t)*(np.cos(a*u)+.29*np.cos(a*1.0018*u+.8))
    if bell:
        x += .17*np.sin(TAU*f*t)*np.exp(-2.5*t)
        x += .061*np.sin(TAU*f*2.704*t)*np.exp(-6.1*t)
    else:
        x += .039 * noise(t, 340, 8900)*np.exp(-116*t)
        x = peaking(peaking(x, 429, 1.6, 2.2), 1910, 1.22, 2.7)
    x *= gate(t, .003 if bell else .0014, .54 if bell else .29)
    return norm(filt(x, 125, 8200 if bell else 10200))


def string_bass(f, d, take):
    t = time(d + .045)
    p = phase(f*(1 + .031*np.exp(-87*t) + .00064*take))
    x = sum(np.sin(p*k+.34*k)*np.exp(-(.68+k*.31)*t) / k**1.03 for k in range(1, 14))
    x += .14*noise(t, 640, 3250)*np.exp(-164*t)
    x = .65*np.tanh(1.57*x) + .31*np.sin(p)
    x *= gate(t, .003, .049)
    return norm(filt(x, 29, 2800))


def guitar(f, d, take, muted=False, solo=False):
    t = time(d + (.037 if muted else .124))
    x = np.zeros_like(t)
    if solo:
        vib = .014*np.sin(TAU*5.7*t)*settle(t, 3.6)
        vib -= (.037 + .023*take)*np.exp(-54*t)
    else:
        vib = .0021*np.sin(TAU*3.9*t)*settle(t, 5)
    for ratio in ([1] if solo else [1, 1.4991, 2.003]):
        f0 = f * ratio * (.9981 if take % 2 else 1.0024)
        p = phase(f0*(1 + vib + .0091*np.exp(-44*t)))
        raw = np.zeros_like(t)
        for k in range(1, min(14, int(8200/f0))):
            amplitude = np.sin((.21 + .009*take)*np.pi*k) / k**.91
            raw += amplitude*np.cos(p*k*(1 + .000035*k*k) + .116*k*take)*np.exp(-(.81+.34*k)*t)
        x += raw / ratio**.9
    x += .171*noise(t, 950, 6700)*np.exp(-126*t)
    x = np.tanh(filt(x, 78, 6100) * (3.41 if solo else 4.22))
    if muted:
        x *= np.exp(-11.6*t)
    # Speaker cabinet contour.
    x = peaking(x, 155, .85, 3)
    x = peaking(x, 684, .88, -2.84)
    x = peaking(x, 1430 if solo else 1760, 1.64, 3.51)
    x = peaking(x, 3450, 1.41, -2.41)
    x = filt(x, 77, 5590, 4) * gate(t, .003, .042 if muted else .113)
    return norm(x)


@lru_cache(maxsize=18)
def table(harmonics, choir=False):
    t = np.arange(4096)*TAU/4096
    x = sum(np.sin(k*t + .16*np.sin(k)) / k**(1.18 if choir else .97)
            for k in range(1, harmonics+1))
    return np.r_[x, x[0]]


def section(f, d, take, kind):
    """Independent pitch fluctuations for five desks in the string/choral section."""
    choir = kind == 'choir'
    stab = kind == 'spiccato'
    horn = kind == 'horn'
    release = .102 if stab else .312 if choir else .209
    t = time(d + release)
    wavetable = table(min(28, int(11800/f)), choir)
    x = np.zeros_like(t)
    for i in range(-2, 3):
        offset = rng.uniform(0, 1)
        pitch = 1 + .0027*i + .0011*(take-1)
        vibrato = np.sin(TAU*t*(5.48 + .19*i)+offset*TAU)*(.0041 if not horn else .0023)
        drift = noise(t, 2, 10)*.00094
        p = f/SR * np.cumsum(pitch + vibrato + drift)
        j = ((p + offset) % 1)*4096
        n = j.astype(np.int32)
        x += wavetable[n] + (wavetable[n+1] - wavetable[n])*(j-n)
    if choir:
        x += noise(t, 270, 5400)*.046
        for band, q, amount in [(730, 4, 10), (1170, 5, 7), (2440, 6, 6.4), (3280, 5, 3.2)]:
            x = peaking(x, band * (1 + .014*take), q, amount)
        x = filt(x, 120, 4900)
    elif horn:
        x = filt(peaking(x, 890, 1.45, 3.97), 80, 3500)
        x = np.tanh(x*.58)
    else:
        x += noise(t, 690, 8300)*.065
        x = peaking(peaking(x, 455, 1.61, .75), 2000, 1.38, 1.56)
        x = filt(x, 94, 6800)
    if stab:
        env = gate(t, min(.014,d*.19), .09) * np.exp(-6*t)
    else:
        env = gate(t, min(.176 if choir else .056 if horn else .124, d*.3), release*.99)
        env = np.sin(env*1.57)**1.22 * (1 - .14*np.sin(np.pi*t/(d+release)))
    return norm(x * env)


@lru_cache(maxsize=412)
def voice(kind, note, millis, take=0):
    f = hz(note)
    d = millis/1000
    if kind in ('flute', 'fiddle'):
        return reed(f, d, take, kind == 'fiddle')
    if kind in ('koto', 'bell'):
        return pluck(f, d, take, kind == 'bell')
    if kind in ('guitar', 'mute', 'solo'):
        return guitar(f, d, take, muted=kind=='mute', solo=kind=='solo')
    if kind == 'bass':
        return string_bass(f, d, take)
    if kind in ('strings', 'spiccato', 'horn', 'choir'):
        return section(f, d, take, kind)
    if kind in ('pipa', 'wheel', 'dizi', 'erhu'):
        from arena_band import timbre
        return norm(timbre(kind, f, d, take))
    if kind in ('celesta', 'dulcimer', 'violin', 'cor', 'pulse', 'nova', 'wash'):
        from observatory import timbre
        return norm(timbre(kind, f, d, take))
    from maritime import timbre
    return norm(timbre(kind, f, d, take))


@lru_cache(maxsize=96)
def drum(kind, take):
    k = 1 + (take-1.5)*.013
    if kind == 'kick':
        t = time(.355)
        p = phase(k*(52 + 117*np.exp(-64*t) + 243*np.exp(-378*t)))
        x = np.tanh((np.sin(p) + .21*np.sin(2.1*p))*1.67)*np.exp(-13.83*t)
        x += .57*noise(t, 1150, 8300)*np.exp(-368*t)
    elif kind == 'snare':
        t = time(.322)
        p = phase(k*(182 + 152*np.exp(-127*t)))
        head = np.sin(p) + .43*np.sin(p*1.57+.6) + .23*np.cos(p*2.29)
        x = head*np.exp(-27*t) + .56*noise(t, 620, 11600)*np.exp(-18*t)
        x += .31*noise(t, 1990, 10200)*np.exp(-53*t)
        x = np.tanh(x*1.84)
    elif kind in ('taiko', 'tom', 'floor', 'wood'):
        base, dur = {'taiko': (78, .67), 'tom': (143, .37), 'floor': (100, .44),
                     'wood': (394, .182)}[kind]
        t = time(dur)
        p = phase(k*base*(1 + .43*np.exp(-57*t) + .153*np.exp(-23*t)))
        head = np.sin(p) + .47*np.sin(p*1.605+.19) + .28*np.sin(p*2.13+1.1)
        x = head*np.exp(-6*t/dur)
        x += .46*noise(t, 84, 2210)*np.exp(-23*t/dur)
        x += .69*noise(t, 1280, 7900)*np.exp(-173*t)
        x = np.tanh(x*1.37)
    else:
        dur = {'hat': .108, 'open': .334, 'ride': .59, 'crash': 1.91, 'rise': 1.63,
               'shaker': .141}[kind]
        t = time(dur)
        if kind == 'shaker':
            x = noise(t, 4700, 13700) * np.exp(-((t-.035)/.027)**2)
        else:
            # Dense inharmonic modes blended into a diffuse high-frequency tail.
            partials = np.zeros_like(t)
            for _ in range(22):
                f = rng.uniform(3100, 11300)
                partials += np.sin(TAU*t*f+rng.random()*TAU)
            x = .184*partials + noise(t, 2700, 14000)
            x = filt(np.tanh(x), 4100, 14500)
            x *= np.exp(-5.32*t/dur)
            if kind == 'ride':
                x += .17*np.sin(TAU*4080*k*t)*np.exp(-7.6*t)
            if kind == 'rise':
                x = x[::-1] * np.sin(np.pi*t/dur)**.4
    return norm(x * gate(t, .0019 if kind == 'crash' else .00051, .022))
