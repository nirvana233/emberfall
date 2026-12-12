"""Original lead sheets. Each group is an eight-bar phrase (dusk also has a four-bar coda).
The colon denotes a length in sixteenth notes. A dash is a rest.
"""
from __future__ import annotations


def midi(note):
    pitch = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}[note[0]]
    return 12*(int(note[-1])+1) + pitch + note.count('#') - note.count('b')


# Bass followed by a five-note close voicing used for arpeggios and strings.
HARMONY = {
    key: list(map(midi, spec.split())) for key, spec in {
        'Dm': 'D2 D3 A3 D4 F4 A4', 'Bb': 'Bb1 F3 Bb3 D4 F4 Bb4',
        'C': 'C2 E3 G3 C4 E4 G4', 'F': 'F2 F3 A3 C4 F4 A4',
        'Gm': 'G2 D3 G3 Bb3 D4 G4', 'A': 'A1 E3 A3 C#4 E4 A4',
        'Am': 'A1 E3 A3 C4 E4 A4', 'Eb': 'Eb2 Eb3 G3 Bb3 Eb4 G4',
        'D': 'D2 D3 A3 D4 F#4 A4', 'Cm': 'C2 Eb3 G3 C4 Eb4 G4',
        'Em': 'E2 E3 G3 B3 E4 G4', 'G': 'G2 D3 G3 B3 D4 G4',
        'B': 'B1 D#3 F#3 B3 D#4 F#4', 'Bm': 'B1 D3 F#3 B3 D4 F#4',
        'F#m': 'F#2 F#3 A3 C#4 F#4 A4', 'F#': 'F#2 F#3 A#3 C#4 F#4 A#4',
    }.items()
}


def phrase(sheet, count=16):
    rows = []
    for line in sheet.strip().splitlines():
        key, tokens = line.split(maxsplit=1)
        events = []
        step = 0
        for token in tokens.split():
            sound, _, length = token.partition(':')
            length = int(length or 1)
            if sound != '-':
                events.append((step, midi(sound), length))
            step += length
        assert step == count, (step, line)
        rows.append((HARMONY[key], events))
    return rows


# Sun through the maple gate. The short leap down a fourth returns in each stage.
DAY_A = phrase("""
Dm D5:3 A4 C5:2 D5:2 F5:4 E5:2 D5:2
Bb Bb4:6 D5:2 F5:3 E5 D5:2 A4:2
F  C5:3 E5 F5:2 G5:2 A5:5 G5 F5:2
C  G5:6 E5:2 C5:4 -:2 C5:2
Gm Bb4:3 G4 A4:2 Bb4:2 D5:3 C5 Bb4:2 A4:2
Dm F4:4 A4:2 D5:3 E5 F5:2 A5:4
Bb G5:3 F5 D5:4 Bb4:2 D5:2 F5:2 E5:2
A  E5:6 C#5:2 A4:4 -:2 A4 C5
""")
DAY_B = phrase("""
Dm D5:3 A4 C5:2 D5:2 F5:3 A5 G5:2 F5:2
C  E5:4 -:2 C5 D5 E5:2 G5:4 E5:2
Bb D5:3 F5 A5:2 G5:2 F5:4 D5:2 C5:2
F  A4:6 C5:2 F5:4 -:2 E5:2
Gm D5:3 G4 A4:2 Bb4:2 D5:2 F5:3 E5 D5:2
Bb F5:6 D5:2 Bb4:2 D5:2 A5:2 G5:2
C  G5:4 E5:3 C5 D5:3 E5 C5:2 E5:2
A  C#5:6 A4:2 E5:4 -:2 C#5:2
""")
DAY_C = phrase("""
F  A5:6 G5:2 F5:4 C5:2 D5:2
C  E5:4 G5:2 C5:2 E5:3 F5 G5:4
Dm A5:4 F5:2 D5:3 E5 F5:2 A5:2 G5:2
Bb F5:8 -:2 D5:2 F5 G5 A5:2
Gm Bb5:5 A5 G5:2 D5:4 F5:2 G5:2
Am A5:5 G5 E5:2 C5:4 D5:2 E5:2
Bb F5:4 D5:3 Bb4 G4:2 Bb4:2 D5:2 F5:2
C  E5:6 G5:2 C5:4 -:2 E5:2
""")
DAY_D = phrase("""
Dm A4:3 D5 E5:2 F5:2 A5:4 -:4
Am -:4 A4:2 C5:2 E5:3 D5 C5:4
Bb Bb4:3 D5 F5:2 A5:2 F5:4 -:4
F  -:2 F4:2 A4:2 C5:2 F5:6 -:2
Gm Bb4:2 D5:2 G5:4 -:2 F5:2 D5:2 Bb4:2
Dm A4:4 D5:2 F5:2 A5:6 G5:2
Bb F5:3 D5 Bb4:2 A4:2 G4:2 A4:2 Bb4:2 D5:2
A  E5:4 C#5:4 A4:4 -:2 A4 C5
""")
DAY_E = phrase("""
Dm D5:3 A4 C5:2 D5:2 F5:4 E5:2 D5:2
Bb Bb4:6 D5:2 F5:3 E5 D5:2 A4:2
F  C5:3 E5 F5:2 G5:2 A5:5 G5 F5:2
C  G5:6 E5:2 C5:4 -:2 C5:2
Gm D5:3 G4 A4:2 Bb4:2 D5:3 E5 F5:2 G5:2
Bb F5:4 D5:2 Bb4:2 D5:4 F5:4
A  E5:3 D5 C#5:4 A4:2 C#5:2 E5:4
Dm D5:8 A4:4 -:4
""")

# Six-eight march in G minor.
DUSK_A = phrase("""
Gm G4:3 D4 F4:2 G4:2 A4:2 Bb4:2
Eb G4:4 Bb4:2 Eb5:3 D5 C5:2
Bb D5:3 C5 Bb4:2 F4:2 G4:2 Bb4:2
F  A4:6 -:2 A4:2 C5:2
Cm Eb5:4 D5:2 C5:2 G4:2 Bb4:2
Gm D5:3 C5 Bb4:2 G4:3 A4 Bb4:2
Eb G4:2 Bb4:2 Eb5:2 D5:2 C5:2 Bb4:2
D  A4:4 F#4:2 D4:4 D4 F4
""", 12)
DUSK_B = phrase("""
Gm G4:3 D4 F4:2 G4:2 Bb4:2 D5:2
F  C5:4 A4:2 F4:2 G4:2 A4:2
Eb Bb4:3 C5 D5:2 Eb5:3 D5 Bb4:2
Bb D5:6 -:2 D5:2 F5:2
Cm G5:4 Eb5:2 C5:4 G4:2
Eb Bb4:4 G4:2 Eb4:4 Bb4:2
D  A4:3 D5 A4:2 F#4:2 A4:2 D5:2
Gm G4:6 -:2 Bb4:2 C5:2
""", 12)
DUSK_C = phrase("""
Bb D5:4 Bb4:2 F5:4 D5:2
F  C5:3 A4 C5:2 F5:3 G5 A5:2
Gm G5:4 D5:2 Bb4:2 C5:2 D5:2
Eb Eb5:6 -:2 D5:2 Eb5:2
Cm G5:4 Eb5:2 C5:4 Eb5:2
Bb F5:4 D5:2 Bb4:2 C5:2 D5:2
Eb G4:2 Bb4:2 Eb5:2 G5:3 F5 Eb5:2
D  D5:6 A4:4 D4 F4
""", 12)
DUSK_END = phrase("""
Eb Eb4:2 G4:2 Bb4:2 Eb5:4 D5:2
Cm C5:4 G4:2 Eb4:2 G4:2 Bb4:2
D  D5:3 C5 A4:2 F#4:2 A4:2 D5:2
Gm G4:8 -:4
""", 12)

# Floating bells and flute, E minor nocturne.
NIGHT_A = phrase("""
Em E5:4 B4:2 D5:2 E5:6 -:2
C  G5:4 E5:2 D5:2 C5:4 -:2 B4:2
G  D5:5 B4 G4:2 B4:4 D5:4
D  A4:6 -:2 A4:2 D5:2 E5:2 F#5:2
Am G5:3 E5 C5:4 A4:4 C5:2 E5:2
Em B4:6 G4:2 E4:4 G4:2 A4:2
C  C5:6 E5:2 G5:3 E5 D5:2 C5:2
B  B4:8 -:4 B4:2 D#5:2
""")
NIGHT_B = phrase("""
Em E5:4 B4:2 D5:2 E5:3 F#5 G5:2 A5:2
Bm B5:6 F#5:2 D5:4 -:2 D5:2
C  E5:5 G5 E5:2 C5:4 G4:2 A4:2
G  B4:6 D5:2 G5:6 -:2
Am E5:4 C5:4 A4:4 C5:2 E5:2
C  G5:4 E5:2 D5:2 C5:4 E5:4
B  F#5:6 D#5:2 B4:4 F#4:4
Em E4:8 -:4 B4:2 D5:2
""")
NIGHT_C = phrase("""
G  G5:6 F#5:2 D5:4 B4:2 D5:2
D  F#5:4 D5:4 A4:3 B4 D5:2 F#5:2
Em G5:4 E5:2 B4:2 G4:4 B4:2 E5:2
C  C5:8 -:2 E5:2 G5:4
Am A5:3 G5 E5:2 C5:2 A4:4 C5:4
Bm B4:6 D5:2 F#5:3 G5 F#5:2 D5:2
C  E5:4 G5:4 C5:4 D5:2 E5:2
B  D#5:8 -:4 B4:2 D#5:2
""")

# Boss: a Phrygian answer to the daylight hook, in D.
BOSS_A = phrase("""
Dm D5:3 A4 C5:2 D5:2 Eb5:3 D5 A4:4
Eb Bb4:2 G4:2 Eb4:4 G4:3 Bb4 D5:2 Eb5:2
Dm F5:3 E5 D5:2 C5:2 A4:4 -:2 D5:2
C  G4:3 A4 C5:2 D5:2 E5:4 G5:4
Bb F5:4 D5:2 Bb4:2 F4:2 A4:2 Bb4:2 D5:2
Gm G5:3 F5 D5:2 C5:2 Bb4:4 G4:4
Eb Eb5:2 D5:2 Bb4:2 G4:2 Eb4:3 G4 Bb4:2 D5:2
A  C#5:6 A4:2 E5:4 -:4
""")
BOSS_B = phrase("""
Dm D5:6 F5:2 A5:5 G5 F5:2
Bb D5:4 Bb4:4 F5:6 D5:2
C  C5:3 D5 E5:2 G5:2 C5:3 D5 E5:2 G5:2
A  A5:6 E5:2 C#5:4 -:2 A4:2
Dm D5:3 A4 C5:2 D5:2 F5:3 E5 D5:2 C5:2
C  G5:4 E5:2 C5:2 G4:4 C5:4
Bb F5:6 D5:2 Bb4:2 A4:2 G4:2 F4:2
A  E4:6 A4:2 C#5:4 E5:4
""")
BOSS_C = phrase("""
F  A5:4 G5:2 F5:2 C5:3 D5 E5:2 F5:2
C  G5:4 E5:3 D5 C5:2 G4:2 C5:2 E5:2
Dm F5:2 D5:2 A4:2 D5:2 F5 E5 F5 G5 A5:4
Bb Bb5:6 A5:2 F5:4 D5:4
Gm G5:3 F5 D5:2 G4:2 Bb4:3 D5 F5:2 G5:2
Dm A5:3 G5 F5:2 D5:2 A4:2 C5:2 D5:2 E5:2
Eb Eb5:2 G5:2 Bb5:3 G5 Eb5:2 D5:2 C5:2 Bb4:2
A  A4:4 C#5:2 E5:2 A5:6 -:2
""")
BOSS_BRIDGE = phrase("""
Dm D4:8 -:4 A4:4
Eb Bb4:6 G4:2 Eb4:8
Dm D4:6 F4:2 A4:4 -:4
C  G4:6 C5:2 E5:8
Bb D5:4 Bb4:4 F4:4 Bb4:4
Gm G4:6 D5:2 Bb4:4 G4:4
Eb Eb4:4 G4:4 Bb4:4 Eb5:4
A  E5:4 C#5:4 A4:4 A4:2 C#5:2
""")


# A restful D major waltz for the forge square. Same opening leap as the battle theme.
HAVEN_A = phrase("""
D  D5:3 A4 C#5:2 D5:2 F#5:4
G  G5:4 D5:2 B4:4 A4:2
D  F#4:3 A4 D5:2 F#5:2 E5:2 D5:2
A  E5:6 -:2 A4:4
Bm B4:3 F#4 A4:2 B4:2 D5:4
G  G4:4 B4:2 D5:4 B4:2
Em G4:2 A4:2 B4:2 D5:2 E5:4
A  C#5:6 A4:4 -:2
""", 12)
HAVEN_B = phrase("""
D  D5:3 A4 C#5:2 D5:2 F#5:4
G  G5:4 B5:2 A5:2 G5:2 D5:2
F#m C#5:3 E5 F#5:2 A5:2 F#5:4
Bm D5:6 B4:4 A4:2
G  G4:3 A4 B4:2 D5:2 G5:4
Em E5:4 B4:2 G4:2 A4:2 B4:2
A  C#5:4 E5:4 A4:4
D  D5:8 -:4
""", 12)
HAVEN_C = phrase("""
G  G4:2 B4:2 D5:4 G5:2 F#5:2
D  E5:4 D5:4 A4:4
Em G4:4 E4:2 B4:2 G4:2 A4:2
Bm B4:8 -:2 F#4:2
G  G4:4 B4:2 D5:2 G5:4
D  A5:4 F#5:2 D5:2 A4:4
Em B4:3 G4 E4:2 G4:2 B4:2 E5:2
A  E5:4 C#5:4 A4:4
""", 12)

SONGS = {
    'day': DAY_A + DAY_B + DAY_C + DAY_D + DAY_E,
    'dusk': DUSK_A + DUSK_B + DUSK_C + DUSK_A + DUSK_END,
    'night': NIGHT_A + NIGHT_B + NIGHT_C + NIGHT_A,
    'boss': BOSS_A + BOSS_B + BOSS_C + BOSS_BRIDGE + BOSS_B + BOSS_A,
    'haven': HAVEN_A + HAVEN_B + HAVEN_C + HAVEN_B,
}
