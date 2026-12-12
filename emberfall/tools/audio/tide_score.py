"""Orchestration and location sound for the Ice Tide chapter."""
from __future__ import annotations

import numpy as np

from dsp import TAU, add, filt, gate, noise, phase, rng, time
from score import Score
from tide_themes import SONGS


LEAD = {
    'surf': [('hardanger',0),('whistle',0),('concertina',-12),('hardanger',0),
             ('mandolin',0),('whistle',0),('hardanger',0)],
    'reef': [('pan',0),('rhodes',0),('flute',0),('crystal',0),('pan',0)],
    'aurora': [('hardanger',0),('whistle',0),('fiddle',-12),('crystal',0),
               ('hardanger',0),('whistle',0)],
    'dragon': [('brass',-12),('fiddle',-12),('solo',-12),('choir',0),('solo',-12),('brass',-12)],
}


class TideScore(Score):
    levels = {
        #          kit   cymbals bass  strings comp  plucks  lead  fills   air
        'surf':   [-22.9,-32.8,-25.3,-29.1,-28.1,-29.7,-21.9,-30.3,-42.2],
        'reef':   [-24.3,-33.8,-24.8,-27.0,-28.8,-27.5,-21.8,-31.4,-39.8],
        'aurora': [-23.9,-34.3,-26.1,-26.7,-28.7,-29.8,-22.4,-30.5,-42.1],
        'dragon': [-21.6,-31.5,-25.2,-25.7,-25.4,-29.1,-22.3,-29.7,-42.8],
    }
    swells = {
        'surf': [(0,0),(4,.3),(8,.87),(14,.31),(16,-.92),(22,-.58),(24,.7),(31,1.14),
                 (32,-2.38),(37,-2.09),(40,.15),(45,.84),(48,1.1),(54,.81),(56,0)],
        'reef': [(0,0),(6,-.75),(8,.23),(14,.43),(16,.91),(21,1.18),(24,-1.78),
                 (28,-1.35),(32,.4),(35,-.35),(36,0)],
        'aurora': [(0,0),(6,-.46),(8,.34),(14,.55),(16,1.12),(21,.76),(24,-2.79),
                   (28,-2.19),(32,.36),(39,.67),(40,1.03),(46,.05),(48,0)],
        'dragon': [(0,0),(7,.35),(8,-.48),(15,.23),(16,.72),(22,1.12),(24,-2.91),
                   (28,-2.25),(31.74,-.2),(32,1.07),(37,.71),(40,.2),(45,.8),(48,0)],
    }
    room_tail = {'surf':1.22,'reef':2.47,'aurora':2.12,'dragon':1.66}

    def arrange(self):
        bars = SONGS[self.name]
        assert len(bars) == self.bars
        part = getattr(self, self.name)
        for self.bar, (harmony, events) in enumerate(bars):
            self.root, *self.notes = harmony
            self.group = self.bar//8
            self.sub = self.bar%8
            part()
            self.melody(events)
        if self.name == 'reef':
            # Less brittle up close, as if the membranes are playing under water.
            self.bus['kit'] = filt(self.bus['kit'],48,5300)
        self.ambience()

    def pad(self, kind, strength=1, count=4):
        for i,n in enumerate(self.notes[:count]):
            self.note('pad', kind, -.04+i*.021, n, self.pulses-.1,
                      strength*[.81,.64,.51,.47,.36][i], [-.62,.43,-.37,.68,.22][i], i%2)

    def bass(self, pattern):
        for i,(at, shift, duration, level) in enumerate(pattern):
            self.note('bass','bass',at,self.root+shift,duration,level,0,i%2)

    def strum(self, kind, at, duration, gain, pan, start=1, reverse=False):
        notes = self.notes[start:start+3]
        if reverse:
            notes = notes[::-1]
        for i,n in enumerate(notes):
            self.note('comp', kind, at+i*.043, n, duration, gain*(1-i*.085), pan, i)

    def melody(self, events):
        b,g = self.bar,self.group
        kind, register = LEAD[self.name][g]
        if self.name == 'reef' and g == 1 and self.sub >= 4:
            kind = 'whistle'
        if self.name == 'aurora' and g == 4 and self.sub >= 4:
            kind = 'whistle'
        for i,(step,n,count) in enumerate(events):
            at,d = step*self.sixteenth,count*self.sixteenth
            level = 1 if step % (6 if self.name=='surf' else 4) == 0 else .86
            if count == 1:
                level *= .78
            if self.name == 'aurora' and 4 <= step < 8:
                at -= .061
            if kind in ('pan','rhodes','mandolin'):
                level *= 1.14
            self.note('lead',kind,at,n+register,d*(.82 if self.name=='surf' else .9),level,.041,(i+b)%3)
            if self.name == 'surf':
                if self.sub in (0,3,6) and count>=3:
                    self.note('fills','whistle' if kind!='whistle' else 'hardanger',
                              at+.037,n,d*.77,.59,.21,i%2)
                if g in (1,3,5,6) and step in (0,6):
                    self.note('fills','concertina',at,n-12,d*.68,.6,-.33,0)
                if count>=4 and self.sub%2==1:
                    self.note('fills','mandolin',at-.21,n+2,.23,.58,-.44,1)
            elif self.name == 'reef':
                if count>=3 and kind!='crystal':
                    self.note('fills','crystal',at+.064,n,d*.83,.61,-.29,i%2)
                elif kind=='crystal':
                    self.note('fills','marimba',at,n-12,d*.66,.67,.26,0)
                if count>=5:
                    for j in (0,1,2):
                        self.note('fills','pan',at+.39+.25*j,self.notes[2+j],.4,.53,.61-.16*j,j)
            elif self.name == 'aurora':
                if count>=3:
                    other = 'hardanger' if kind in ('crystal','whistle') else 'whistle'
                    self.note('fills',other,at+.014,n-12 if other=='hardanger' else n,d*.8,.47,-.34,i%2)
                if self.sub in (2,6) and i==0:
                    self.note('fills','whistle',at-.127,n+2,.098,.51,-.31,0)
                if count>=5:
                    self.note('fills','crystal',at+.27,n+12 if n<=74 else n,d*.59,.58,.44,0)
            else:
                if step in (0,6,8,12) and count>=2:
                    echo = 'brass' if kind in ('fiddle','solo') else 'strings'
                    self.note('fills',echo,at+.028,n,d*.86,.62,-.34,0)
                if g in (2,4) and count>=3:
                    # A harmonized answer from the opposite side of the stage.
                    third = min(self.notes, key=lambda v:abs((v+12)-(n-3)))
                    self.note('fills','solo',at+.041,third,d*.78,.57,.51,1)
                if count>=5:
                    self.note('fills','crystal',at+.19,n,d*.68,.51,.28,1)

    def surf(self):
        """A reel-like call and response over a deck stomp, offbeat strings and steel pans."""
        i,g = self.sub,self.group
        quiet = g==4
        heavy = g in (1,3,5,6)
        if i==0:
            self.drum('crash',0,.69 if heavy else .53,.48)
            self.drum('floor',0,.51,-.34)
        if i==7 and g!=3:
            self.drum('rise',6-1.5/self.beat,.39,.37)
        self.drum('kick',0,.93)
        self.drum('taiko',3,.58,-.23)
        if not quiet:
            self.drum('snare',3,.64 if heavy else .52,.08)
            self.drum('kick',3,.68)
            if i%2:
                self.drum('kick',5,.55)
            if heavy:
                self.drum('open',3,.43,-.34)
        for j in range(6):
            self.drum('shaker',j,[.67,.27,.48][j%3],.41)
        for j in (1,4):
            self.drum('wood',j+.046,.41,-.48)
        if i in (3,7):
            for j in range(3):
                self.drum(['tom','floor','taiko'][j],4.5+.5*j,.36+.108*j,.47-.36*j)
        self.bass([(0,0,1.61,.98),(2,12,.58,.52),(3,7,1.34,.78),(5,12 if i%2==0 else 7,.73,.55)])
        self.pad('strings',.43 if quiet else .72,3)
        if not quiet:
            for j in (0,3):
                self.note('pad','brass',j,self.root+(12 if j==0 else 19),.82,.53 if heavy else .31,.23,0)
        for j in (1,2,4,5):
            self.strum('nylon',j+.017,.6,.43 if j in (2,5) else .72,-.48,1,j in (2,5))
        if heavy:
            for j in (0,3):
                self.strum('mandolin',j,.73,.46,.42,0)
        # A syncopated steel band moves into the foreground when the crew drops out.
        for j,k in enumerate(([1,2,4,3,2,1] if i%2 else [0,2,1,3,4,2])):
            accent = 1 if quiet else .88 if j in (0,3) else .58
            self.note('pluck','pan' if j%3!=1 else 'marimba',j,self.notes[k],.78,
                      accent,.53 if j%2 else -.27,j%2)
        if i in (3,7) or quiet:
            for j in (0,1,2):
                self.note('fills','pan',4.5+j*.5,self.notes[2+j],.61,.59,.27,j)

    def reef(self):
        i,g = self.sub,self.group
        sparse = g in (0,3)
        if i==0:
            self.drum('crash',0,.51,.56)
        if i==7:
            self.drum('rise',4-1.49/self.beat,.44,-.44)
        for t in ([0,1.5,3] if i%2==0 else [0,.75,2.5,3.5]):
            self.drum('kick',t,.81 if t==0 else .67)
        for t in (1,3):
            self.drum('wood',t,.62,-.32)
            self.drum('snare' if not sparse else 'floor',t,.47 if sparse else .41,.15)
        for j in range(8):
            self.drum('shaker',j*.5,[.41,.23,.32,.52,.31,.24,.53,.31][j],.42)
        for j in [0,3,6]:
            self.drum('tom',.5*j,.42,-.23)
        if i in (3,7):
            self.drum('wood',3.5,.38,.58)
            self.drum('wood',3.75,.28,-.38)
        self.bass([(0,0,.7,1),(.75,12,.36,.74),(1.5,7,.78,.79),(2.5,12,.39,.6),(3,0,.67,.86)])
        self.pad('choir' if g in (2,3) else 'strings',.81,4)
        self.note('pad','crystal',.34,self.notes[4],3.27,.51,.44,i%2)
        for t in ([0,1.5,3] if i%2==0 else [0,.75,2,3.5]):
            self.strum('rhodes',t,.84,.76,.36 if t<2 else -.36,1,t>2)
        line = [0,2,4,1,2,3,1,4] if i%2==0 else [1,3,2,4,0,2,4,3]
        for j,n in enumerate(line):
            self.note('pluck','marimba',.5*j,self.notes[n],.61,1 if j in (0,3,6) else .61,
                      .31 if j%2 else -.41,j%3)
        if not sparse:
            for j in (0,1,2,3):
                self.note('pluck','pan',.75+j,self.notes[1+j],.48,.43,-.54,j%2)

    def ambience(self):
        t = time(self.duration)
        x = self.bus['air']
        for c in (0,1):
            tide = np.sin(TAU*t*11/self.duration+c*.22)*.5+.5
            if self.name=='surf':
                sea = noise(t,85,576)*(.56+.21*tide)
                sea += noise(t,1370,9180)*(.34+.63*tide**2)
            elif self.name=='reef':
                sea = noise(t,108,524)*(.73+.36*tide)
                sea += noise(t,740,2190)*(.16+.13*tide)
            else:
                sea = noise(t,78,537)*(.68+.26*tide)
                sea += noise(t,610,1520)*(.3+.21*tide)
            x[:,c] = sea*gate(t,.19,.19)
        if self.name=='reef':
            for at in np.arange(.14,self.duration-1.1,1.52):
                side = rng.uniform(-.86,.86)
                for i in range(int(rng.integers(2,6))):
                    u = time(rng.uniform(.04,.137))
                    f = rng.uniform(290,710)
                    y = np.sin(phase(f*(1+.86*u/u[-1])))*np.maximum(0,np.sin(np.pi*u/u[-1]))**1.5
                    add(x,at+i*.111,y,rng.uniform(.43,1.15),side)
        elif self.name=='surf':
            for at in np.arange(.76,self.duration-2.4,18.91):
                for j in range(2):
                    u = time(.39+j*.11)
                    f = 1210 + 324*np.sin(9.14*u)-686*u
                    p = phase(f+.12*noise(u,4,29))
                    y = np.sin(p)+.31*np.sin(2.01*p+.32)
                    add(x,at+j*.61,y*np.maximum(0,np.sin(np.pi*u/u[-1]))**1.86,.44,-.63+j*.51)
        elif self.name=='aurora':
            # Wind sings against a slowly drifting fifth above the harbor.
            for at in np.arange(1.02,self.duration-4.7,9.04):
                u = time(3.79)
                f = 375 + 44*np.sin(2.44*u)+rng.uniform(-35,64)
                y = noise(u,6,17)*np.sin(phase(f))*np.sin(np.pi*u/3.79)**1.46
                add(x,at,y,.51,rng.uniform(-.71,.71))
        else:
            # Distant shifting ice underneath the choir.
            for at in np.arange(.4,self.duration-3.5,7.17):
                u = time(2.26)
                p = phase(288 + 134*np.sin(2.46*u)-42*u)
                y = noise(u,23,77)*np.sin(p)*np.sin(np.pi*u/2.26)**1.28
                add(x,at,y,1.1,rng.uniform(-.72,.72))

    def aurora(self):
        """Bowed lead, plucked unisons and open-fifth drones over a lopsided three."""
        i,g = self.sub,self.group
        strong = g in (2,4,5)
        bridge = g==3
        if i==0:
            self.drum('crash',0,.36 if bridge else .57,.44)
        if i==7 and g in (1,3,4):
            self.drum('rise',3-1.5/self.beat,.38,-.34)
        self.drum('kick',0,.91 if not bridge else .54)
        self.drum('taiko',0,.59,-.28)
        if not bridge:
            self.drum('floor',.933,.59,.28)
            self.drum('wood',2,.47,-.41)
            self.drum('shaker',.5,.47,.38)
            self.drum('shaker',1.444,.52,.41)
            self.drum('shaker',2.5,.45,.4)
        if strong:
            self.drum('snare',2,.63,.07)
            self.drum('kick',1.45,.59)
            self.drum('ride',0,.37,-.3)
            self.drum('wood',.94,.36,-.4)
        if i in (3,7):
            self.drum('tom',2.25,.41,.37)
            self.drum('floor',2.5,.53,-.31)
            self.drum('taiko',2.75,.67,.25)
        pattern = [(0,0,.82,.98),(.938,7,.71,.64),(2,12,.63,.55)]
        if i%2==1:
            pattern[-1] = (2,0,.52,.74)
            pattern.append((2.5,7,.31,.46))
        self.bass(pattern)
        self.pad('choir' if g in (1,3,5) else 'strings',.83 if strong else .62)
        # Sympathetic strings answer in octaves. A quieter open fifth stays behind.
        self.note('pad','hardanger',.063,self.root+19,2.61,.31,-.49,0)
        if not bridge:
            self.note('pad','hardanger',.12,self.root+12,2.43,.24,.58,1)
        if bridge:
            self.note('pad','crystal',.16,self.notes[4],2.66,.51,.36,1)
        self.strum('nylon',0,1.1,.81,-.38,0)
        self.strum('nylon',.944,.49,.5,.51,1,True)
        self.strum('mandolin',2.05,.63,.44 if not strong else .76,.37)
        if strong:
            self.strum('mandolin',1.43,.37,.51,-.57,1,True)
        line = [0,1,2,4,3,1] if i%2 else [0,2,1,3,2,4]
        for j,k in enumerate(line):
            at = [0,.5,.944,1.45,2,2.5][j]
            kind = 'bell' if j in (2,5) else 'mandolin'
            self.note('pluck',kind,at,self.notes[k]+(12 if kind=='bell' else 0),
                      .73,.73 if j%2 else .88,.51 if j%2 else -.54,j%3)
        if i in (1,5,7):
            for j in range(3):
                self.note('fills','bell',2.24+j*.244,self.notes[2+j]+12,.6,.34,.47-j*.14,j)

    def dragon(self):
        """Power chords, running strings, brass replies, and an organ/choir break."""
        i,g = self.sub,self.group
        bridge = g==3
        solo = g in (2,4)
        if i in (0,4):
            self.drum('crash',0,.84 if not bridge else .59,-.47 if i==0 else .41)
            self.drum('taiko',0,.93,-.26)
        if i==7 or (solo and i==3):
            self.drum('rise',4-1.54/self.beat,.54,.43)
        accents = (0,1.5,3)
        if bridge:
            kicks = [0,1.5,3.5] if i%2 else [0,2.5]
            snares = (2,)
        elif solo:
            kicks = [0,.25,.5,1,1.5,1.75,2,2.5,3,3.5,3.75] if i%2 else [0,.5,1,1.5,2,2.25,2.75,3.5]
            snares = (1,3)
        else:
            kicks = [0,.5,1.5,2,3,3.5] if i%2 else [0,.25,.75,1.5,1.75,2.25,3,3.5]
            snares = (1,3)
        for at in kicks:
            self.drum('kick',at,.97 if at in accents else .72)
        for at in snares:
            self.drum('snare',at,.94,0)
            self.drum('floor',at,.49,.23)
        for j in range(8):
            if bridge and j%2:
                continue
            kind = 'ride' if solo else 'open' if j in (0,3,6) else 'hat'
            self.drum(kind,j*.5,.61 if j%2==0 else .36,-.37)
        if i in (3,7):
            # Left-to-right tom run into the next phrase.
            for j,k in enumerate(['snare','snare','tom','tom','floor','floor','taiko']):
                self.drum(k,2.25+j*.25,.44+.053*j,-.58+.19*j)
        self.pad('choir' if g in (0,2,4,5) else 'strings',1.01)
        if bridge:
            for j,n in enumerate(self.notes[:4]):
                self.note('pad','organ',.016*j,n,3.85,.57,-.51+j*.37,j%2)
            self.bass([(0,0,1.43,.93),(1.5,7,.45,.59),(2,0,1.34,.83),(3.5,12,.41,.61)])
            guitars = [(0,1.41,0),(2,.81,0)]
        else:
            for at in accents:
                self.note('pad','brass',at,self.root+12,.49,.56,.41,0)
            if solo:
                self.bass([(j*.5,0 if j%2==0 else 7,.42,.84 if j%2==0 else .66) for j in range(8)])
                guitars = [(0,.87,0),(1,.3,0),(1.5,.27,7),(2,.81,0),(3,.39,12),(3.5,.36,7)]
            else:
                self.bass([(0,0,.42,.97),(.5,0,.31,.67),(.98,12,.38,.69),(1.5,0,.44,.94),
                           (2,7,.34,.72),(2.5,0,.32,.63),(3,0,.41,.93),(3.5,7,.36,.81)])
                guitars = [(0,.59,0),(.75,.181,0),(1,.181,0),(1.5,.61,0),
                           (2.25,.18,0),(2.5,.19,7),(3,.47,0),(3.5,.31,7 if i%2 else 12)]
        for j,(at,d,shift) in enumerate(guitars):
            kind = 'mute' if d<.4 else 'guitar'
            for k in (0,1):
                level = .42 if bridge else .88 if kind=='guitar' else .68
                self.note('comp',kind,at+.023*k,self.root+shift,d,level,-.77 if k==0 else .77,k)
        if bridge:
            for j,n in enumerate(self.notes[:3]):
                self.note('comp','organ',.016*j,n+12,3.86,.36,-.56+.45*j,j%2)
        line = [0,1,2,3,4,3,2,1] if i%2 else [0,1,2,0,3,4,2,1]
        for j,n in enumerate(line):
            if bridge:
                self.note('pluck','bell',j*.5,self.notes[n]+12,.73,.72,.54 if j%2 else -.55,j%3)
            else:
                self.note('pluck','spiccato',j*.5,self.notes[n],.42,.83,.44 if j%2 else -.57,j%2)
                if j in (0,3,6):
                    self.note('pluck','spiccato',j*.5,self.notes[n]+12,.32,.64,.52,1)
                if solo and j%2:
                    self.note('pluck','spiccato',j*.5+.25,self.notes[2],.221,.52,.07,0)
        if i in (0,4):
            self.note('fills','bell',0,self.root+36,1.69,.54,.26,1)
