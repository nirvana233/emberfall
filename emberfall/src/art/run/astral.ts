import type { Rig } from './rig'

/** The mage's sash sits in front of both legs. Her cloak, red hair and the
 * two tails of the coat drag by different amounts as the shoulder turns. */
export const astral: Rig = {
  height: 107,
  guard: { lean: -37, rise: 17, rear: -59, front: 44 },
  thigh: {
    frame: 'run5',
    pivot: [140, 111],
    end: [195, 113],
    clip: 'M130 115 Q138 111 150 98 L167 98 L189 101 Q205 103 205 113 Q205 123 194 123 H141 Q131 123 130 115 Z',
  },
  shin: {
    frame: 'run0',
    pivot: [159, 149],
    end: [192, 194],
    clip: 'M151 156 Q146 145 154 141 Q164 137 172 147 L198 191 Q199 199 192 200 Q187 201 182 196 L153 177 Z',
  },
  foot: {
    frame: 'run1',
    pivot: [116, 194],
    sole: [116, 217],
    toe: [139, 217],
    clip: 'M109 192 Q115 183 124 190 L128 196 L145 206 L145 217 L102 217 L102 198 Z',
  },
  layers: [
    {
      frame: 'pass0',
      pivot: [141, 64],
      at: [9, -50],
      behind: true,
      swing: 2,
      flutter: 3.8,
      delay: 0.16,
      clip: 'M0 86 L30 72 L37 70 Q43 55 62 61 Q77 70 106 58 L146 54 L145 74 Q122 78 125 93 Q115 92 103 94 L84 102 Q68 108 56 106 H23 L0 106 Z',
    },
    {
      frame: 'run1',
      pivot: [68, 121],
      at: [-53, 3],
      behind: true,
      flutter: 4.5,
      delay: 0.22,
      clip: 'M34 120 Q53 115 67 121 Q42 130 36 149 Q26 135 34 120 Z',
    },
    {
      frame: 'pass0',
      pivot: [147, 81],
      at: [35, -51],
      behind: true,
      swing: -60,
      delay: 0.03,
      clip: 'M124 87 Q136 69 157 80 Q152 84 147 87 L147 92 L176 103 L174 118 L161 120 L129 101 Q122 98 124 87 Z',
    },
    // Torso and waistband cover the hip sockets. The belt stays with the chest.
    {
      frame: 'run0',
      pivot: [122, 115],
      at: [0, 0],
      clip: 'M101 100 Q107 87 122 87 L130 85 L131 63 L157 54 L164 77 Q167 91 152 91 L142 100 L141 108 L146 119 Q132 114 131 112 Q121 123 108 123 Z',
    },
    {
      frame: 'run0',
      pivot: [123, 105],
      at: [1, -10],
      swing: 2.5,
      flutter: 3.6,
      delay: 0.11,
      clip: 'M0 104 Q30 94 57 103 Q81 114 103 97 L133 105 Q126 109 112 120 Q93 136 61 127 Q26 116 0 141 Z',
    },
    {
      frame: 'pass4',
      pivot: [139, 76],
      at: [9, -43],
      guard: 37,
      swing: 49,
      delay: 0.025,
      clip: 'M109 86 Q113 78 128 71 Q144 64 149 75 L132 86 L130 93 Q122 105 112 98 Q107 95 109 86 Z',
    },
    // The forearm follows the sleeve, opening the elbow on the backswing.
    {
      frame: 'pass4',
      pivot: [123, 94],
      parent: 5,
      at: [-16, 18],
      guard: -24,
      swing: 27,
      delay: 0.069,
      clip: 'M116 95 Q121 85 130 91 L136 101 Q156 114 152 124 Q147 129 139 129 L133 116 L129 112 L116 100 Z',
    },
    {
      frame: 'run0',
      pivot: [148, 58],
      at: [26, -57],
      clip: 'M104 54 L151 50 L159 38 L173 51 L168 63 L175 81 L161 76 Q130 87 118 73 Q112 59 104 54 Z',
    },
    {
      frame: 'run0',
      pivot: [141, 44],
      at: [19, -71],
      swing: 1.6,
      flutter: 3.3,
      delay: 0.14,
      clip: 'M0 8 H79 L99 26 L137 29 L149 38 L146 54 L104 54 Q70 64 54 60 L36 58 L0 70 Z',
    },
    {
      frame: 'run0',
      pivot: [158, 54],
      at: [36, -61],
      clip: 'M89 0 H205 L204 48 L181 54 L175 58 L163 58 L157 65 L146 56 L123 47 L119 31 L132 30 L115 24 L88 16 Z',
    },
  ],
}
