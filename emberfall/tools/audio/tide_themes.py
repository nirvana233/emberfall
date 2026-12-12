"""Lead sheets for the four Ice Tide pieces. Durations are in sixteenth notes."""
from themes import HARMONY, midi, phrase

HARMONY.update({
    k:list(map(midi,v.split())) for k,v in {
        'D7':'D2 D3 A3 C4 F#4 A4', 'A7':'A1 E3 A3 C#4 E4 G4',
        'E7':'E2 E3 G#3 B3 D4 G#4', 'B7':'B1 F#3 A3 B3 D#4 F#4',
        'F#7':'F#2 F#3 A#3 C#4 E4 F#4', 'D9':'D2 D3 A3 C4 E4 F#4',
        'Am9':'A1 E3 A3 C4 G4 B4', 'Em9':'E2 E3 G3 B3 D4 F#4',
        'Gmaj7':'G2 D3 G3 B3 D4 F#4', 'Cmaj7':'C2 E3 G3 B3 C4 E4',
        'Fmaj7':'F2 F3 A3 C4 E4 A4', 'Asus':'A1 E3 A3 D4 E4 A4',
        'Bsus':'B1 F#3 B3 E4 F#4 B4', 'F#sus':'F#2 F#3 B3 C#4 F#4 B4',
    }.items()
})

# D Mixolydian deck jig, two strong pulses to the bar.
SURF_A = phrase("""
D  D5:3 E5 F#5:2 A5:2 F#5:2 D5:2
C  E5:3 G5 E5:2 C5:4 G4:2
G  B4:2 D5:2 G5:2 F#5:2 E5:2 D5:2
D  F#5:4 D5:2 A4:4 A4 B4
D  D5:3 E5 F#5:2 A5:3 G5 F#5:2
Em E5:2 B4:2 G4:2 B4:2 D5:2 E5:2
G  G5:4 F#5:2 E5:2 D5:2 B4:2
A7 A4:5 B4 C#5:2 E5:2 A4:2
""",12)
SURF_B = phrase("""
D  D5:2 F#5:2 A5:2 D5:2 F#5:2 A5:2
G  B5:3 A5 G5:2 D5:4 B4:2
D  A4:2 D5:2 E5:2 F#5:3 E5 D5:2
A  C#5:4 E5:2 A5:4 G5:2
Bm F#5:3 E5 D5:2 B4:2 D5:2 F#5:2
G  G5:3 F#5 E5:2 D5:4 B4:2
A7 A4:2 C#5:2 E5:2 G5:2 F#5:2 E5:2
D  D5:6 -:2 A4:2 B4:2
""",12)
SURF_C = phrase("""
G  G4:3 A4 B4:2 D5:2 G5:2 B5:2
D  A5:4 F#5:2 D5:4 F#5:2
Em G5:2 E5:2 B4:2 G4:2 A4:2 B4:2
A  C#5:4 E5:2 A4:4 C#5:2
Bm D5:3 B4 F#4:2 B4:2 D5:2 F#5:2
G  G5:4 D5:2 B4:2 G4:2 B4:2
C  E5:3 D5 C5:2 G4:2 C5:2 E5:2
A7 E5:4 C#5:2 A4:4 A4 B4
""",12)
SURF_BREAK = phrase("""
Bm B4:2 B4:2 D5:2 F#5:3 D5 B4:2
F#m A4:4 C#5:2 F#5:4 E5:2
G  D5:3 B4 G4:2 B4:2 D5:2 G5:2
D  A5:4 F#5:2 D5:4 -:2
Em E5:3 D5 B4:2 G4:3 A4 B4:2
G  D5:2 G5:2 F#5:2 E5:2 D5:2 B4:2
Asus A4:2 D5:2 E5:2 A5:4 G5:2
A7 E5:2 C#5:2 A4:2 -:2 A4 B4 C#5:2
""",12)
SURF_END = phrase("""
D  D5:3 E5 F#5:2 A5:2 F#5:2 D5:2
C  E5:3 G5 E5:2 C5:4 G4:2
G  B4:2 D5:2 G5:2 F#5:2 E5:2 D5:2
D  F#5:4 D5:2 A4:4 D5:2
G  G5:2 F#5:2 E5:2 D5:3 C5 B4:2
D  A4:3 B4 D5:2 F#5:2 E5:2 D5:2
A7 C#5:2 E5:2 G5:2 A5:4 C#5:2
D  D5:7 -:3 A4 B4
""",12)

# A Dorian, playing off the 3+3+2 figure from the steel drums.
REEF_A = phrase("""
Am9 A4:3 E5:3 G5:2 E5:4 C5:2 B4:2
D9  A4:4 C5:2 E5:2 F#5:6 -:2
Gmaj7 G5:3 D5:3 B4:2 A4:2 B4:2 D5:4
Em9 E5:6 B4:2 G4:3 A4 B4:4
Am9 C5:3 E5:3 A5:2 G5:4 E5:4
D9  F#5:4 E5:2 C5:2 A4:4 D5:2 E5:2
Cmaj7 G5:3 E5:3 D5:2 C5:4 B4:4
E7  G#4:6 B4:2 E5:4 -:4
""")
REEF_B = phrase("""
Am9 E5:4 C5:2 A4:2 G4:3 A4 B4:2 C5:2
G   B4:3 D5:3 G5:2 A5:4 G5:4
D9  F#5:4 D5:2 A4:2 C5:3 D5 E5:4
Em9 B4:8 -:4 B4:2 D5:2
Fmaj7 E5:4 A5:2 G5:2 E5:3 C5 A4:4
Cmaj7 G4:3 B4:3 C5:2 E5:6 D5:2
Dm  F5:4 E5:2 D5:2 A4:4 F4:4
E7  G#4:4 B4:4 E5:4 -:2 B4:2
""")
REEF_C = phrase("""
Cmaj7 C5:3 G5:3 B5:2 G5:6 E5:2
G   D5:4 B4:2 G4:2 B4:3 D5 G5:4
Am9 A5:4 E5:2 C5:2 B4:4 C5:2 E5:2
Em9 G5:8 -:2 B4:2 E5:4
Fmaj7 A5:3 G5:3 E5:2 C5:3 E5 F5:2 A5:2
G   G5:6 D5:2 B4:4 D5:4
Am9 C5:3 E5:3 G5:2 A5:4 E5:2 C5:2
E7  B4:6 G#4:2 E4:4 -:4
""")
REEF_END = phrase("""
Am9 E5:4 A5:4 E5:4 C5:4
D9  D5:3 A4:3 F#4:2 A4:4 C5:2 E5:2
E7  G#5:4 E5:2 B4:2 G#4:6 B4:2
Am9 A4:10 -:6
""")

# B minor northern folk dance, a slightly early second beat and sustained open fifths.
AURORA_A = phrase("""
Bm B4:4 F#4:2 A4:2 B4:3 C#5
G  D5:4 B4:2 G4:2 B4:4
D  A4:3 D5 F#5:2 E5:2 D5:2 A4:2
A  C#5:6 E5:4 -:2
Em G5:4 F#5:2 E5:2 B4:4
Bm D5:4 B4:2 F#4:2 A4:2 B4:2
G  G4:3 A4 B4:2 D5:2 G5:2 F#5:2
F#7 E5:4 C#5:2 A#4:2 F#4:4
""",12)
AURORA_B = phrase("""
Bm B4:4 F#4:2 A4:2 B4:2 D5:2
A  E5:4 C#5:2 B4:2 A4:4
G  B4:2 D5:2 G5:3 F#5 E5:2 D5:2
D  A4:6 F#4:2 D4:4
Em G4:4 B4:2 E5:2 G5:4
G  D5:3 B4 G4:2 D4:2 G4:2 B4:2
F#7 A#4:4 C#5:4 F#5:4
Bm B4:8 -:4
""",12)
AURORA_C = phrase("""
D  F#5:5 E5 D5:2 A4:4
A  E5:4 C#5:2 A4:2 E4:4
Bm F#4:3 B4 D5:2 F#5:2 B5:4
G  G5:6 D5:2 B4:4
D  A4:4 D5:2 F#5:2 A5:2 G5:2
Em E5:3 B4 G4:2 B4:2 D5:2 E5:2
F#sus F#5:6 E5:2 B4:4
F#7 A#4:4 C#5:2 A#4:2 F#4:4
""",12)
AURORA_D = phrase("""
G  G4:4 B4:4 D5:4
Em E5:6 B4:2 G4:4
Bm F#4:4 B4:2 A4:2 F#4:4
D  D4:8 -:2 F#4:2
G  G4:3 A4 B4:2 D5:2 G5:4
A  A5:4 E5:4 C#5:2 A4:2
F#7 A#4:3 C#5 E5:2 C#5:2 A#4:4
Bm B4:8 -:4
""",12)

# E harmonic minor. A doubled, descending triplet-shaped cry answers the hero's theme.
DRAGON_A = phrase("""
Em E5:3 B4:3 D5:2 E5:3 F#5 G5:2 E5:2
C  C5:4 G4:2 B4:2 C5:3 D5 E5:2 G5:2
D  F#5:3 E5:3 D5:2 A4:4 F#4:2 A4:2
B7 B4:4 D#5:4 F#5:6 -:2
Em G5:3 F#5:3 E5:2 B4:2 D5:2 E5:2 G5:2
C  G5:4 E5:3 C5 G4:4 A4:2 B4:2
Am C5:3 E5:3 A5:2 G5:2 E5:2 C5:4
B7 D#5:4 B4:4 F#4:4 -:2 B4:2
""")
DRAGON_B = phrase("""
Em B4:2 E5:2 B4:2 G4:2 B4:3 D5 E5:4
D  A4:2 D5:2 A4:2 F#4:2 A4:3 D5 F#5:4
C  G5:3 E5:3 C5:2 G4:2 C5:2 E5:2 G5:2
B7 F#5:6 D#5:2 B4:6 -:2
Am A4:4 C5:2 E5:2 A5:3 G5 E5:2 C5:2
G  D5:3 G5:3 B5:2 G5:4 D5:4
F  C5:4 F5:2 E5:2 C5:2 A4:2 F4:4
B7 F#4:2 A4:2 B4:2 D#5:2 F#5:6 -:2
""")
DRAGON_C = phrase("""
G  G5:4 F#5:2 D5:2 B4:3 D5 G5:2 A5:2
D  A5:5 G5 F#5:2 D5:2 A4:2 D5:2 F#5:2
Em E5:2 G5:2 B5:3 A5 G5 F#5 E5 D5 B4:4
C  C5:4 E5:2 G5:2 C6:6 B5:2
Am A5:3 G5 E5:2 C5:2 A4:2 C5:2 E5:2 A5:2
Em G5:4 E5:2 B4:2 G4:2 B4:2 E5:4
C  C5:2 E5:2 G5:2 E5:2 C5 B4 C5 D5 E5:2 G5:2
B7 F#5:6 D#5:2 B4:4 -:4
""")
DRAGON_BRIDGE = phrase("""
Em E4:8 G4:4 B4:4
C  C5:6 B4:2 G4:4 E4:4
Am A4:4 E4:4 C5:4 B4:4
B7 A4:4 F#4:4 D#4:8
Em E4:4 B4:4 E5:4 G5:4
C  G5:6 E5:2 C5:4 G4:4
Bsus B4:3 E5:3 F#5:2 B5:4 A5:4
B7 F#5:6 D#5:2 B4:4 -:4
""")
DRAGON_END = phrase("""
Em E5:3 B4:3 D5:2 E5:3 F#5 G5:2 E5:2
C  C5:4 G4:2 B4:2 C5:3 D5 E5:2 G5:2
D  F#5:3 E5:3 D5:2 A4:4 F#4:2 A4:2
B7 B4:4 D#5:4 F#5:6 -:2
Am A5:3 G5:3 E5:2 C5:3 B4 A4:4
C  C5:4 E5:4 G5:4 C6:4
B7 B5:3 F#5:3 D#5:2 B4:4 F#4:4
Em E4:4 E5:6 -:6
""")

SONGS = {
    'surf': SURF_A + SURF_B + SURF_A + SURF_C + SURF_BREAK + SURF_B + SURF_END,
    'reef': REEF_A + REEF_B + REEF_C + REEF_A + REEF_END,
    'aurora': AURORA_A + AURORA_B + AURORA_C + AURORA_D + AURORA_A + AURORA_B,
    'dragon': DRAGON_A + DRAGON_B + DRAGON_C + DRAGON_BRIDGE + DRAGON_C + DRAGON_END,
}
