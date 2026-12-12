import type { Rig } from './rig'

// The belt and pauldron cover the coat and sword-arm hinges. Both ribbons
// trail the shoulder, with the lower one catching up later in the stride.
export const wind: Rig = {
  height: 113,
  guard: { lean: -28, rise: 3, rear: -85, front: 75 },
  thigh: {
    frame: 'foot0',
    pivot: [153, 118],
    end: [211, 126],
    clip: 'M136 126 Q155 119 171 101 L212 108 L235 116 L231 132 Q226 143 214 143 L198 134 L166 134 L150 130 Z',
  },
  shin: {
    frame: 'foot0',
    pivot: [212, 128],
    end: [212, 190],
    clip: 'M198 135 Q200 123 212 122 Q227 119 230 132 L228 163 L224 193 Q210 196 203 192 L197 157 Z',
  },
  foot: {
    frame: 'foot0',
    pivot: [212, 190],
    sole: [212, 214.5],
    toe: [246, 214.5],
    clip: 'M201 191 Q211 187 224 189 L251 202 V215 H196 Z',
  },
  layers: [
    // Scarf.
    {
      frame: 'foot0',
      pivot: [183, 38],
      at: [33, -72],
      clip: 'M17 2 L119 0 L180 21 L181 34 Q160 34 143 42 Q106 50 84 30 Q63 10 43 22 L14 29 Z',
      swing: 2.1,
      flutter: 3.8,
      delay: 0.125,
      behind: true,
    },
    {
      frame: 'foot0',
      pivot: [184, 39],
      at: [34, -71],
      clip: 'M4 53 L38 29 Q60 25 90 36 Q105 49 131 37 Q163 23 182 35 L174 41 L165 49 L117 65 H7 Z',
      swing: 2.8,
      flutter: 3.5,
      delay: 0.21,
      behind: true,
    },
    // Far fist.
    {
      frame: 'foot0',
      pivot: [205, 72],
      at: [55, -38],
      clip: 'M198 84 L208 68 L218 68 L232 53 L251 58 V87 L213 105 Z',
      guard: 72,
      swing: -16,
      delay: -0.04,
      behind: true,
    },
    // Hip under the belt, visible as one thigh passes the other.
    {
      frame: 'foot0',
      pivot: [187, 118],
      at: [8, -3],
      clip: 'M162 120 Q169 107 180 105 L198 109 Q207 120 188 130 Q163 137 162 120 Z',
    },
    // Back hem hangs from the belt. A separate panel keeps the blue fabric
    // intact when the hilt swings forward to the guard stance.
    {
      frame: 'leap0',
      pivot: [160, 119],
      at: [11, -16],
      clip: 'M55 192 L62 156 L99 132 L117 133 L132 119 L146 115 L157 114 L168 121 Q154 126 145 145 L136 159 Q111 168 106 200 L77 195 Z',
      angle: 35,
      guard: -16,
      swing: 3.2,
      flutter: 2.5,
      delay: 0.11,
    },
    // Head and cuirass.
    {
      frame: 'foot0',
      pivot: [150, 110],
      at: [0, 0],
      clip: 'M171 0 H249 V47 L221 61 L218 74 L208 78 L186 96 L182 104 L167 101 L155 95 L147 88 L153 71 L165 55 L174 41 L180 35 L171 24 Z',
    },
    {
      frame: 'foot0',
      pivot: [175, 54],
      at: [25, -56],
      clip: 'M111 84 L121 67 L150 51 L164 50 Q174 32 191 44 Q201 50 196 64 L191 68 L182 65 L174 66 Q167 73 151 72 L125 92 Q116 93 111 84 Z',
      swing: 7,
      stabilize: 0.9,
      guard: -38,
      lift: 36,
      flutter: 1.3,
      delay: 0.03,
    },
    // Rotate about the wrist to lead with the point when returning to guard.
    {
      frame: 'leap0',
      parent: 6,
      pivot: [126, 103],
      at: [-55, 33],
      clip: 'M0 161 L10 124 L88 98 L124 90 L131 107 Q130 117 122 118 L128 125 L105 138 L96 135 L47 162 Z',
      angle: -16,
      guard: -82,
      lift: -35,
      stabilize: 0.1,
      swing: -3,
      delay: 0.16,
    },
  ],
}
