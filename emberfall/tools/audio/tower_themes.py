"""Handwritten lead sheets for 星陨之塔. One row is one measure, in sixteenths."""
from themes import HARMONY, midi, phrase

# A bass note and five playable notes per voicing. Sharing the open fifth in
# the top two octaves lets a bell keep ringing across the change of harmony.
HARMONY.update({
    key: [midi(n) for n in notes.split()] for key, notes in {
        'Bm9': 'B1 D3 F#3 A3 B3 C#4',
        'Bm/F#': 'F#2 D3 F#3 B3 D4 F#4',
        'Bm/A': 'A1 D3 F#3 B3 D4 F#4',
        'Gmaj9': 'G2 D3 G3 B3 F#4 A4',
        'G6': 'G2 D3 G3 B3 D4 E4',
        'Dmaj9': 'D2 D3 F#3 A3 C#4 E4',
        'D/A': 'A1 F#3 A3 D4 F#4 A4',
        'D/F#': 'F#2 D3 F#3 A3 D4 F#4',
        'Em7': 'E2 E3 G3 B3 D4 G4',
        'Em/G': 'G2 E3 G3 B3 D4 E4',
        'Aadd9': 'A1 E3 A3 B3 C#4 E4',
        'A/C#': 'C#2 E3 A3 C#4 E4 A4',
        'A7sus4': 'A1 E3 G3 A3 D4 E4',
        'F#7b9': 'F#2 F#3 A#3 C#4 E4 G4',
        'F#7sus4': 'F#2 F#3 B3 C#4 E4 F#4',
        'C#m7b5': 'C#2 E3 G3 B3 C#4 E4',
        'C#m': 'C#2 E3 G#3 C#4 E4 G#4',
        'C#m9': 'C#2 E3 G#3 B3 C#4 D#4',
        'C#m/G#': 'G#2 E3 G#3 B3 C#4 E4',
        'Emaj9': 'E2 E3 G#3 B3 D#4 F#4',
        'E/B': 'B1 E3 G#3 B3 E4 G#4',
        'E/G#': 'G#2 E3 G#3 B3 E4 G#4',
        'F#m7': 'F#2 F#3 A3 C#4 E4 A4',
        'Amaj7': 'A1 E3 A3 C#4 E4 G#4',
        'A#dim7': 'A#1 E3 G3 A#3 C#4 G4',
        'Badd9': 'B1 F#3 B3 C#4 D#4 F#4',
        'B/D#': 'D#2 F#3 B3 D#4 F#4 B4',
        'G#7': 'G#2 D#3 G#3 C4 D#4 F#4',
        'G#7b9': 'G#2 G#3 C4 D#4 F#4 A4',
        'G#7sus4': 'G#2 D#3 G#3 C#4 D#4 F#4',
    }.items()
})


def section(sheet, meter=(8,)*8):
    """Meter is given in eighths. Odd bar lengths are retained by the arranger."""
    rows = sheet.strip().splitlines()
    assert len(rows) == len(meter) and sum(meter) == 64
    return [(length/2, *phrase(row, length*2)[0]) for length, row in zip(meter, rows)]


# B minor. The pendulum figure reaches up a fifth and swings back a fourth.
CLOCK = section("""
Bm    B4:3 F#5:3 C#5:2 D5:4 - E5 F#5:2
Gmaj9   G5:5 F#5 E5:2 D5:4 B4:4
D/F#  A4:3 E5:3 B4:2 C#5:4 D5:2 E5:2
Aadd9   C#5:6 A4:2 E4:4 -:2 F#4 G4
Em7   G4:3 D5:3 A4:2 B4:4 D5:2 E5:2
Bm/F# F#5:4 D5:2 B4:2 F#4:4 -:2 B4:2
C#m7b5 C#5:3 D5 E5:2 G5:2 F#5:3 E5 D5:2 C#5:2
F#7b9 A#4:6 C#5:2 F#5:4 E5:2 C#5:2
""")

# A woodwind response over a descending bass line, then a climb to D major.
WINGS = section("""
Bm9   D5:4 C#5:2 B4:2 A4:3 B4 F#4:4
Bm/A  -:2 B4:2 D5:3 E5 F#5:6 D5:2
Gmaj9   E5:2 D5:2 B4:3 A4 G4:6 B4:2
D/F#  A4:4 D5:4 A5:3 G5 F#5:2 E5:2
Em7   G5:3 F#5 E5:3 D5 B4:4 B4:2 D5:2
G6    E5:4 G5:3 A5 B5:4 A5:2 G5:2
A7sus4   A5:6 E5:2 D5:4 B4:4
Aadd9   C#5:4 E5:3 F#5 E5:2 C#5:2 A4:2 C#5:2
""")

SKY = section("""
Dmaj9   D5:3 A5:3 E5:2 F#5:6 E5:2
A/C#  C#5:4 B4:2 C#5:2 E5:5 F#5 E5:2
Bm    D5:3 E5 F#5:2 A5:2 B5:4 F#5:4
D/A   A5:6 F#5:2 D5:4 -:2 A4:2
Gmaj9   B4:3 D5:3 A5:2 G5:4 F#5:2 E5:2
D/F#  F#5:4 A5:4 D5:3 C#5 B4:2 A4:2
Em7   G4:2 B4:2 D5:2 E5:2 G5:3 F#5 E5:2 D5:2
Aadd9   E5:6 C#5:2 A4:4 -:2 C#5:2
""")

# The escapement takes over for four measures. Then the string desks return.
GEARS = section("""
Gmaj9   D5:3 A5:3 E5:2 F#5:4 -:4
Bm/F# B4:3 F#5:3 C#5:2 D5:4 -:4
Em7   G4:3 D5:3 A4:2 B4:4 G4:2 A4:2
Bm    F#4:6 B4:2 D5:2 F#5:2 B5:4
G6    G5:6 E5:2 B4:4 D5:2 E5:2
Em/G  G5:4 B5:3 A5 G5:3 F#5 E5:2 D5:2
F#7sus4  C#5:2 E5:2 F#5:3 E5 B4:4 C#5:4
F#7b9 A#4:6 F#4:2 -:2 F#4:2 G4:2 A#4:2
""")

RETURN = section("""
Bm    B4:3 F#5:3 C#5:2 D5:4 - E5 F#5:2
Gmaj9   G5:5 F#5 E5:2 D5:4 B4:4
D/F#  A4:3 E5:3 B4:2 C#5:4 D5:2 E5:2
Aadd9   A5:6 E5:2 C#5:4 B4:2 A4:2
Em7   G4:3 D5:3 A4:2 B4:2 D5:2 E5:2 G5:2
Bm/F# F#5:6 D5:2 B4:4 F#4:2 B4:2
Gmaj9   D5:3 E5 F#5:2 A5:2 G5:3 F#5 E5:2 D5:2
F#7b9 C#5:4 F#5:2 E5:2 C#5:3 B4 A#4:4
""")

# C-sharp minor. The same leap fractured by a stutter and a chromatic answer.
SHARD = section("""
C#m   C#5:2 C#5 G#5:3 D#5:2 E5:4 -:2 B4:2
Amaj7   C#5:3 B4 A4:2 C#5:2 G#5:4 E5:4
F#m7  F#5:2 E5 D#5 C#5:3 A4 B4:2 C#5:2 E5:2 F#5:2
G#7   D#5:6 C5:2 G#4:4 -:2 B4 C5
C#m   C#5:2 C#5 G#5:3 D#5:2 E5:3 F#5 G#5:4
Dmaj9   A5:4 F#5:4 E5:3 D5 C#5:4
F#m7  A4:2 C#5:2 F#5:3 E5 C#5:2 E5:2 F#5:2 A5:2
G#7b9 G#5:6 D#5:2 C5:4 D#5:2 C5:2
""")

# Seven beats of the damaged mechanism answered by nine from the other side.
RIFT = section("""
C#m9   E5:3 G#5:3 D#5:2 E5:2 C#5:4
Badd9    F#5:3 D#5:3 B4:2 C#5:2 D#5:2 F#5:3 E5 D#5:2
Amaj7    C#5:3 E5:3 G#5:2 E5:2 C#5:4
E/G#   B4:4 G#4:2 E5:2 F#5:2 G#5:3 A5 B5:4
F#m7   A5:3 G#5 F#5:2 E5:3 C#5 A4:4
C#m/G# G#4:2 C#5:2 E5:2 G#5:2 B5:3 A5 G#5:4 E5:2
Dmaj9    F#5:3 A5:3 E5:2 F#5:2 D5:4
G#7b9  D#5:6 C5:2 G#4:2 A4:2 C5:2 D#5:2 F#5:2
""", (7,9,7,9,7,9,7,9))

HALO = section("""
Emaj9   G#5:6 F#5:2 E5:3 B4 C#5:2 E5:2
B/D#  D#5:4 F#5:4 B5:6 A5:2
C#m9  G#5:3 A5 G#5:2 E5:2 D#5:4 C#5:4
E/B   B4:4 E5:3 F#5 G#5:4 -:2 E5:2
Amaj7   A5:6 E5:2 C#5:3 E5 G#5:2 A5:2
E/G#  B5:4 G#5:2 F#5:2 E5:6 D#5:2
F#m7  C#5:3 E5 F#5:2 A5:2 G#5:3 F#5 E5:2 C#5:2
G#7   C5:4 D#5:3 E5 D#5:4 G#4:4
""")

TOTALITY = section("""
Amaj7    E5:3 B5:3 F#5:2 G#5:6 E5:2
C#m/G# C#5:3 G#5:3 D#5:2 E5:6 -:2
F#m7   A4:3 E5:3 B4:2 C#5:3 E5 F#5:4
G#7sus4   D#5:6 G#4:2 C#5:4 D#5:4
Dmaj9    D5:3 E5 F#5:2 A5:3 G#5 F#5:4
A#dim7 E5:3 G5:3 A#5:2 G5:2 E5:2 C#5:2
G#7sus4   G#4:2 C#5:2 D#5:3 E5 F#5:2 G#5:2 A5:2 G#5:4
G#7b9  C5:2 D#5:2 F#5:2 G#5:2 A5:2 G#5:2 F#5:2 D#5:2 C5:2
""", (8,8,8,8,7,7,9,9))

CROWN = section("""
C#m   C#5:2 C#5 G#5:3 D#5:2 E5:4 -:2 B4:2
Amaj7   C#5:3 B4 A4:2 C#5:2 G#5:4 E5:4
F#m7  F#5:2 E5 D#5 C#5:3 A4 B4:2 C#5:2 E5:2 F#5:2
G#7   G#5:6 F#5:2 D#5:3 E5 D#5:2 C5:2
C#m9  C#5:3 G#5:3 D#5:2 E5:3 F#5 G#5:4
Amaj7   A5:5 G#5 F#5:2 E5:3 C#5 A4:4
Dmaj9   D5:3 F#5 A5:2 G#5:2 F#5:2 E5:2 D5:2 C#5:2
G#7b9 C5:2 G#5:2 F#5:2 D#5:2 C5:3 A4 G#4:2 C5:2
""")

SONGS = {
    'tower': CLOCK + WINGS + SKY + GEARS + RETURN,
    'eclipse': SHARD + RIFT + HALO + TOTALITY + CROWN,
}
