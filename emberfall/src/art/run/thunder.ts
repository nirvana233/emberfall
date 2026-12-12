import type { Rig } from './rig'

// The baggy trouser cuff hides the knee pivot. The second brass wrap belongs
// to the calf so the shoe can roll off the ground without twisting the band.
export const thunder: Rig = {
  height: 106,
  guard: { lean: -25, rise: 2, rear: -81, front: 69 },
  thigh: {
    frame: 'run0',
    pivot: [131, 129],
    end: [185, 157],
    clip: 'M111 139 Q107 119 131 118 L147 123 L162 124 L197 130 C211 145 207 159 198 166 Q191 177 181 177 Q166 177 162 165 L131 154 Z',
  },
  shin: {
    frame: 'run0',
    pivot: [185, 153],
    end: [219, 195],
    clip: 'M175 161 Q174 143 191 145 Q203 146 214 164 L228 188 Q229 197 222 199 Q215 202 208 196 L186 180 Q176 170 175 161 Z',
  },
  foot: {
    frame: 'stride5',
    pivot: [165, 197],
    sole: [165, 215],
    toe: [190, 215],
    clip: 'M150 203 Q155 188 166 191 Q175 197 182 198 L201 202 L201 216 L144 216 Z',
  },
  layers: [
    // Ponytail, tied just below the gold clasp.
    {
      frame: 'run0',
      pivot: [166, 36],
      at: [32, -93],
      clip: 'M62 0 H178 L172 27 L168 43 L151 49 L135 48 Q140 41 136 42 Q128 47 119 47 L124 42 Q110 44 103 42 L87 40 L74 42 Z',
      flutter: 3.4,
      swing: 1.2,
      delay: 0.06,
      behind: true,
    },
    // Far shoulder (layer 1) and forearm. The cuff overlaps the elbow.
    {
      frame: 'jump5',
      pivot: [122, 98],
      at: [21, -55],
      clip: 'M102 115 Q105 80 122 83 Q150 85 139 107 L133 112 Q133 124 123 134 Q125 144 111 144 Q97 145 98 134 Z',
      guard: -15,
      swing: -79,
      delay: -0.025,
      behind: true,
    },
    {
      frame: 'jump4',
      pivot: [160, 118],
      parent: 1,
      glove: [184, 151],
      at: [-11, 40],
      clip: 'M150 117 Q149 105 162 105 Q177 104 184 111 L203 136 L203 161 L189 171 L160 166 Q159 137 150 117 Z',
      guard: -54,
      swing: -8,
      delay: 0.025,
      behind: true,
    },
    // Let the sash trail the hips while the buckle stays on the trunk.
    {
      frame: 'run0',
      pivot: [138, 117],
      at: [4, -12],
      clip: 'M45 139 L63 121 L94 122 L115 104 L152 111 L148 126 Q147 135 132 137 Q100 135 100 168 L90 157 L73 150 L81 136 L60 137 Z',
      flutter: 3,
      swing: 4.5,
      delay: 0.075,
    },
    {
      frame: 'run0',
      pivot: [134, 129],
      at: [0, 0],
      clip: 'M127 77 Q128 59 142 51 L169 49 L160 39 L163 29 L172 26 L183 22 L210 21 L218 61 L198 73 L190 76 Q186 80 183 88 Q176 101 168 103 L158 112 L157 121 L144 124 L121 130 L103 119 L118 104 L124 93 Q122 86 127 77 Z',
    },
    // Near shoulder (layer 5) and front gauntlet counter the leading knee.
    {
      frame: 'step1',
      pivot: [121, 68],
      at: [9, -60],
      clip: 'M114 57 Q124 53 131 63 Q138 77 121 84 Q119 92 106 94 Q97 98 89 97 Q79 93 89 86 L99 72 L106 66 Z',
      guard: 24,
      swing: 61,
      delay: -0.04,
    },
    {
      frame: 'step2',
      parent: 5,
      glove: [99, 105],
      pivot: [72, 83],
      at: [-26, 24],
      clip: 'M61 89 Q58 75 72 73 L90 79 Q99 84 102 93 Q113 89 116 97 Q121 103 115 112 Q109 119 100 121 Q89 122 84 116 L80 107 Q72 105 70 97 Q64 96 61 89 Z',
      swing: 16,
      delay: 0.018,
    },
    {
      frame: 'run0',
      pivot: [155, 52],
      at: [21, -77],
      clip: 'M0 27 L53 29 L71 42 L100 48 Q108 46 117 46.5 L128 49.5 L145 50.3 L159 51 L157 54 Q132 55 117 53 L103 59 L96 61 L77 71 L53 78 L17 72 L6 83 Z',
      flutter: 3.5,
      delay: 0.11,
    },
  ],
}
