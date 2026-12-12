import { asset } from '../util/asset'
// Music and one-shots are rendered offline. On a hit the hot path only creates a
// Web Audio source, a gain node, and (when off-centre) a stereo panner.
import type { CombatEvent, HeroMotion, HeroStyle } from '../combat'
import { astralClips, clips, frostClips, loops, thunderClips } from './manifest'

export interface AudioSettings {
  master: number
  music: number
  sfx: number
  muted: boolean
}

export const DEFAULT_AUDIO: AudioSettings = { master: 0.88, music: 0.55, sfx: 0.85, muted: false }

type Score = keyof typeof loops
export type Music = Score | 'none'
export type VoiceStyle = HeroStyle
type IceCue = keyof typeof frostClips
type LionCue = keyof typeof thunderClips
type StarCue = keyof typeof astralClips
type VoiceCue = IceCue | LionCue | StarCue
const atlases = { frost: frostClips, thunder: thunderClips, astral: astralClips } as const
type Accent = keyof typeof atlases
type Asset = Score | 'events' | Accent
interface VoiceBank {
  buffer?: AudioBuffer
  loading?: boolean
  retry: number
}
const takes = { ...clips, ...frostClips, ...thunderClips, ...astralClips }
const bankFor = Object.fromEntries(
  Object.entries(atlases).flatMap(([style, bank]) => Object.keys(bank).map((cue) => [cue, style])),
) as Record<VoiceCue, Accent>
export type Cue = keyof typeof takes

// Equivalent moves share a timing/level mix but have different recordings.
const iceVoice = {
  swing: 'iceSwing',
  heavy: 'iceHeavy',
  dash: 'iceDash',
  jump: 'iceJump',
  launch: 'iceRise',
  rush: 'iceRush',
  spin: 'iceSpin',
  wave: 'iceWave',
  skill: 'iceLeap',
  slam: 'iceSlam',
  ultimate: 'iceUltimate',
  finish: 'iceFinish',
  flurry: 'iceCut',
  hit: 'iceHit',
  crit: 'iceCrit',
  armor: 'iceArmor',
  parry: 'iceParry',
} as const satisfies Partial<Record<keyof typeof clips, IceCue>>
type VoicedMove = keyof typeof iceVoice
const thunderVoice = {
  swing: 'lionJab',
  heavy: 'lionKick',
  dash: 'lionDash',
  jump: 'lionJump',
  launch: 'lionUpper',
  rush: 'lionRush',
  spin: 'lionSpin',
  wave: 'lionWave',
  skill: 'lionRise',
  slam: 'lionSlam',
  ultimate: 'lionUltimate',
  finish: 'lionFinish',
  flurry: 'lionStrike',
  hit: 'lionHit',
  crit: 'lionCrit',
  armor: 'lionArmor',
  parry: 'lionParry',
} as const satisfies Record<VoicedMove, LionCue>
const astralVoice = {
  swing: 'starFocus',
  heavy: 'starCharge',
  dash: 'starDash',
  jump: 'starJump',
  launch: 'starRise',
  rush: 'starRush',
  spin: 'starSpin',
  wave: 'starWave',
  skill: 'starSummon',
  slam: 'starMeteor',
  ultimate: 'starChant',
  finish: 'starFinish',
  flurry: 'starFeather',
  hit: 'starHit',
  crit: 'starCrit',
  armor: 'starArmor',
  parry: 'starParry',
} as const satisfies Record<VoicedMove, StarCue>
const releases: Partial<Record<HeroMotion, StarCue>> = {
  slash1: 'starShot',
  slash2: 'starPair',
  slash3: 'starVolley',
  aerial: 'starDive',
  rise: 'starPillar',
  wave: 'starComet',
}
const windVoice = Object.fromEntries(Object.keys(iceVoice).map((move) => [move, move])) as {
  [K in VoicedMove]: K
}
const heroVoices = { wind: windVoice, frost: iceVoice, thunder: thunderVoice, astral: astralVoice }

// Map each additional take to the matching shared mix and network fallback.
function reverse<T extends Record<VoicedMove, Cue>>(voice: T) {
  return Object.fromEntries(Object.entries(voice).map(([base, cue]) => [cue, base])) as Record<
    T[VoicedMove],
    VoicedMove
  >
}
const equivalent = {
  ...reverse(iceVoice),
  ...reverse(thunderVoice),
  ...reverse(astralVoice),
  lionCross: 'swing',
  lionDive: 'swing',
  lionBeat: 'flurry',
  lionWhirl: 'flurry',
  lionBoot: 'hit',
  lionLand: 'land',
  lionHurt: 'hurt',
  freeze: 'parry',
  thunder: 'quake',
  lionCharge1: 'magic',
  lionCharge2: 'magic',
  lionCharge3: 'magic',
  lionArc2: 'projectile',
  lionArc3: 'projectile',
  starGlide: 'swing',
  starShot: 'projectile',
  starPair: 'projectile',
  starVolley: 'heavy',
  starDive: 'projectile',
  starPillar: 'launch',
  starComet: 'wave',
  starStep: 'flurry',
  starVortex: 'flurry',
  starPhoenix: 'skill',
  starNova: 'hit',
  reflux: 'magic',
  starLand: 'land',
  starHurt: 'hurt',
} as const satisfies Record<VoiceCue, keyof typeof clips>
const isVoiced = (cue: Cue): cue is VoiceCue => Object.hasOwn(bankFor, cue)
const charges = ['lionCharge1', 'lionCharge2', 'lionCharge3'] as const

// [level, random pitch range ± in semitones, repeat guard in ms, music duck]
const cues = {
  swing: [0.8, 1.45, 45, 0.05],
  heavy: [0.96, 0.95, 65, 0.13],
  hit: [0.96, 1.5, 36, 0.09],
  crit: [1.05, 0.8, 55, 0.18],
  hurt: [0.95, 1.0, 95, 0.13],
  parry: [0.96, 0.29, 85, 0.2],
  dash: [0.88, 1.0, 80, 0.07],
  jump: [0.64, 0.85, 80, 0.0],
  land: [0.67, 1.3, 80, 0.0],
  step: [0.52, 1.4, 80, 0.0],
  launch: [0.95, 0.65, 85, 0.12],
  slam: [1.0, 0.7, 80, 0.2],
  skill: [0.85, 0.35, 90, 0.07],
  ultimate: [1.0, 0.0, 280, 0.39],
  rush: [0.92, 0.56, 110, 0.14],
  spin: [0.89, 0.42, 110, 0.13],
  wave: [0.92, 0.25, 110, 0.13],
  finish: [1.02, 0.1, 220, 0.41],
  armor: [0.89, 1.05, 42, 0.07],
  flurry: [0.81, 1.75, 32, 0.04],
  quake: [0.97, 0.45, 130, 0.22],
  freeze: [0.96, 0.71, 88, 0.19],
  thunder: [0.94, 0.47, 130, 0.23],
  reflux: [0.92, 0.14, 120, 0.18],
  magic: [0.8, 0.32, 80, 0.07],
  projectile: [0.65, 1.35, 65, 0.01],
  danger: [0.77, 0.12, 140, 0.07],
  enemyHit: [0.78, 1.3, 55, 0.04],
  enemyDown: [0.82, 1.1, 85, 0.07],
  boss: [0.96, 0.2, 275, 0.32],
  bossDown: [1.0, 0.0, 380, 0.4],
  coin: [0.65, 1.45, 60, 0.0],
  loot: [0.78, 0.67, 95, 0.01],
  potion: [0.86, 0.28, 80, 0.03],
  equip: [0.74, 0.3, 70, 0.0],
  upgrade: [0.84, 0.0, 115, 0.14],
  blessing: [0.91, 0.0, 145, 0.45],
  round: [0.95, 0.1, 230, 0.34],
  bell: [0.95, 0.0, 190, 0.27],
  point: [0.97, 0.0, 330, 0.54],
  knockout: [1.02, 0.22, 180, 0.45],
  level: [0.92, 0.0, 160, 0.25],
  portal: [0.85, 0.1, 130, 0.22],
  clear: [0.86, 0.0, 200, 0.25],
  victory: [0.96, 0.0, 350, 0.82],
  defeat: [0.96, 0.0, 350, 0.83],
  hover: [0.5, 0.28, 50, 0.0],
  click: [0.72, 0.36, 40, 0.0],
  open: [0.75, 0.23, 65, 0.0],
  close: [0.74, 0.2, 65, 0.0],
  error: [0.66, 0.16, 95, 0.0],
} as const

const inMenus = new Set<Cue>([
  'hover',
  'click',
  'open',
  'close',
  'error',
  'coin',
  'loot',
  'potion',
  'equip',
  'upgrade',
  'blessing',
  'level',
  'clear',
  'victory',
  'defeat',
  'portal',
  'round',
  'bell',
  'point',
  'knockout',
])
const gestures = ['pointerdown', 'keydown', 'touchend'] as const
const bound = (v: number, min = 0, max = 1) => Math.max(min, Math.min(max, v))
const base = './sound/'

// The two handles come from the same source samples. Blend out the small
// quantization differences MP3 decoding can leave between adjacent packets.
function loopPoints(buffer: AudioBuffer, track: Score) {
  const [start, end] = loops[track]
  const rate = buffer.sampleRate
  const first = Math.round(start * rate)
  const last = Math.round(end * rate)
  const count = Math.round(0.012 * rate)
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const samples = buffer.getChannelData(c)
    for (let i = 1; i <= count; i++) {
      samples[last - i] += (samples[first - i] - samples[last - i]) * (1 - i / count)
    }
  }
  return [first / rate, last / rate]
}

/** Owns one audio context and only the current stage's decoded music. */
class GameAudio {
  private settings: AudioSettings = { ...DEFAULT_AUDIO }
  private paused = false
  private desired: Music = 'none'
  private ctx?: AudioContext
  private master!: GainNode
  private musicBus!: GainNode
  private duck!: GainNode
  private fx!: GainNode
  private action!: GainNode
  private bank?: AudioBuffer
  private loadingBank = false
  private bankRetry = 0
  private readonly accents = new Map<Accent, VoiceBank>()
  private musicRetry = 0
  private scoreRequest?: AbortController
  private loadingTrack?: Score
  private active?: { track: Score; source: AudioBufferSourceNode; gain: GainNode }
  private readonly downloads = new Map<Asset, Promise<ArrayBuffer>>()
  private readonly last = new Map<Cue, { time: number; variant: number }>()
  private readonly pending = new Map<Cue, { time: number; pan: number; intensity: number }>()
  private voices = 0
  private duckUntil = 0
  private duckBy = 0

  constructor() {
    if (typeof window === 'undefined') return
    this.listen(true)
    document.addEventListener('visibilitychange', this.visibility)
    window.addEventListener('pageshow', this.visibility)
    window.addEventListener('online', () => {
      this.bankRetry = this.musicRetry = 0
      for (const bank of this.accents.values()) bank.retry = 0
      this.load()
    })
  }

  private listen(on: boolean) {
    for (const event of gestures) {
      if (on) window.addEventListener(event, this.unlock, { capture: true, passive: true })
      else window.removeEventListener(event, this.unlock, true)
    }
  }

  private visibility = () => {
    if (!this.ctx) return
    if (document.hidden) {
      this.pending.clear()
      void this.ctx.suspend().catch(() => {})
    } else this.unlock()
  }

  /** Safe to call directly from pointer/key handlers, including repeatedly. */
  unlock = () => {
    if (typeof window === 'undefined' || document.hidden || !window.AudioContext) return
    if (!this.ctx) {
      try {
        const ctx = new AudioContext({ latencyHint: 'interactive' })
        const limiter = ctx.createDynamicsCompressor()
        limiter.threshold.value = -5
        limiter.knee.value = 4
        limiter.ratio.value = 15
        limiter.attack.value = 0.002
        limiter.release.value = 0.15
        // A kill, a critical, coin drops and a level-up can land on one frame.
        // Keep makeup gain from clipping even then. The scale/curve pair is
        // linear at normal levels and gently limits each channel above 0.70.
        const trim = ctx.createGain()
        trim.gain.value = 0.25
        const ceiling = ctx.createWaveShaper()
        const curve = new Float32Array(2049)
        for (let i = 0; i < curve.length; i++) {
          const x = (i - 1024) / 256
          curve[i] =
            Math.abs(x) <= 0.7 ? x : Math.sign(x) * (0.7 + 0.18 * Math.tanh((Math.abs(x) - 0.7) / 0.18))
        }
        ceiling.curve = curve
        limiter.connect(trim).connect(ceiling).connect(ctx.destination)
        const bus = (parent: AudioNode) => {
          const node = ctx.createGain()
          node.connect(parent)
          return node
        }
        this.master = bus(limiter)
        this.musicBus = bus(this.master)
        this.duck = bus(this.musicBus)
        this.fx = bus(this.master)
        this.action = bus(this.fx)
        this.ctx = ctx
        this.applySettings(true)
        ctx.onstatechange = () => this.listen(ctx.state !== 'running')
        // Permit audio on touch browsers that require a synchronous first source.
        const silent = ctx.createBufferSource()
        silent.buffer = ctx.createBuffer(1, 1, ctx.sampleRate)
        silent.connect(this.master)
        silent.start()
      } catch {
        return
      }
    }
    if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {})
    else this.listen(false)
    this.load()
  }

  configure(patch: Partial<AudioSettings>) {
    for (const key of ['master', 'music', 'sfx'] as const) {
      const value = patch[key]
      if (typeof value === 'number' && Number.isFinite(value)) this.settings[key] = bound(value)
    }
    if (typeof patch.muted === 'boolean') this.settings.muted = patch.muted
    this.applySettings()
    this.load()
  }

  pause(on: boolean) {
    if (this.paused === on) return
    this.paused = on
    this.applySettings()
  }

  private applySettings(immediate = false) {
    if (!this.ctx) return
    const { muted, master, music, sfx } = this.settings
    const now = this.ctx.currentTime
    const glide = (node: GainNode, value: number, duration: number) => {
      if (immediate) node.gain.value = value
      else node.gain.setTargetAtTime(value, now, duration)
    }
    glide(this.master, muted ? 0 : master, 0.012)
    glide(this.musicBus, music * (this.paused ? 0.28 : 1), 0.075)
    glide(this.action, this.paused ? 0 : 1, 0.018)
    glide(this.fx, sfx, 0.018)
  }

  private fetch(name: Asset) {
    const data = this.downloads.get(name)
    if (data) return data
    const controller = Object.hasOwn(loops, name) ? new AbortController() : undefined
    if (controller) this.scoreRequest = controller
    const request = fetch(asset(base + name + '.mp3'), { priority: 'low', signal: controller?.signal }).then(
      (response) => {
        if (!response.ok) throw new Error(String(response.status))
        return response.arrayBuffer()
      },
    )
    this.downloads.set(name, request)
    // Failure leaves gameplay intact. The next gesture or stage can retry.
    void request.catch(() => {
      if (this.downloads.get(name) === request) this.downloads.delete(name)
    })
    return request
  }

  private async decode(name: Asset) {
    const bytes = await this.fetch(name)
    this.downloads.delete(name)
    // Decode the one-shots while the stage is drawing. OfflineAudioContext
    // needs no output device or user activation. On an immediate first gesture
    // use the normal context if it's already available.
    const decoder = this.ctx ?? new OfflineAudioContext(2, 1, 44100)
    return decoder.decodeAudioData(bytes)
  }

  private load() {
    if (typeof window === 'undefined' || !window.AudioContext || this.settings.muted || !this.settings.master)
      return
    if (!this.bank && !this.loadingBank && this.settings.sfx && performance.now() >= this.bankRetry) {
      if (!this.ctx && !window.OfflineAudioContext) this.fetch('events')
      else {
        this.loadingBank = true
        void this.decode('events')
          .then((buffer) => {
            this.bank = buffer
            for (const [cue, event] of this.pending) {
              if (performance.now() - event.time < 170) this.play(cue, event.pan, event.intensity)
            }
          })
          .catch(() => {
            this.bankRetry = performance.now() + 1500
          })
          .finally(() => {
            this.loadingBank = false
            this.pending.clear()
          })
      }
    }
    // A co-op party can need multiple banks. Transfers and retries are independent.
    for (const [name, bank] of this.accents) {
      if (bank.buffer || bank.loading || !this.settings.sfx || performance.now() < bank.retry) continue
      if (!this.ctx && !window.OfflineAudioContext) this.fetch(name)
      else {
        bank.loading = true
        void this.decode(name)
          .then((buffer) => {
            bank.buffer = buffer
          })
          .catch(() => {
            bank.retry = performance.now() + 1500
          })
          .finally(() => {
            bank.loading = false
          })
      }
    }
    const track = this.desired
    if (track === 'none' || this.active?.track === track || !this.settings.music || this.loadingTrack) return
    if (performance.now() < this.musicRetry) return
    this.musicRetry = 0
    if (!this.ctx) {
      this.fetch(track)
      return
    }
    this.loadingTrack = track
    void this.decode(track)
      .then((buffer) => {
        if (this.desired !== track) return
        const ctx = this.ctx!
        const source = ctx.createBufferSource()
        source.loop = true
        // The encoder writes short circular handles on both sides of each loop.
        // Keeping those out of the active region avoids MP3 padding and seam pops.
        const [start, end] = loopPoints(buffer, track)
        source.buffer = buffer
        source.loopStart = start
        source.loopEnd = end
        const gain = ctx.createGain()
        const now = ctx.currentTime
        gain.gain.setValueAtTime(0, now)
        gain.gain.linearRampToValueAtTime(1, now + (this.active ? 0.65 : 0.22))
        source.connect(gain).connect(this.duck)
        source.start(now, source.loopStart)
        this.fadeOut()
        this.active = { track, source, gain }
      })
      .catch((error) => {
        if (this.desired === track && error?.name !== 'AbortError') this.musicRetry = performance.now() + 2500
      })
      .finally(() => {
        this.loadingTrack = undefined
        if (this.desired !== 'none' && this.active?.track !== this.desired) this.load()
      })
  }

  private fadeOut() {
    if (!this.active || !this.ctx) return
    const { source, gain } = this.active
    const now = this.ctx.currentTime
    const current = gain.gain.value
    gain.gain.cancelScheduledValues(now)
    gain.gain.setValueAtTime(current, now)
    gain.gain.linearRampToValueAtTime(0, now + 0.58)
    source.stop(now + 0.59)
    source.onended = () => gain.disconnect()
    this.active = undefined
  }

  music(track: Music) {
    if (track !== this.desired && this.desired !== 'none') {
      // Cancel an obsolete transfer immediately, e.g. when leaving an area
      // while its music is still downloading on a slow connection.
      this.scoreRequest?.abort()
      this.downloads.delete(this.desired)
      this.musicRetry = 0
    }
    this.desired = track
    if (track === 'none') this.fadeOut()
    this.load()
  }

  /** Optional prefetch on character selection, without delaying a room change. */
  prepare(style: VoiceStyle) {
    if (style === 'wind' || !Object.hasOwn(atlases, style)) return
    const bank = this.accents.get(style)
    if (bank?.buffer || bank?.loading) return
    if (!bank) this.accents.set(style, { retry: 0 })
    this.load()
  }

  /** Wind-ups, active frames, and contact are separate events, so even a
   * missed swing is audible and hit-stop cannot desynchronize a finisher. */
  combat(event: CombatEvent, pan = 0, style: VoiceStyle = 'wind') {
    const lion = style === 'thunder'
    const mage = style === 'astral'
    const voice = heroVoices[style] ?? windVoice
    const hero = event.kind === 'hero'
    switch (event.type) {
      case 'action':
        if (event.kind === 'hero') {
          switch (event.motion) {
            case 'jump':
            case 'dash':
            case 'rush':
            case 'spin':
            case 'wave':
            case 'ultimate':
              return this.play(voice[event.motion], pan)
            case 'slash1':
              return this.play(voice.swing, pan)
            case 'slash2':
              return this.play(lion ? 'lionCross' : voice.swing, pan)
            case 'aerial':
              return this.play(mage ? 'starGlide' : lion ? 'lionDive' : voice.swing, pan)
            case 'slash3':
              return this.play(voice.heavy, pan)
            case 'rise':
              return this.play(voice.launch, pan)
            case 'slam':
              return this.play(voice.skill, pan, 0.83)
          }
        } else if (event.motion === 'windup') {
          if (event.kind === 'caster') return this.play('magic', pan, 0.72)
          return this.play('danger', pan, event.kind === 'grunt' ? 0.44 : 0.91)
        }
        return
      case 'strike':
        if (event.kind === 'hero') {
          // Projectiles sound when released, whether or not they hit a target.
          const release = mage && releases[event.motion]
          if (release) return this.play(release, pan)
          if (event.motion === 'slam') return this.play(voice.slam, pan)
          if (event.motion === 'ultimate' && event.final) return this.play(voice.finish, pan)
          if (event.motion === 'spin' || event.motion === 'rush' || event.motion === 'ultimate') {
            const side = event.index % 2 ? -1 : 1
            let cue: Cue = voice.flurry
            if (event.motion === 'spin') {
              cue = mage ? 'starVortex' : lion ? 'lionWhirl' : cue
            } else if (event.motion === 'rush') {
              cue = mage ? 'starStep' : lion ? 'lionBeat' : cue
            } else if (mage && event.index === 0) {
              this.play('starPhoenix', pan, 0.84)
            }
            this.play(cue, pan + side * 0.19, event.final ? 0.9 : 0.68)
          }
        } else {
          switch (event.attack) {
            case 'slash':
              return this.play('swing', pan, 0.6)
            case 'bolt':
            case 'barrage':
              return this.play('projectile', pan)
            case 'charge':
              return this.play('rush', pan, 0.83)
            case 'cleave':
              return this.play('heavy', pan)
            case 'smash':
              return this.play('slam', pan, 0.86)
            case 'quake':
              return this.play('quake', pan, event.index === 0 ? 1 : 0.79)
          }
        }
        return
      case 'hit': {
        // In a duel, the hero ID in sourceId is the caster. A monster attack
        // uses the victim's voice instead. Keep the two reactions separate.
        const starDuel = mage && (event.sourceId === 0 || event.sourceId === -1)
        if (hero && !starDuel) return this.play(mage ? 'starHurt' : lion ? 'lionHurt' : 'hurt', pan)
        // The first contact owns the main impact. The return strokes jump to
        // different foes in the same simulation tick, each with its own pan.
        if (lion && event.arc === 2) return this.play('lionArc2', pan, 0.91)
        if (lion && event.arc === 3) return this.play('lionArc3', pan, 0.85)
        const rapid = event.move === 'spin' || event.move === 'rush' || event.move === 'ultimate'
        const kick = lion && (event.move === 'spin' || event.move === 'slash3' || event.move === 'aerial')
        const nova =
          mage &&
          (event.move === 'slash3' || event.move === 'rise' || event.move === 'wave' || event.move === 'slam')
        const impact = nova ? 'starNova' : kick ? 'lionBoot' : voice.hit
        const cue = event.crit ? voice.crit : event.armor ? voice.armor : impact
        this.play(cue, pan, event.kill || rapid ? 0.76 : 1)
        if (mage && event.reflux) this.play('reflux', pan)
        const charge = lion && event.charge && charges[event.charge - 1]
        if (charge) this.play(charge, pan, event.charge === 3 ? 1.08 : 0.88)
        if (!hero && !event.kill && !rapid && event.combo % 3 === 0) this.play('enemyHit', pan, 0.46)
        return
      }
      case 'death':
        if (!hero) this.play(event.kind === 'boss' ? 'bossDown' : 'enemyDown', pan)
        return
      case 'land':
        return this.play(
          hero && mage ? 'starLand' : hero && lion ? 'lionLand' : 'land',
          pan,
          hero ? 0.93 : 0.59,
        )
      case 'phase':
        return this.play('boss', pan)
      case 'perfect':
        return this.play(voice.parry, pan)
      case 'denied':
        return this.play('error', pan, 0.69)
    }
  }

  /** Cue pan spans -1 (left) to 1 (right). Intensity 1 is the normal mix. */
  play(cue: Cue, pan = 0, intensity = 1): void {
    const ctx = this.ctx
    const ui = inMenus.has(cue)
    if (this.musicRetry && performance.now() >= this.musicRetry) this.load()
    if (
      !ctx ||
      document.hidden ||
      (!ui && this.paused) ||
      this.settings.muted ||
      !this.settings.master ||
      !this.settings.sfx ||
      !(intensity > 0)
    )
      return
    let bank = this.bank
    let mix: keyof typeof cues
    if (isVoiced(cue)) {
      const style = bankFor[cue]
      bank = this.accents.get(style)?.buffer
      if (!bank) {
        // Provide immediate feedback while a voice downloads. Never replay a
        // late shatter or thunderclap over the following attack.
        this.prepare(style)
        return this.play(equivalent[cue], pan, intensity)
      }
      mix = cue === 'freeze' || cue === 'thunder' || cue === 'reflux' ? cue : equivalent[cue]
    } else {
      mix = cue
    }
    if (!bank) {
      this.pending.set(cue, { time: performance.now(), pan, intensity })
      if (!this.loadingBank) this.load()
      return
    }

    const [volume, semitones, guard, sidechain] = cues[mix]
    const now = ctx.currentTime
    const previous = this.last.get(cue)
    if (previous && (now - previous.time) * 1e3 < guard) return
    if (this.voices >= 24 && !ui && sidechain < 0.18) return

    const variants = takes[cue]
    // A different take when possible, also slightly retuned each time.
    const index =
      previous && variants.length > 1
        ? (previous.variant + 1 + Math.floor(Math.random() * (variants.length - 1))) % variants.length
        : Math.floor(Math.random() * variants.length)
    const [offset, duration] = variants[index]
    this.last.set(cue, { time: now, variant: index })

    const source = ctx.createBufferSource()
    source.buffer = bank
    const pitch = 2 ** (((Math.random() * 2 - 1) * semitones) / 12)
    source.playbackRate.value = pitch
    const gain = ctx.createGain()
    gain.gain.value = volume * bound(intensity, 0, 1.55) * (1 - Math.random() * 0.06)
    source.connect(gain)
    const target = ui ? this.fx : this.action
    if (Math.abs(pan) > 0.02 && ctx.createStereoPanner) {
      const panner = ctx.createStereoPanner()
      panner.pan.value = bound(pan, -1, 1) * 0.8
      gain.connect(panner).connect(target)
    } else gain.connect(target)

    this.voices++
    source.onended = () => {
      this.voices--
    }
    source.start(now, offset, duration)
    // Pull the score back briefly for impacts, preserving room for fanfares.
    if (sidechain > 0 && (now > this.duckUntil || sidechain >= this.duckBy)) {
      const hold = sidechain > 0.5 ? duration * 0.76 : sidechain >= 0.3 ? 0.46 : 0.068
      this.duckBy = sidechain
      this.duckUntil = now + hold
      const param = this.duck.gain
      param.cancelScheduledValues(now)
      param.setTargetAtTime(1 - sidechain, now, 0.012)
      param.setTargetAtTime(1, this.duckUntil, sidechain > 0.3 ? 0.36 : 0.09)
    }
  }
}

export const sound = new GameAudio()
