import type Phaser from 'phaser'
import { asset } from '../util/asset'
import { icon, place, type Place } from './content'
import type { Session } from './session'

const baseEffects = ['portal', 'arc', 'bolt', 'cross', 'eruption', 'flame', 'impact', 'slash', 'tornado']
const frostEffects = ['fcross', 'flake', 'frostslash', 'frush', 'fslam', 'fspin', 'fwave', 'shard']
const thunderEffects = ['tpunch', 'tkick', 'tbolt', 'trise', 'trush', 'tspin', 'tslam', 'twave', 'tultimate']
const astralEffects = [
  'mshot',
  'mviolet',
  'mbig',
  'mrise',
  'mrush',
  'mspin',
  'mslam',
  'mwave',
  'multimate',
  'multimate2',
  'multimate3',
  'mcircle',
]
const texturePath = (name: string) => './art/' + name + '/' + name
const crowd = ['smith', 'merchant']

/** Open only the texture atlases used in this battle. The next backdrop can be
 * put in the browser cache without allocating a second WebGL texture. */
export class Resources {
  private previous?: Place
  private warmed = new Set<string>()
  private recentAtlases = new Set<string>()
  constructor(
    private scene: Phaser.Scene,
    private session: Session,
  ) {
    this.limitAtlases()
  }
  private atlases() {
    const names = new Set<string>(
      this.session.combat.heroes.map((a) => (a.style === 'wind' ? 'hero' : a.style)),
    )
    if (!this.session.town && !this.session.duel) names.add(this.session.realm === 'sea' ? 'tide' : 'foes')
    return names
  }
  /** A decoded combat sheet may use 40 MiB. Reuse three at most, enough for
   * either party plus the current foes, or one fighter plus both tower realms.
   * Call after detaching old sprites, before allocations for the next room. */
  limitAtlases() {
    for (const key of this.atlases()) {
      this.recentAtlases.delete(key)
      this.recentAtlases.add(key)
    }
    while (this.recentAtlases.size > 3) {
      const oldest = this.recentAtlases.values().next().value!
      this.recentAtlases.delete(oldest)
      if (this.scene.textures.exists(oldest)) this.scene.textures.remove(oldest)
      const stride = 'stride-' + oldest
      if (this.scene.textures.exists(stride)) this.scene.textures.remove(stride)
    }
  }
  private effects() {
    const cold = this.session.realm === 'sea' || this.session.combat.heroes.some((a) => a.style === 'frost')
    const storm = this.session.combat.heroes.some((a) => a.style === 'thunder')
    const magic = this.session.combat.heroes.some((a) => a.style === 'astral')
    return [
      ...baseEffects,
      ...(cold ? frostEffects : []),
      ...(storm ? thunderEffects : []),
      ...(magic ? astralEffects : []),
    ]
  }
  missing() {
    return [this.session.place.id, 'gold', ...crowd, ...this.atlases(), ...this.effects()].filter(
      (k) => !this.scene.textures.exists(k),
    )
  }
  enqueue() {
    const scene = this.scene
    const atlases = this.atlases()
    for (const key of this.missing()) {
      if (key === this.session.place.id) scene.load.image(key, place(key))
      else if (key === 'gold') scene.load.image(key, icon(key))
      else if (crowd.includes(key))
        scene.load.spritesheet(key, asset('./art/places/' + key + '.webp'), {
          frameWidth: 384,
          frameHeight: 384,
        })
      else if (atlases.has(key)) {
        const path = texturePath(key)
        scene.load.atlas(key, asset(path + '.png'), asset(path + '.json'))
      } else scene.load.image(key, asset('./art/vfx/' + key + '.webp'))
    }
  }
  entered() {
    const s = this.session
    if (this.previous && this.previous !== s.place.id) this.scene.textures.remove(this.previous)
    this.previous = s.place.id
    const next = s.town ? s.route[s.area] : s.route[s.area + 1]
    if (s.duel || !next || location.protocol === 'file:') return
    const net = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } })
      .connection
    if (net?.saveData || net?.effectiveType?.includes('2g')) return
    const warm = (path: string) => {
      if (path.startsWith('blob:') || this.warmed.has(path)) return
      this.warmed.add(path)
      const hint = document.createElement('link')
      hint.rel = 'prefetch'
      hint.href = path
      hint.as = 'image'
      document.head.append(hint)
    }
    warm(place(next.id))
    if (s.trial && s.area === 1) warm(asset(texturePath('tide') + '.png'))
  }
}
