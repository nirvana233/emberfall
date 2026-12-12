"""Arrangement, sound stage, and looping master for each battle area."""
from __future__ import annotations

import numpy as np

from dsp import (SR, TAU, add, compress, db, db_gain, filt, gate, loudness, mp3, noise,
                 peaking, phase, rng, room, samples, seed, time)
from instruments import drum, voice
from themes import SONGS


# Relative integrated loudness per stem, before bus processing.
MIX = {
    #        drums   cymbals bass   strings comp    plucks lead   fills   air
    'day':   [-22.0, -32.1, -25.2, -27.3, -29.2, -29.4, -22.4, -32.0, -43.3],
    'dusk':  [-21.8, -32.6, -25.4, -26.3, -28.2, -29.6, -22.1, -32.7, -44.2],
    'night': [-24.2, -33.4, -26.2, -26.3, -30.3, -27.8, -23.2, -33.1, -41.0],
    'boss':  [-21.4, -31.9, -24.9, -26.2, -25.2, -29.8, -22.8, -31.5, None],
    'haven': [-33.5, -37.2, -30.1, -28.6, -32.8, -26.5, -24.4, -34.8, -42.1],
}
STEMS = ['kit', 'metal', 'bass', 'pad', 'comp', 'pluck', 'lead', 'fills', 'air']
RACK = {
    'kit':   (34, 13600, .073), 'metal': (790, 14400, .17), 'bass': (34, 4560, .016),
    'pad':   (144, 7450, .38), 'comp':   (114, 7600, .18), 'pluck': (166, 10310, .27),
    'lead':  (152, 8730, .27), 'fills':  (228, 9520, .31), 'air':   (125, 12200, .03),
}


# Section-level swells and an instrumental break before the final reprise.
# Times are given in measures so these stay locked when the score tempo changes.
SWELLS = {
    'day': [(0,0), (7,-.7), (15,.1), (16,.97), (22,.81), (23.93,0), (24.5,-2.28), (28,-2),
            (31.8,.31), (32,1.08), (38,.8), (40,0)],
    'dusk': [(0,0), (4,-.61), (8,0), (13,.22), (16,.98), (22,.73), (24,-1.68),
             (28,-1.25), (32,.67), (35,.51), (36,0)],
    'night': [(0,0), (2,-1.46), (5,-1.13), (8,.39), (15,.51), (16,1.05), (21,.65),
              (24,-1.72), (28,-1.11), (31,.24), (32,0)],
    'boss': [(0,0), (7,-.29), (12,-.72), (16,.8), (22,.93), (24,-2.31), (28,-2.04),
             (31,.11), (36,.67), (40,.95), (45,1), (48,0)],
    'haven': [(0,0), (6,-.63), (8,.25), (15,.33), (16,-1.45), (19,-1.34), (22,-.31),
              (24,.57), (30,.21), (32,0)],
}


class Score:
    levels = MIX
    swells = SWELLS
    room_tail = {'night':1.91}

    def __init__(self, name, tempo, bars, pulses):
        self.name = name
        self.beat = 60 / tempo
        self.bars = bars
        self.pulses = pulses
        self.duration = bars*pulses*self.beat
        self.sixteenth = .5 if pulses == 6 else .25
        self.bus = {s: np.zeros((samples(self.duration), 2), np.float32) for s in STEMS}
        self.kicks = []
        self.bar = 0
        self.root = 0
        self.notes = []

    def note(self, stem, kind, at, note, beats, gain=1, pan=0, take=None):
        if take is None:
            take = int(rng.integers(0, 3))
        d = max(43, round(self.beat * beats * 1000))
        x = voice(kind, note, d, take)
        delay = rng.uniform(-.003, .004)
        t = (self.bar*self.pulses + at)*self.beat + delay
        add(self.bus[stem], t, x, gain*rng.uniform(.96, 1.04), pan, True)

    def drum(self, kind, at, gain=1, pan=0):
        stem = 'metal' if kind in ('hat', 'ride', 'crash', 'open', 'rise', 'shaker') else 'kit'
        t = (self.bar*self.pulses + at)*self.beat + rng.uniform(-.003, .003)
        if kind == 'kick':
            self.kicks.append(t)
        take = int(rng.integers(0, 4))
        add(self.bus[stem], t, drum(kind, take), gain*rng.uniform(.95, 1.03), pan, True)

    def rhythm(self):
        """Backbeat and fills. Pull the kit away in the bridge to leave space for melody."""
        b = self.bar
        stage = self.name
        group = b//8
        if b % 8 == 0:
            self.drum('crash', 0, .89, .36 if b%16 else -.35)
            self.drum('taiko', 0, .77, -.23)
        if b % 8 == 7 or b == self.bars-1:
            self.drum('rise', self.pulses - 1.54/self.beat, .52, .45)
        if stage == 'dusk':
            for i in range(12):
                self.drum('shaker', i*.5, [.61, .25, .47, .34, .71, .22][i%6], -.37)
            for t in ([0, 2, 4.5] if b%2 == 0 else [0, 1.5, 3.5, 5]):
                self.drum('kick', t, 1 if t == 0 else .83)
            for t in [0, 3]:
                self.drum('taiko', t, .87, -.19 if t == 0 else .22)
            if group != 4 or b < 34:
                self.drum('snare', 3, .81)
                self.drum('ride' if group == 2 else 'open', 3, .42, .3)
            self.drum('wood', 1, .38, -.46)
            self.drum('wood', 5, .31, .52)
            if b % 4 == 3:
                for i, kind in enumerate(('tom', 'tom', 'floor', 'taiko')):
                    self.drum(kind, 4 + i*.5, .52+i*.08, .26-i*.2)
        elif stage == 'boss':
            kicks = [0, .5, .75, 1.5, 2, 2.5, 2.75, 3.5] if b%2 == 0 else [0, .75, 1.5, 2, 2.25, 3.5]
            if group == 3:
                kicks = [0, 1.5, 3.5]
            for t in kicks:
                self.drum('kick', t, 1 if t in (0, 2) else .78)
            for t in ([1,3] if group != 3 else [2]):
                self.drum('snare', t, .98)
                self.drum('taiko', t, .48, .19)
            for i in range(8):
                kind = ('ride' if group in (2,4) else 'open') if i%2 == 0 else 'hat'
                self.drum(kind, i*.5, .55 if i%2 == 0 else .32, -.32)
            if b%4 == 3:
                for i, kind in enumerate(('snare', 'tom', 'tom', 'floor', 'floor', 'taiko')):
                    self.drum(kind, 2.5+i*.25, .51+i*.065, .44-i*.17)
        else:
            night = stage == 'night'
            softer = (night and group in (0,3)) or (not night and group == 3)
            if softer:
                kicks = [0, 2.5] if b%2 == 0 else [0, 1.5, 3.5]
            else:
                kicks = [0, 1.5, 2, 3.5] if b%2 == 0 else [0, .75, 2, 2.5]
            for t in kicks:
                self.drum('kick', t, 1 if t == 0 else .84)
            if not softer:
                self.drum('snare', 1, .85)
                self.drum('snare', 3, .93)
                self.drum('snare', 2.75 if b%2 else 1.75, .2)
                if b%2 == 0:
                    self.drum('taiko', 2, .51, .32)
            else:
                self.drum('wood', 1, .51, -.23)
                self.drum('taiko', 2, .61, .18)
                self.drum('wood', 3, .46, -.27)
            for i in range(8):
                kind = 'shaker' if softer or night else 'hat'
                if i == 7 and not softer:
                    kind = 'open'
                self.drum(kind, i*.5, .51 if i%2 == 0 else .36, -.28)
                if i%2 and not softer:
                    self.drum('shaker', i*.5+.25, .22, .42)
            if b%4 == 3:
                self.drum('tom', 3.25, .49, .28)
                self.drum('floor', 3.5, .66, -.17)
                if b%8 == 7:
                    self.drum('taiko', 3.75, .69, -.43)
                    self.drum('snare', 2.5, .36)
                    self.drum('snare', 2.75, .43)

    def backing(self):
        b, p = self.bar, self.pulses
        group = b//8
        boss = self.name == 'boss'
        night = self.name == 'night'
        dusk = self.name == 'dusk'
        root = self.root
        tones = self.notes
        bridge = group == 3 and not dusk
        # Sustained string desks sit at different pan positions, the melody in the middle.
        for i, n in enumerate(tones[:4]):
            kind = 'choir' if boss and group in (1,3,4) else 'strings'
            self.note('pad', kind, .012*i-.06, n, p-.1, [.8, .63, .56, .46][i], [-.72,.48,-.29,.69][i], i%2)
        if boss or dusk:
            self.note('pad', 'horn', 0, root+12, p*.37, .42, -.34)
            self.note('pad', 'horn', .5*p, root+19, p*.35, .32, .28)
        if dusk:
            positions = [0,1.5,2,3,4.5,5]
            bass = [0, 7, 12, 0, 7, 12 if b%2 else 7]
        elif boss and not bridge:
            positions = [0,.5,.75,1,1.5,2,2.5,2.75,3,3.5]
            bass = [0,0,0,7,0,0,0,0,12,7]
        elif bridge or (night and group == 0):
            positions = [0,1.5,2.5,3.5]
            bass = [0,7,12,7]
        else:
            positions = [0,.75,1.5,2,2.5,3,3.5]
            bass = [0,0,7,12,0,7,12 if b%2 else 7]
        for i, (t, semitones) in enumerate(zip(positions, bass)):
            d = (positions+[p])[i+1]-t
            self.note('bass','bass',t,root+semitones,d*.87,.94 if t%1 == 0 else .78,0,i%2)

        # Short string pulses alternate with power chords.
        electric = boss or (self.name == 'day' and group in (1,2,4)) or (dusk and group in (1,2))
        if electric:
            if boss and not bridge:
                power = [(0,.47,0),(.5,.2,0),(.75,.2,0),(1,.44,7),(1.5,.34,0),
                         (2,.47,0),(2.5,.2,0),(2.75,.2,0),(3,.46,12),(3.5,.38,7)]
            else:
                power = [(0,p*.43,0),(p*.5,p*.39,0)]
            for t, d, interval in power:
                for take in (0, 1):
                    kind = 'mute' if d < .4 else 'guitar'
                    self.note('comp', kind, t+take*.021, root+interval, d,
                              .7 if kind == 'mute' else .94, -.71 if take else .71, take)
        else:
            for i in range(12 if dusk else 8):
                if bridge and i%2:
                    continue
                n = tones[[0,1,2,1][i%4]]
                self.note('comp', 'spiccato', i*.5, n, .41, .64 if i%2 else .91,
                          -.41 if i%2 else .43, i%2)
                if not i%2:
                    self.note('comp','spiccato',i*.5,n+12,.35,.33,-.23,1)

        if boss:
            for i in range(8):
                n = tones[[0,1,2,1,0,2,3,2][i]]
                self.note('pluck','spiccato',.5*i,n,.36,.67 if i%2 else .87,
                          .25 if i%2 else -.37, i%2)
        else:
            # Plucked strings pass the ostinato from side to side.
            indices = ([0,1,2,3,4,3,2,0,1,3,2,1] if dusk else
                       [0,1,2,4,3,2,1,3] if b%2 else [0,2,3,1,4,3,2,1])
            for i, j in enumerate(indices):
                kind = 'bell' if night and i%3 == 1 else 'koto'
                gain = [.89,.56,.72,.61][i%4] * (1.24 if bridge else 1)
                self.note('pluck', kind, .5*i, tones[j]+(12 if kind=='bell' else 0),
                          .73, gain, -.54 if i%2 else .57, i%3)

    def square(self):
        # Light waltz: plucked bass, two gentle strums, and a bell answering the melody.
        b = self.bar
        self.drum('wood', 0, .42, -.16)
        for i in range(3):
            self.drum('shaker', i+.5, .52 if i else .83, .42)
        if b%4 == 3:
            self.drum('wood', 2.5, .26, .35)
        self.note('bass', 'bass', 0, self.root, 1.36, .82, 0, 0)
        if b%2:
            self.note('bass', 'bass', 2.5, self.root+7, .38, .45, 0, 1)
        for i in range(4):
            self.note('pad', 'strings', i*.014, self.notes[i], 2.86, .5, -.67+i*.42, i%2)
        for at in (1, 2):
            for i in range(3):
                self.note('comp', 'koto', at+i*.032, self.notes[1+i], .61, .52, .46, i)
        for i, k in enumerate([0, 1, 2, 4, 3, 2]):
            self.note('pluck', 'koto', i*.5, self.notes[k], .95, .9 if i%2==0 else .72, -.39, i%3)
        if b%2:
            self.note('fills', 'bell', 2, self.notes[3]+12, .63, .27, .36, 0)

    def melody(self, events):
        b = self.bar
        group = b//8
        pattern = {
            'haven': [('flute',0), ('koto',0), ('fiddle',0), ('flute',0)],
            'day':   [('flute',0), ('fiddle',-12), ('flute',0), ('koto',0), ('flute',0)],
            'dusk':  [('fiddle',0), ('flute',0), ('solo',-12), ('fiddle',0), ('flute',0)],
            'night': [('bell',0), ('flute',0), ('fiddle',-12), ('flute',0)],
            'boss':  [('horn',-12), ('fiddle',-12), ('solo',-12), ('horn',0), ('solo',-12), ('fiddle',-12)],
        }[self.name]
        lead, transpose = pattern[group]
        if self.name == 'day' and group == 3 and b%2:
            lead = 'flute'
        for i, (step, n, units) in enumerate(events):
            t = step*self.sixteenth
            d = units*self.sixteenth
            level = 1 if step%4 == 0 else .88
            if units == 1:
                level *= .81
            if lead == 'horn':
                level *= 1.08
            self.note('lead', lead, t, n+transpose, d*.89, level, .055, (i+b)%3)
            if units >= 4 and i == 0 and self.name != 'boss':
                # A short upper grace note, idiomatic to the flute.
                if b%4 == 2 and n <= 79:
                    self.note('fills', 'flute', t-.13, n+2, .105, .38, -.14, 1)
            if (units >= 3 and group in (1,2,4,5)) or (self.name == 'boss' and group==0 and i%2==0):
                kind = 'flute' if transpose < 0 else 'fiddle'
                shift = 0 if transpose < 0 else -12
                self.note('fills', kind, t+.019, n+shift, d*.81, .62, -.23, i%2)
            if d >= 1.25:
                # The short answer is offset from the sustained melody.
                for j in range(3):
                    tone = self.notes[[2,3,4][j]]
                    self.note('fills', 'bell' if self.name != 'boss' else 'koto',
                              t+.27+d*.2*j, tone+12, .32, .47, .47-j*.16, j)

    def ambience(self):
        if self.name == 'boss':
            return
        t = time(self.duration)
        x = self.bus['air']
        night = self.name == 'night'
        for c in range(2):
            wind = noise(t, 100, 545)*(.73+.16*np.sin(TAU*t*4/self.duration+.88*c))
            water = noise(t, 1240, 7400)*(.26 if night else .56)
            x[:,c] = (wind + water)*gate(t, .41, .41)
        if night:
            # Insects chirp in short irregular groups on either side.
            for at in np.arange(.4, self.duration-1, 1.93):
                f = rng.uniform(3700, 4330)
                pan = rng.uniform(-.91, .91)
                for k in range(int(rng.integers(3, 7))):
                    u = time(.048)
                    y = np.sin(TAU*f*u)*gate(u, .008, .025)
                    add(x, at+.071*k, y, .47, pan)
        else:
            for at in np.arange(.71, self.duration-1.3, 12.24):
                pan = rng.uniform(-.85, .85)
                for i in range(3):
                    length = rng.uniform(.119, .24)
                    u = time(length)
                    f = rng.uniform(1820, 2440) + rng.uniform(320, 830)*np.sin(3.92*u/length)
                    y = np.sin(phase(f))*np.sin(np.pi*u/length)**1.36
                    add(x, at+i*.248, y, 1.45, pan)

    def mix(self, verbose):
        def fit(x, level):
            return np.asarray(x*db_gain(level-loudness(x)), np.float32)

        total = np.zeros_like(self.bus['kit'])
        fx = np.zeros_like(total)
        sidechain = np.zeros(len(total), np.float32)
        tail = np.exp(-21*time(.224))*gate(time(.224), .004, .019)
        for t in self.kicks:
            add(sidechain, t-.0032, tail, wrap=True)
        for stem, target in zip(STEMS, self.levels[self.name]):
            if target is None:
                continue
            lo, hi, send = RACK[stem]
            x = self.bus[stem]
            handle = samples(.17)
            x = filt(np.concatenate([x[-handle:], x]), lo, hi)[handle:]
            if stem == 'lead':
                x = peaking(x, 2710, 1.04, -2.13)
                # A gentle tempo-synchronized stereo delay.
                delay = samples(self.beat*(1 if self.pulses==6 else .75))
                echo = filt(x, 330, 5700).mean(axis=1)
                x[:,0] += .17*np.roll(echo, delay)+.059*np.roll(echo, 3*delay)
                x[:,1] += .11*np.roll(echo, 2*delay)
            if stem in ('lead','bass','comp','pad','pluck'):
                x *= 1 - sidechain[:,None] * (.18 if stem == 'bass' else .057)
            x = fit(x, target)
            if stem in ('kit','bass','lead','pluck','comp'):
                x = fit(compress(x, -14 if stem=='kit' else -18, 2.25, .011,.116), target)
            total += x
            fx += x*send
            if verbose:
                print(f'  {stem:6} {loudness(x):5.1f} LUFS {db(np.max(np.abs(x))):5.1f} dBFS peak')
        total += room(fx, self.room_tail.get(self.name, 1.43), lo=286, hi=6050, predelay=.021, wrap=True)
        positions, gains = zip(*self.swells[self.name])
        bars = np.arange(len(total)) * self.bars / len(total)
        total *= db_gain(np.interp(bars, positions, gains))[:,None]
        total = fit(total, -16.4)
        total = compress(total, -5.7, 2.44, .009, .094)
        total = fit(total, -18.2 if self.name == 'haven' else -16.1)
        # Leave headroom for lossy coding and for the game's low-latency effects.
        threshold, ceiling = .58, .811
        v = np.abs(total)
        limited = threshold + (ceiling-threshold)*np.tanh((v-threshold)/(ceiling-threshold))
        return np.where(v > threshold, np.sign(total)*limited, total)

    def arrange(self):
        bars = SONGS[self.name]
        assert len(bars) == self.bars
        for self.bar, (harmony, events) in enumerate(bars):
            self.root, *self.notes = harmony
            if self.name == 'haven':
                self.square()
            else:
                self.rhythm()
                self.backing()
            self.melody(events)
        self.ambience()


def render(name, spec, handle, verbose=False):
    arranger, songs, seed_base, bitrate = Score, SONGS, 8725, 160
    if name == 'arena':
        from arena_score import ArenaScore, SONGS as matches
        arranger, songs, seed_base = ArenaScore, matches, 25183
    elif name in ('tower', 'eclipse'):
        from tower_score import TowerScore, SONGS as observatory
        arranger, songs, seed_base = TowerScore, observatory, 20831
        bitrate = 160 if name == 'eclipse' else 128
    elif name not in songs:
        from tide_score import TideScore, SONGS as tides
        arranger, songs, seed_base = TideScore, tides, 15371
        # The lighter arrangements are band-limited below 14.5 kHz. Leave
        # extra room for the dense dual guitars and cymbals in the boss fight.
        bitrate = 160 if name == 'dragon' else 128
    seed(seed_base + list(songs).index(name)*17)
    voice.cache_clear()
    drum.cache_clear()
    score = arranger(name, *spec)
    print(f'arranging {name}…', flush=True)
    score.arrange()
    wave = score.mix(verbose)
    n = samples(handle)
    print(f'{name}: {len(wave)/SR:.3f}s · {loudness(wave):.2f} LUFS · {db(np.max(np.abs(wave))):.2f} dBFS peak', flush=True)
    mp3(name, np.concatenate([wave[-n:], wave, wave[:n]]), bitrate)
