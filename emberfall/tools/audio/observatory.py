"""Instruments for the tower. The escapement also closes the star-blessing cadence."""
from __future__ import annotations

import numpy as np

from dsp import SR, TAU, add, curve, filt, gate, noise, peaking, phase, time, unit
from instruments import norm, table


def celesta(f, d, take):
    """Felt hammer, two lightly detuned bars and a sustaining resonator."""
    t = time(d+.586)
    p = TAU*f*(t+.000022*(1-np.exp(-137*t)))
    x = np.zeros_like(t)
    for k, gain, rate in [(1,1,2.1), (1.002,.29,2.6), (2.004,.39,3.8),
                          (3.936,.27,8.1), (5.505,.15,12), (8.17,.083,16)]:
        if k*f < 12500:
            x += gain*np.sin(k*p+.35*take)*np.exp(-rate*t)
    x += noise(t, 715, 6800)*.23*np.exp(-151*t)
    x += .21*np.sin(.998*p+.74)*(1-np.exp(-25*t))*np.exp(-1.86*t)
    return filt(x, 156, 9820)*gate(t, .0027, .56)


def dulcimer(f, d, take):
    """Hammered triple string course and a short bridge knock."""
    t = time(d+.305)
    p = TAU*f*(t+.000065*(1-np.exp(-112*t)))
    x = np.zeros_like(t)
    point = .178 + .017*take
    for k in range(1,min(22,int(11800/f))):
        m = p*k*np.sqrt(1+.00011*k*k)
        strings = np.sin(m)+.45*np.sin(m*1.0039+.48)+.39*np.sin(m*.9962-.32)
        x += strings*np.sin(np.pi*point*k)*np.exp(-(3.04+.61*k)*t)/k**1.32
    x += .17*noise(t,1540,7910)*np.exp(-118*t)
    x += .079*noise(t,240,1050)*np.exp(-88*t)
    x = peaking(peaking(x,415,1.1,1.87),1240,1.7,1.64)
    return filt(x,132,9520)*gate(t,.0018,.284)


def violin(f, d, take):
    """An up- or down-bow attack, then fingertip vibrato and a late swell."""
    t = time(d+.146)
    u = t/d
    vib = np.sin(TAU*(5.72-.16*take)*t+.65*take)
    vibrato = vib*.0101*curve(t,0,0,.072,.09,.255,.88,.398,1)
    scoop = (.017+.006*take)*np.exp(-67*t)
    p = phase(f*(1-scoop+vibrato+.0014*noise(t,4,27)))
    x = np.zeros_like(t)
    q = np.sin(TAU*4.32*t+.48*take)
    for k in range(1,min(27,int(10400/f))):
        bow_position = .87+.13*np.cos(.93*k)
        x += np.sin(k*p+.16*k+.053*q)*bow_position/k**.969
    x += noise(t,780,8660)*(.031+.105*np.exp(-68*t))
    for freq, q, gain in ((455,2.1,2.36),(575,3.5,1.58),(1080,1.69,-1.54),(2700,1.32,2.04)):
        x = peaking(x,freq,q,gain)
    x = filt(.46*x+.54*np.tanh(x),176,7630)
    pressure = curve(u,0,.69,.17,1,.39,.83,.72,1.04,1,.87,1.19,.73)
    env = np.sin(gate(t,min(.034,d*.255),.138)*1.57)
    return x*pressure*env*(1+.042*vib)


def cor(f, d, take):
    """English horn with two reeds and a warm, dark bell."""
    t = time(d+.105)
    v = np.sin(TAU*(4.94+.21*take)*t+.71*take)*np.minimum(1,t/.32)
    p = phase(f*(1+.0068*v-.023*np.exp(-88*t)+.0014*noise(t,5,36)))
    x = np.zeros_like(t)
    for k in range(1,min(22,int(8930/f))):
        gain = (1.07 if k%2 else .68)*np.exp(-.103*k)/k**.77
        x += gain*np.sin(k*p+.29*k+.044*v)
    x += noise(t,541,4210)*(.035+.086*np.exp(-88*t))
    x = peaking(peaking(x,960,1.69,5.24),1510,2.22,2.61)
    x = filt(np.tanh(x*.97),131,4300)
    return x*gate(t,min(.041,d*.34),.099)*(.96+.053*v)


def pulse(f, d, take):
    """Bass oscillator with a damped resonant attack and a clean sub underneath."""
    t = time(d+.047)
    p = phase(f*(1+.072*np.exp(-122*t)+.0007*(take-1)))
    attack = np.exp(-16.5*t)
    body = np.sin(p+.49*attack*np.sin(3*p))
    body += .42*np.sin(2*p-.51)+.18*np.sin(3.001*p-.45)
    upper = np.zeros_like(t)
    for k in range(4,23):
        upper += np.sin(p*k+.12*k)*np.exp(-(.87+.83*k)*t)/k**.78
    x = .68*np.tanh(1.91*(body+.86*upper)) + .48*np.sin(p)
    x += .15*noise(t,830,4680)*np.exp(-197*t)
    x = peaking(peaking(x,164,1.81,-2.5),663,1.37,2.7)
    return filt(x,30,3160)*gate(t,.0028,.046)*(.78+.22*attack)


def synth(f, d, take, lead):
    """Detuned, band-limited saws with a changing pulse width and a bowed attack."""
    release = .114 if lead else .221
    t = time(d+release)
    vib = np.sin(TAU*(5.18+.11*take)*t+.31*take)*np.minimum(1,t/.39)
    scoop = (.023+.018*take)*np.exp(-50*t) if lead else .004*np.exp(-74*t)
    p = f/SR*np.cumsum(1 - scoop + (.009 if lead else .0025)*vib)
    shape = table(min(49,int(11400/f)))
    x = np.zeros_like(t)

    def saw(position):
        j = (position%1)*4096
        n = j.astype(np.int32)
        return shape[n]+(shape[n+1]-shape[n])*(j-n)

    for k in (-2,-1,0,1,2):
        ratio = 1+k*(.0028 if lead else .0052)
        cycle = p*ratio+.051*take+k*.093
        x += saw(cycle)*(1 if k==0 else .53)
    x -= .72*saw(p+.37+.11*np.sin(TAU*1.95*t+.79*take))
    x = .57*np.tanh(.81*x)+.32*np.sin(TAU*p)
    x += .13*np.sin(2*TAU*p+.03*vib)
    x = filt(peaking(x,1910,1.41,-1.87), 121, 5700 if lead else 4040)
    envelope = np.exp(-t*(4.2 if lead else 8.1))
    x = x*(.57+.43*envelope) + filt(x,0,1000)*(.43-.43*envelope)
    return x*gate(t,min(.016 if lead else .032,d*.22),release*.97)


def escapement(take):
    """One tick and the tiny return click as the opposite pallet catches."""
    t = time(.141)
    at = .012 if take%2==0 else .017
    pitch = [832,674,862,692][take]
    p = TAU*pitch*t
    body = np.sin(p)+.49*np.sin(2.39*p)+.28*np.sin(5.93*p)
    x = body*np.exp(-93*t) + .82*noise(t,1270,10340)*np.exp(-274*t)
    add(x,at,body*np.exp(-112*t)+.52*noise(t,897,6570)*np.exp(-239*t),.49)
    return norm(filt(x,543,9840)*gate(t,.00048,.019))


def clap(take):
    t = time(.238)
    body = np.zeros_like(t)
    for at in [0,.007+.0006*take,.014,.022+.0004*take]:
        env = np.exp(-t*(158 if at<.019 else 27))
        add(body,at,noise(t,630,6410)*env)
    body = peaking(np.tanh(body*.77),1300,1.13,3.1)
    return norm(body*gate(t,.00074,.027))


def swell(d, rising, take):
    t = time(d)
    u = t/d if rising else 1-t/d
    f = 177*15**u*(1+.013*take)
    edge = noise(t,67,457)*np.sin(phase(f)) + .58*noise(t,135,8300)
    low = np.sin(phase(44*4**u))*.54 if not rising else 0
    return unit((edge+low)*u**1.78*gate(t,.007,.036))


def timbre(kind,f,d,take):
    if kind in ('nova','wash'):
        return synth(f,d,take,kind=='nova')
    return {
        'celesta':celesta,'dulcimer':dulcimer,'violin':violin,'cor':cor,'pulse':pulse,
    }[kind](f,d,take)
