"""Clockwork chamber orchestra and its broken, electronic reflection."""
from __future__ import annotations

import numpy as np

from dsp import add, gate, peaking, samples, time
from observatory import clap, escapement, swell
from score import Score
from tower_themes import SONGS


class TowerScore(Score):
    levels = {
        #           kit  cymbals bass  strings comp plucks  lead  fills  air
        'tower':   [-22.2,-32.8,-25.4,-26.6,-27.9,-27.6,-22.2,-30.8,-38.9],
        'eclipse': [-21.2,-31.9,-24.8,-26.7,-26.6,-28.6,-22.1,-30.4,-37.4],
    }
    swells = {
        'tower': [(0,0),(4,.24),(7,-.18),(8,-.56),(12,-.61),(15,.38),(16,.97),
                  (21,1.01),(23.88,.18),(24,-2.64),(27.83,-2.34),(28,-1.04),
                  (31.79,.39),(32,1.04),(36,1.22),(39,.55),(40,0)],
        'eclipse': [(0,0),(4,.48),(8,-.47),(12,-.31),(15.81,.39),(16,.96),(20,.95),
                    (23.92,-.43),(24,-2.83),(27.72,-2.28),(28,-1.04),(31.88,.58),
                    (32,1.23),(38,1.17),(39.66,.36),(40,0)],
    }
    room_tail = {'tower':1.84,'eclipse':1.62}

    def arrange(self):
        self.boss = self.name == 'eclipse'
        self.clacks = [escapement(i) for i in range(4)]
        self.claps = [clap(i) for i in range(4)]
        cursor = 0
        for index,(length,harmony,events) in enumerate(SONGS[self.name]):
            self.group,self.i = divmod(index,8)
            # The clock stays on a quarter-note grid across the irregular bars.
            # The inherited note scheduler accepts fractional bar positions.
            self.bar = cursor / self.pulses
            self.end = length
            self.root,*self.notes = harmony
            self.breakdown = self.group==3 and self.i<4
            self.climb = self.group==3 and self.i>=4
            self.full = self.group in (2,4)
            self.machine()
            self.strings()
            if self.boss:
                self.eclipse()
            else:
                self.tower()
            self.melody(events)
            cursor += length
        assert cursor == self.bars*self.pulses
        if self.boss:
            # Emphasize the kick below the bass line. Leave space for the
            # solo synth where its lower register crosses the chord stabs.
            for stem,freq,gain in [('kit',68,1.68), ('comp',384,-1.42)]:
                x = self.bus[stem]
                h = samples(.23)
                self.bus[stem] = peaking(np.concatenate((x[-h:],x)),freq,1.21,gain)[h:].astype(np.float32)
            # Slow ducking for the synth beds, in addition to the fast,
            # shallow transient duck shared by the other game arrangements.
            t = time(.314)
            envelope = np.exp(-t*12.6)*gate(t,.002,.026)
            pump = np.zeros(samples(self.duration),np.float32)
            for at in self.kicks:
                add(pump,at-.002,envelope,wrap=True)
            for stem, depth in [('pad',.26),('comp',.34),('bass',.19),('pluck',.14)]:
                self.bus[stem] *= 1 - depth*np.minimum(1,pump[:,None])

    def place(self, stem, at, wave, gain, pan):
        seconds = (self.bar*self.pulses+at)*self.beat
        add(self.bus[stem],seconds,wave,gain,pan,True)

    def machine(self):
        i = self.i
        p = self.end
        for j in range(round(p*2)):
            tooth = (round(self.bar*self.pulses*2)+j)%4
            side = -.63 if tooth%2 else .61
            hit = (1 if tooth%2==0 else .56) * (1.49 if self.breakdown else .84)
            self.place('air',j*.5,self.clacks[tooth],hit,side)
            if (i%4==3 or self.climb) and j>=2*p-2:
                self.place('air',j*.5+.25,self.clacks[(tooth+1)%4],hit*.54,-side)
        if i==7 or (self.full and i==3):
            d = 3.72 if self.boss else 2.37
            for k in (0,1):
                self.place('air',p-d,swell(d*self.beat, True, k),.57 if self.boss else .39,.79-1.58*k)
            self.drum('rise',p-1.54/self.beat,.49,-.27)
        if i==0:
            self.place('air',0,swell(1.28,False,1),.51,.26)
            # The deep bells of the clock sound on the eight-bar arch.
            for j,n in enumerate((self.root+24,self.root+36)):
                self.note('fills','celesta',j*.087,n,2.91,.84-.36*j,-.44+j*.72,1)
            if self.full or self.group==0:
                self.note('pad','horn',0,self.root+12,1.77,.62,.17,0)
        if self.climb and self.i in (6,7):
            for j in range(4 if i==6 else 8):
                self.drum('snare',p-2+j*(.5 if i==6 else .25),
                          (.21 if i==6 else .39)+j*.051,.24-j*.054)

    def strings(self):
        airy = self.breakdown or (self.boss and self.group==2)
        for k,n in enumerate(self.notes[:4]):
            stem = 'choir' if airy and k in (1,2,3) else 'strings'
            self.note('pad',stem,-.054+k*.019,n,self.end-.12,
                      [.77,.66,.51,.45][k],[-.71,.37,-.28,.69][k],k%2)
        if self.full:
            self.note('pad','strings',.037,self.notes[2]+12,self.end-.12,.32,.46,1)
        if self.climb:
            for k,n in enumerate(self.notes[:2]):
                self.note('pad','brass',self.end*.5+.034*k,n,self.end*.5-.12,.37,-.36+.72*k,1)

    def bass(self, times, offsets, kind, density=.82):
        for j,(t,n) in enumerate(zip(times,offsets)):
            next_at = times[j+1] if j+1<len(times) else self.end
            assert t<next_at<=self.end
            level = .96 if t==0 else .86 if (t%1)==0 else .72
            self.note('bass',kind,t,self.root+n,(next_at-t)*density,level,0,j%2)

    def tower(self):
        i,g = self.i,self.group
        first = i%2==0
        if i in (0,4):
            self.drum('crash',0,.53 if self.breakdown else .82,-.34 if i==0 else .36)
            self.drum('taiko',0,.62,-.18)
        if self.breakdown:
            kicks = [0,2.5] if first else [0,3.5]
            self.drum('wood',1,.46,-.41)
            self.drum('tom',2,.53,.26)
            self.drum('wood',3,.38,.31)
        elif self.full:
            kicks = [0,.75,1.5,2,3.5] if first else [0,1,1.75,2.5,3]
        else:
            kicks = [0,1.5,2.5,3.5] if first else [0,.75,2,3.5]
        for at in kicks:
            self.drum('kick',at,.95 if at%1==0 else .74)
        if not self.breakdown:
            for at in (1,3):
                self.drum('snare',at,.87 if at==1 else .93)
                self.drum('wood',at+.018,.29,.22)
            if self.full:
                self.drum('snare',1.75,.24,-.08)
                self.drum('taiko',2,.44,.26)
        for j in range(8):
            cymbal = 'shaker' if self.breakdown else 'hat' if j%2 else 'ride' if self.full else 'open'
            self.drum(cymbal,j*.5,.54 if j%2==0 else .36,-.33)
            if j%2==1 and not self.breakdown:
                self.drum('shaker',j*.5+.25,.25,.48)
        if i in (3,7) and not self.climb:
            for j,kind in enumerate(('tom','tom','floor','taiko')):
                self.drum(kind,3+.25*j,.49+.075*j,-.39+.25*j)
        if self.breakdown:
            self.bass([0,1.5,3,3.5],[0,12,0,12],'bass',.88)
        elif self.full:
            self.bass([0,.5,1,1.5,2,2.75,3,3.5],[0,0,12,0,0,12,0,12],'bass')
        else:
            self.bass([0,.75,1.5,2,2.5,3,3.5],[0,12,0,0,12,0,12],'bass',.89)

        # Spiccato lower strings mirror the three-three-two pendulum. A second
        # desk takes the offbeats when the full orchestra enters.
        for j, at in enumerate([0,.75,1.5,2,2.75,3.5]):
            if self.breakdown and j%3:
                continue
            note = self.notes[[0,1,2,0,2,1][j]]
            self.note('comp','spiccato',at,note,.54 if j%3==0 else .38,
                      .94 if j in (0,3) else .63,-.53 if j%2 else -.19,j%2)
            if j in (0,2,3,5):
                self.note('comp','spiccato',at+.013,self.notes[2+j%2],.424,
                          .54 if not self.breakdown else .25,.46,1)
        if self.full:
            for j in (1,3,5,7):
                self.note('comp','spiccato',.5*j,self.notes[1+j%3]+12,.31,.46,.26,0)
        if self.climb or (self.full and i in (0,4)):
            for at in (0,1.5,3):
                self.note('comp','horn',at,self.notes[0],.55,.57,-.33,1)

        path = ([0,2,3,1,4,3,2,1] if first else [0,1,2,4,3,1,2,3])
        for j,index in enumerate(path):
            pan = .52 if j%2 else -.39
            n = self.notes[index]
            strength = [.84,.56,.77,.51][j%4]
            self.note('pluck','dulcimer',j*.5,n+12,.71,strength,pan,j%2)
            if j in (0,3,6) or self.breakdown:
                self.note('pluck','celesta',j*.5+.022,n+24 if n<59 else n+12,.85,
                          .53 if not self.breakdown else .42,-pan,1)
            if (self.full or i==7) and j in (2,5,7):
                self.note('pluck','dulcimer',j*.5+.25,self.notes[2]+12,.36,.43,-pan,2)

    def eclipse(self):
        i,g,p = self.i,self.group,self.end
        # Shift the snare and the synth accents with the extra or missing eighth.
        if p==3.5:
            kicks, snares, accents = (0,.75,1.5,2.5,3), (1,2.5), (0,1.5,2.5)
        elif p==4.5:
            kicks, snares, accents = (0,.5,1.5,2.25,3,4), (1,3.5), (0,1.5,3)
        elif self.breakdown:
            kicks, snares, accents = (0,2.5), (2,), (0,2)
        elif g==2:
            kicks, snares, accents = (0,1,2,3,3.5), (1,3), (0,1.5,3)
        else:
            kicks = (0,.5,1.25,2,2.75,3.5) if i%2 else (0,.75,1.5,2,2.5,3.25,3.75)
            snares, accents = (1,3), (0,1.25,2.5,3.5)
        if i%4==0:
            self.drum('crash',0,.56 if self.breakdown else .86,-.32 if i==0 else .37)
            self.drum('taiko',0,.87,-.27)
        for at in kicks:
            self.drum('kick',at,1.04 if at%1==0 else .82)
        for at in snares:
            self.drum('snare',at,.94)
            self.place('kit',at+.011,self.claps[i%4],.56,.08)
            self.drum('floor',at,.42,.32)
        if self.breakdown:
            self.drum('wood',1,.43,-.29)
            self.drum('tom',3.5,.41,.21)
        else:
            if i%2 and not self.climb:
                self.drum('snare',p-.25,.24,-.11)
            if i in (3,7) and not self.climb:
                for j,kind in enumerate(('snare','tom','tom','floor','taiko')):
                    self.drum(kind,p-1.25+j*.25,.53+j*.057,-.52+j*.24)
        for j in range(round(p*2)):
            if self.breakdown and j%2:
                continue
            metal = 'ride' if self.full and j%2==0 else 'open' if j%4==1 else 'hat'
            self.drum(metal,j*.5,.64 if j%2==0 else .4,-.36)
            if (self.full or self.climb) and j%2:
                self.drum('hat',j*.5+.25,.33,.37)

        if self.breakdown:
            self.bass([0,1.5,2.5,3.5],[0,12,0,12],'pulse',.97)
        elif g==2:
            self.bass([j*.5 for j in range(8)],[0,0,12,0,0,0,12,0],'pulse',.86)
        else:
            positions = sorted(set(kicks) | {1,2,p-.5})
            offsets = [0 if t in kicks else 12 for t in positions]
            self.bass(positions,offsets,'pulse',.86)
        if self.full or self.breakdown:
            for j,n in enumerate(self.notes[1:4]):
                self.note('comp','wash',j*.018,n,p-.12,.4 if self.breakdown else .51,-.72+j*.72,j)
        for k,at in enumerate(accents):
            if self.breakdown and k:
                continue
            for j,n in enumerate(self.notes[:2]):
                kind = 'brass' if j==0 else 'spiccato'
                self.note('comp',kind,at+.024*j,n,.419,.74 if j==0 else .68,
                          -.46 if j==0 else .52, k%2)
            if g in (0,1,4):
                self.note('comp','wash',at+.013,self.notes[2],.38,.54,.34,1)
        path = [0,1,2,0,3,1,4,2,3] if i%2==0 else [1,0,2,3,4,1,3,2,1]
        for j in range(round(p*2)):
            n = self.notes[path[j]]
            side = .61 if j%2 else -.64
            if self.breakdown:
                self.note('pluck','celesta',.5*j,n+12,.86,.62,side,j%2)
                continue
            self.note('pluck','spiccato',.5*j,n,.39,.84 if j%2==0 else .62,side,j%2)
            self.note('pluck','dulcimer',.5*j+.018,n+12,.32,.57,-side,1)
            if j%3==0:
                self.note('pluck','celesta',.5*j,n+24 if n<59 else n+12,.53,.51,-side,0)
            if (self.full or g==1 or self.climb) and j%2:
                self.note('pluck','dulcimer',.5*j+.25,self.notes[2]+12,.24,.46,side,2)

    def melody(self, events):
        i,g = self.i,self.group
        if self.boss:
            kind, shift = [('nova',-12),('violin',0),('nova',-12),
                           ('celesta',0),('nova',-12)][g]
            if (g==1 and i>=4) or (g==4 and i in (2,3)):
                kind, shift = 'brass', -12
        else:
            kind, shift = [('violin',0),('cor',-12),('violin',0),
                           ('celesta',0),('violin',0)][g]
            if g==1 and i>=4:
                kind, shift = 'flute',0
        if self.climb:
            kind,shift = ('nova',-12) if self.boss else ('violin',0)
        for j,(step,n,count) in enumerate(events):
            at,d = step*.25,count*.25
            level = 1 if step%4==0 else .91
            if count==1:
                level *= .78
            if kind=='celesta':
                level *= 1.17
            length = d*(.86 if count<=2 else .936)
            self.note('lead',kind,at,n+shift,length,level,.053,(i+j)%3)
            if not self.boss and g in (0,4) and i in (0,2,4) and j<3:
                # The three notes engraved on the clock reappear when the
                # player picks a star. Mirror their movement across the room.
                self.note('fills','celesta',at+.023,n,.57,.52,-.57+j*.57,j)
            if shift<0 and (count>=3 or step==0):
                # A violin tracing the electronic octave gives the machine a bow.
                self.note('fills','violin' if self.boss else 'flute',at+.027,
                          n,d*.865,.67,-.19,j%2)
            elif self.full and count>=3:
                self.note('fills','cor',at+.035,n-12,d*.81,.63,-.19,i%2)
            if count>=5 and not self.breakdown:
                for k,idx in enumerate((1,2,3)):
                    self.note('fills','celesta',at+.36+k*.25,self.notes[idx]+12,.49,
                              .46-k*.056,.31+.18*k,k)
            if self.breakdown:
                self.note('fills','cor',at+.013,n-12,d*.75,.45,-.32,j%2)
            if not self.boss and count>=4 and (i+j)%4==2 and n<=81:
                self.note('fills','violin',at-.154,n+2,.111,.37,-.21,2)
        # A rising answer in the spaces left by the music box.
        if self.breakdown and i in (0,1):
            for j,n in enumerate(self.notes[1:5]):
                self.note('fills','dulcimer',3+.25*j,n+12,.4,.55+.07*j,-.7+j*.41,j%2)
