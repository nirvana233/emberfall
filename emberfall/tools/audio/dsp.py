"""Shared offline signal processing. All audio is synthesized here at 44.1 kHz."""
from __future__ import annotations

import os
import subprocess
from pathlib import Path

import numpy as np
from scipy import signal, ndimage

SR = 44100
TAU = 2 * np.pi
ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'public' / 'sound'
rng = np.random.default_rng(2468)


def seed(s):
    rng.bit_generator.state = np.random.default_rng(s).bit_generator.state


def samples(seconds):
    return round(seconds * SR)


def time(seconds):
    return np.arange(samples(seconds), dtype=np.float64) / SR


def hz(note):
    return 440 * 2 ** ((note - 69) / 12)


def phase(f):
    return (TAU / SR) * np.cumsum(f, dtype=np.float64)


def curve(t, *points):
    return np.interp(t, points[::2], points[1::2])


def gate(t, attack, release):
    d = (len(t) - 1) / SR
    return np.minimum(1, t / attack) * np.maximum(0, np.minimum(1, (d - t) / release))


def unit(x):
    return x / (np.max(np.abs(x)) + 1e-9)


def rms(x):
    return float(np.sqrt(np.mean(x * x)))


def db(x):
    return 20 * np.log10(np.maximum(x, 1e-9))


def db_gain(d):
    return 10 ** (d / 20)


def filt(x, lo=0, hi=0, order=2):
    if not lo and not hi:
        return x
    if lo and hi:
        mode, freqs = 'bandpass', [lo, hi]
    else:
        mode, freqs = ('highpass', lo) if lo else ('lowpass', hi)
    return signal.sosfilt(signal.butter(order, freqs, btype=mode, fs=SR, output='sos'), x, axis=0)


def noise(t, lo=0, hi=0):
    n = filt(rng.standard_normal(len(t)), lo, hi)
    return n / max(rms(n), 1e-6)


def peaking(x, freq, q, amount):
    """Constant-Q parametric EQ section."""
    a = 10 ** (amount / 40)
    w = TAU * freq / SR
    alpha = np.sin(w) / (2 * q)
    m = -2 * np.cos(w)
    return signal.lfilter([1 + alpha*a, m, 1 - alpha*a], [1 + alpha/a, m, 1 - alpha/a], x, axis=0)


def add(bus, t, x, gain=1.0, pan=0.0, wrap=False):
    """Linear mix or wrap-around mix for a perfectly looped arrangement."""
    i = samples(t)
    if wrap:
        i %= len(bus)
    n = min(len(x), len(bus) - i)
    if n < 1:
        return
    if bus.ndim == 1:
        bus[i:i+n] += x[:n] * gain
    elif x.ndim == 2:
        bus[i:i+n] += x[:n] * gain
    else:
        l = gain * np.sqrt(1 - pan)
        r = gain * np.sqrt(1 + pan)
        bus[i:i+n, 0] += x[:n] * l
        bus[i:i+n, 1] += x[:n] * r
    if wrap and n < len(x):
        add(bus, 0, x[n:], gain, pan, True)


def room(x, decay, lo=210, hi=7100, predelay=.012, wrap=False):
    """Diffuse, decorrelated stereo hall with a common first reflection."""
    t = time(decay)
    out = np.zeros((len(x), 2), dtype=np.float32)
    downmix = x if x.ndim == 1 else x.mean(axis=1)
    for c in range(2):
        ir = noise(t, lo, hi) * np.exp(-6.25*t/decay) * gate(t, .015, .02)
        ir[:samples(predelay)] = 0
        ir /= np.linalg.norm(ir) + 1e-9
        for a, g in [(.003, .32), (.017 + c*.007, .23), (.038 - c*.009, -.15)]:
            ir[samples(a + predelay)] += g
        wet = signal.oaconvolve(downmix.astype(np.float32), ir.astype(np.float32))
        out[:, c] = wet[:len(x)]
        if wrap:
            out[:len(wet)-len(x), c] += wet[len(x):]
    return out


def k_weight(x):
    """BS.1770 K-weighting at 44.1 kHz, used for mix consistency."""
    a = signal.lfilter(
        [1.53084123, -2.65097999, 1.16907908], [1, -1.66365511, .71259543], x, axis=0)
    return signal.lfilter([1, -2, 1], [1, -1.98916967, .98919904], a, axis=0)


def loudness(x):
    w = k_weight(x)
    return -0.691 + db(rms(w)) + (3.01 if w.ndim == 2 else 0)


def max_loudness(x, seconds=.05):
    w = k_weight(x)
    n = min(len(w), samples(seconds))
    energy = w*w if w.ndim == 1 else np.sum(w*w, axis=1)
    energy = np.cumsum(np.r_[0, energy])
    return -0.691 + 10 * np.log10(1e-12 + np.max(energy[n:] - energy[:-n]) / n)


def compress(x, threshold=-16, ratio=3, lookahead=.012, release=.10):
    peak = np.max(np.abs(x), axis=1)
    env = ndimage.maximum_filter1d(peak, samples(lookahead) * 2, mode='wrap')
    reduction = np.maximum(db(env) - threshold, 0) * (1 - 1/ratio)
    release_env = ndimage.gaussian_filter1d(reduction[::64], SR*release/320, mode='wrap')
    gain = np.interp(np.arange(len(x)), np.arange(0, len(x), 64), release_env)
    return x * db_gain(-gain[:, None])


def mp3(name, x, bitrate):
    if not np.isfinite(x).all() or np.max(np.abs(x)) >= 1:
        raise ValueError(f'Invalid signal before encoding {name}')
    OUT.mkdir(parents=True, exist_ok=True)
    command = [
        'ffmpeg', '-loglevel', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-',
        '-vn', '-c:a', 'libmp3lame', '-b:a', f'{bitrate}k', '-compression_level', '1',
        '-metadata', 'album=Emberfall', '-metadata', f'title={name}', '-write_xing', '1',
        str(OUT / (name + '.mp3'))
    ]
    subprocess.run(command, input=x.astype('<f4').tobytes(), check=True)
    if os.environ.get('EMBER_PROOF'):
        from scipy.io import wavfile
        wavfile.write(str(Path(os.environ['EMBER_PROOF']) / (name + '.wav')), SR, x.astype(np.float32))


def decoded(name):
    p = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', str(OUT / (name + '.mp3')),
                        '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], stdout=subprocess.PIPE, check=True)
    return np.frombuffer(p.stdout, dtype='<f4').reshape((-1, 2))
