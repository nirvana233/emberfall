"""Check the shipped MP3s, including their decoded sample counts, levels and cue boundaries."""
import re
import subprocess

import numpy as np

from dsp import OUT, SR, db, decoded, max_loudness, samples
from render import BANKS, HANDLE, SCORES


def meter(name):
    p = subprocess.run([
        'ffmpeg', '-hide_banner', '-nostats', '-i', str(OUT / f'{name}.mp3'),
        '-filter_complex', 'ebur128=peak=true', '-f', 'null', '-'
    ], check=True, stderr=subprocess.PIPE, text=True)
    summary = p.stderr.split('Summary:')[-1]
    level = float(re.search(r'I:\s*([-\d.]+) LUFS', summary)[1])
    spread = float(re.search(r'LRA:\s*([-\d.]+) LU', summary)[1])
    peak = float(re.search(r'Peak:\s*([-\d.]+) dBFS', summary)[1])
    assert peak <= -.75, (name, peak)
    print(f'{name:7} {level:.1f} LUFS   LRA {spread:.1f} LU   {peak:.1f} dBTP')
    return level


if __name__ == '__main__':
    for name, (tempo, bars, beats) in SCORES.items():
        data = decoded(name)
        h = samples(HANDLE)
        n = samples(bars*beats*60/tempo)
        assert len(data) == n + 2*h
        assert abs(meter(name) - (-18.6 if name == 'haven' else -16.5)) < .4
        # Encoder handles should align without drift on both sides of the cut.
        left, right = data[:2*h].mean(axis=1), data[n:].mean(axis=1)
        assert np.corrcoef(left, right)[0, 1] > .96
        assert np.isfinite(data).all()

    for filename, module in BANKS.items():
        cues = module.CUES
        meter(filename)
        bank = decoded(filename)
        cursor = samples(.063)
        total = 0
        for name, (length, takes, target) in cues.items():
            for i in range(takes):
                clip = bank[cursor:cursor + samples(length)]
                assert abs(max_loudness(clip) - target) < 2, (name, i)
                cursor += samples(length)
                gap = bank[cursor+samples(.012):cursor+samples(.052)]
                assert db(np.max(abs(gap))) < -56, (name, i)
                cursor += samples(.063)
                total += 1
        assert cursor == len(bank)
        print(f'{total} takes across {len(cues)} cues, {len(bank)/SR:.2f} s')
