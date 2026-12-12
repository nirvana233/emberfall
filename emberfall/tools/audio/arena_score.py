"""赤霞演武台 · A thirty-two beat duel, a crowd response and a D-major rock refrain."""
from __future__ import annotations

from arena_band import bronze, clapper, tanggu, terrace
from dsp import add, rng
from score import Score
from themes import HARMONY, midi, phrase


HARMONY.update({
    key:[midi(n) for n in spec.split()] for key,spec in {
        'D6':'D2 D3 A3 B3 D4 F#4',
        'Cadd9':'C2 E3 G3 C4 D4 G4',
        'Gadd9':'G2 D3 G3 A3 B3 D4',
        'A7/D':'D2 E3 G3 A3 C#4 E4',
        'Asus4':'A1 E3 A3 D4 E4 A4',
        'A7/E':'E2 E3 A3 C#4 E4 G4',
        'A7/C#':'C#2 E3 A3 C#4 E4 G4',
        'E7/G#':'G#2 E3 G#3 B3 D4 E4',
        'Em/D':'D2 E3 G3 B3 D4 G4',
    }.items()
})

# The opening call A–D–E–F# is also the court's round-win signal.
CHALLENGE = phrase("""
D     A4:2 D5:2 E5 F#5:3 - F#5 A5:2 E5:2 D5:2
Cadd9 E5:3 D5 C5:2 A4:2 G4:4 -:2 A4 B4
G     B4:2 D5:2 E5 G5:3 - G5 A5:2 B5:2 A5:2
D     F#5:6 A5:2 E5:2 D5:2 A4:4
Bm    B4:2 D5:2 E5 F#5:3 - F#5 A5:2 F#5:2 E5:2
G     D5:4 B4:2 D5 E5 G5:4 -:2 E5:2
Em    E5:2 G5:2 A5:3 G5 E5:2 D5:2 B4:2 E5:2
Asus4 D5:2 E5:2 F#5:2 E5:2 A4:4 -:2 F#4 A4
""")

# The erhu answers below the plucked register, then offers the phrase to the flute.
PARRY = phrase("""
Bm    B4:5 D5 E5:2 F#5:3 E5 D5:2 B4:2
F#m   A4:4 C#5:2 E5:2 F#5:4 -:2 E5:2
G     G5:4 E5:3 D5 B4:3 D5 A4:2 B4:2
D     A4:6 F#4:2 D5:6 -:2
Em    E5:2 B4:2 E5 G5:3 A5:4 G5:2 E5:2
Bm    F#5:4 D5:2 B4:2 F#4:3 A4 B4:2 D5:2
E7/G# E5:2 F#5:2 G#5 B5:3 B5:2 A5:2 G#5:2 E5:2
A     E5:2 A5:4 E5:2 C#5:3 B4 A4:4
""")

FLAGS = phrase("""
D6    F#5:4 A5:4 B5:3 A5 F#5:2 E5:2
A7/C# E5:5 C#5 A4:2 C#5:2 E5:2 F#5:2 E5:2
Bm    D5:2 E5:2 F#5 A5:3 B5:5 A5 F#5:2
Gadd9 G5:6 D5:2 B4:2 D5:2 E5:4
D     F#5:4 A5:2 B5:2 A5:3 F#5 E5:2 D5:2
Cadd9 E5:6 G5:2 E5:4 D5:2 C5:2
G     B4:2 D5:2 E5 G5:3 A5:3 G5 E5:2 D5:2
A     C#5:4 E5:2 A5:2 E5:4 -:2 F#4 A4
""")

# The instruments leave space for two opposing banks of drums to trade lines.
DRUMS = phrase("""
D     A4:2 D5:2 E5 F#5:3 -:8
Em/D  -:8 B4:2 E5:2 G5 A5:3
D6    A5:2 F#5:2 E5 D5:3 -:8
A7/D  -:4 A4:2 C#5:2 E5:2 G5:2 E5 G5 A5:2
Bm    B4:2 F#5 B4 D5:2 E5:2 F#5:2 D5:2 B4:2 A4:2
G     G4:2 D5 G4 B4:2 D5:2 G5:2 E5:2 D5:2 B4:2
Asus4 A4:2 D5:2 E5 A5:3 D5:2 E5:2 A5:4
A     C#5:2 E5:2 A5:2 E5:2 -:2 E5:2 C#5:2 A4:2
""")

SUNSET = phrase("""
D     A4:2 D5:2 E5 F#5:3 - F#5 A5:2 E5:2 D5:2
Cadd9 E5:3 D5 C5:2 A4:2 G4:4 -:2 A4 B4
G     B4:2 D5:2 E5 G5:3 - G5 A5:2 B5:2 A5:2
D     F#5:6 A5:2 E5:2 D5:2 A4:4
Bm    B4:2 D5:2 E5 F#5:3 A5:2 B5:2 A5:2 F#5:2
Gadd9 G5:4 B5:2 A5:2 G5:2 E5:2 D5:2 B4:2
Em    E5:3 B4 E5:2 G5:2 A5:3 G5 E5:2 D5:2
A7/E  C#5:2 E5:2 F#5:2 E5:2 A4:3 B4 C#5:4
""")

SONGS = {'arena': CHALLENGE + PARRY + FLAGS + DRUMS + SUNSET}


class ArenaScore(Score):
    #             kit  cymbals bass  strings guitar plucks lead  fills  crowd
    levels = {'arena':[-21.5,-31.7,-24.9,-27.8,-26.2,-27.7,-21.9,-30.3,-41.4]}
    swells = {'arena':[(0,0),(3,.47),(7,.35),(8,-.73),(11,-.39),(15,.27),(16,1.1),
                       (22,.99),(23.78,.06),(24,-.14),(27.83,.28),(28,-.68),
                       (31.91,.4),(32,1.17),(36,1.04),(39,.76),(40,0)]}
    room_tail = {'arena':1.31}

    def arrange(self):
        self.percussion = {
            'low': [tanggu(81,i) for i in range(4)],
            'high': [tanggu(141,i) for i in range(4)],
            'wood': [clapper(i) for i in range(4)],
        }
        self.large = bronze(1.638,148)
        self.small = bronze(.623,597,True)
        for self.bar,(chord,events) in enumerate(SONGS[self.name]):
            self.root,*self.notes = chord
            self.group,self.i = divmod(self.bar,8)
            self.duel = self.group==3 and self.i<4
            self.build = self.group==3 and self.i>=4
            self.full = self.group in (2,4)
            self.beat_section()
            self.rock_section()
            self.silk_section()
            self.call(events)
        assert self.bar+1==self.bars

    def place(self,stem,at,x,gain,pan):
        t = (self.bar*self.pulses+at)*self.beat
        add(self.bus[stem],t,x,gain,pan,True)

    def strike(self,kind,at,gain,pan):
        stem = 'metal' if kind=='wood' else 'kit'
        v = self.percussion[kind][int(rng.integers(0,4))]
        self.place(stem,at+rng.uniform(-.005,.007),v,gain,pan)

    def beat_section(self):
        i = self.i
        if i==0 or (i==4 and not self.duel):
            # The terrace swells through the downbeat, then falls back before the fills.
            for j in range(2):
                self.place('air',-1.41,terrace(2.86),1 if self.full or i==0 else .7,.92-1.84*j)
            self.drum('crash',0,.91 if not self.duel else .53,-.47 if i==0 else .42)
        if i==0:
            self.place('fills',0,self.large,.89,-.28)
        if i==7:
            self.drum('rise',.098,.43,-.37)
        if self.duel:
            # The left bank answers a short phrase from the right bank.
            base = 2 if i%2==0 else 0
            side = -.47 if i%2==0 else .47
            for j,(offset,hand) in enumerate([(0,'low'),(.5,'high'),(.75,'high'),(1.25,'low'),(1.5,'high'),(1.75,'low')]):
                self.strike(hand,base+offset,1.09 if j in (0,3,5) else .77,side)
            self.strike('wood',1 if i%2==0 else 3,.97,-side)
            self.strike('wood',1.5 if i%2==0 else 3.5,.78,-side)
            self.drum('kick',0,.85)
            self.strike('low',0,.75,-side)
            if i==3:
                self.place('fills',3,self.small,.59,.36)
            return

        if self.group==1 and i<4:
            kicks = (0,.75,1.5,3)
            snares = (2,)
        elif self.full:
            kicks = (0,.5,1.75,2.5,3.5) if i%2 else (0,.75,1.5,2,2.75,3.5)
            snares = (1,3)
        else:
            kicks = (0,1.5,2.5,3.5) if i%2 else (0,.75,1.75,2,3.5)
            snares = (1,3)
        for t in kicks:
            self.drum('kick',t,1.02 if t%1==0 else .83)
        for t in snares:
            self.drum('snare',t,.97)
            self.strike('wood',t+.017,.61,.39)
        if i%2 and i%4!=3:
            self.drum('snare',1.75,.23,.11)
        for j in range(8):
            kind = 'ride' if self.full and j%2==0 else 'open' if j in (3,7) else 'hat'
            self.drum(kind,.5*j,.59 if j%2==0 else .36,-.32)
            if (self.full or self.build) and j%2:
                self.drum('shaker',j*.5+.25,.29,.49)
        self.strike('low',0,.74,-.33)
        self.strike('high',1.5,.57,.38)
        self.strike('low',2.75 if i%2 else 2.5,.57,-.29)
        if i in (3,7):
            for j,part in enumerate(('high','high','low','high','low','low')):
                self.strike(part,2.5+j*.25,.47+.086*j,.58-j*.216)
            self.place('fills',3.51,self.small,.55,.34)
        if self.build:
            for j in range(4 if i<7 else 8):
                self.drum('snare',2+j*(.5 if i<7 else .25),.31+.064*j,-.15)

    def rock_section(self):
        i = self.i
        if self.duel:
            self.note('bass','bass',0,self.root,1.86,.79,0,1)
            self.note('bass','bass',2,self.root+12,.49,.58,0,0)
            return
        # Chord roots differ from the pedals and inversions in the bass line.
        if self.root in (midi('C#2'),midi('G#2')) or self.bar==self.bars-1:
            guitar = midi('E2') if self.root==midi('G#2') else midi('A2')
        else:
            guitar = self.root+12 if self.root<midi('D2') else self.root
        if self.full:
            events = [(0,0),(.5,12),(.75,0),(1.5,0),(2,12),(2.5,0),(3,0),(3.5,12)]
            riffs = [(0,.72),(.75,.24),(1,.23),(1.5,.82),(2.5,.37),(3,.31),(3.5,.34)]
        elif self.group==1:
            events = [(0,0),(.75,0),(1.5,12),(2,0),(3,0),(3.5,12)]
            riffs = [(0,1.13),(1.5,.36),(2,.43),(3,.74)]
        else:
            events = [(0,0),(.75,0),(1.5,12),(1.75,0),(2.5,0),(3,12),(3.5,0)]
            riffs = [(0,.59),(.75,.25),(1,.21),(1.75,.81),(2.75,.23),(3.5,.39)]
        for j,(t,n) in enumerate(events):
            span = (events[j+1][0] if j+1<len(events) else 4)-t
            self.note('bass','bass',t,self.root+n,.88*span,.87 if t%1 else 1.,0,j%2)
        for j,(at,d) in enumerate(riffs):
            kind = 'mute' if d<.49 else 'guitar'
            level = .87 if self.full else .63 if self.group==1 else .72
            if self.build:
                level *= .65+.12*(i-4)
            for side in (0,1):
                self.note('comp',kind,at+.017*side,guitar,d,level,-.77+1.54*side,side)

    def silk_section(self):
        i,g = self.i,self.group
        for j,n in enumerate(self.notes[:4]):
            self.note('pad','strings',-.051+.021*j,n,3.87,
                      [.78,.63,.47,.42][j]*(.63 if self.duel else 1),-.66+.43*j,j%2)
        if self.duel:
            # Low punctuating strings only. Save the top register for the solo pipa.
            for at in (0,2):
                self.note('pluck','pipa',at,self.notes[0],.68,.68,.39,0)
                self.note('pluck','pipa',at+.044,self.notes[2],.67,.53,.39,1)
            return
        if self.full or (g==0 and i%2==0):
            for at in (0,1.75,3.5):
                self.note('pad','brass',at,self.notes[0],.41,.48,-.32,1)
                self.note('pad','spiccato',at+.024,self.notes[2],.37,.44,.33,0)
        pattern = [0,2,3,1,0,2,1,3] if i%2 else [0,1,3,2,1,4,3,2]
        for j,index in enumerate(pattern):
            level = [.92,.58,.75,.62][j%4]
            pan = -.51 if j%2 else .49
            self.note('pluck','pipa',.5*j,self.notes[index],.51,level,pan,j%3)
            if (self.full or self.build) and j in (0,3,6):
                self.note('pluck','pipa',.5*j+.25,self.notes[1]+12,.21,.51,-pan,j%2)
        if (self.full or g==1) and i in (0,2,4,6):
            self.note('pluck','wheel',2.06,self.notes[3]+12,1.42,.47,.34,1)

    def call(self,events):
        i,g = self.i,self.group
        kind = ['pipa','erhu','dizi','pipa','dizi'][g]
        if (g==1 and i>=4) or (self.duel and i%2):
            kind = 'dizi'
        if self.full and i in (5,6):
            kind = 'erhu'
        for j,(step,n,count) in enumerate(events):
            at,d = step*.25,count*.25
            note = n if kind=='dizi' else n-12
            voice = 'wheel' if kind=='pipa' and count>=3 else kind
            gain = (.85 if count==1 else .96 if step%4 else 1.03)
            if voice in ('pipa','wheel'):
                gain *= 1.22
            # In the percussion break each soloist plays across from the drums.
            pan = (.34 if i%2==0 else -.34) if self.duel else .05
            self.note('lead',voice,at,note,d*.89,gain*(1.12 if self.duel else 1),pan,(i+j)%3)
            if kind=='pipa' and not self.duel and (step in (0,4) or count>=3):
                self.note('fills','dizi',at+.021,n,d*.82,.61,-.29,j%2)
            elif self.full and count>=3:
                if kind=='dizi':
                    self.note('fills','erhu',at+.027,n-12,d*.89,.72,-.28,1)
                else:
                    self.note('fills','dizi',at+.021,n,d*.79,.61,-.23,0)
            if count>=4 and not self.duel:
                # Dizi and pipa exchange a turn at the end of held notes.
                for k,index in enumerate((1,2,3)):
                    self.note('fills','pipa',at+.23+.25*k,self.notes[index]+12,.32,.51,.47-.19*k,k)
            if kind=='dizi' and count>=4 and (i+j)%3==0 and n<=81:
                self.note('fills','dizi',at-.132,n+2,.104,.42,-.16,1)
