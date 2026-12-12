import Phaser from 'phaser'
import type { Hero, HeroStyle, Foe, Projectile } from '../combat'
import { ASTRAL_MUZZLES, FOE_INFO, HERO_MOTIONS } from '../combat'
import type { Session } from '../game/session'
import { clamp } from '../util/math'
import { heroPose } from './hero'
import { frostPose } from './frost'
import { thunderPose } from './thunder'
import { astralPose } from './astral'
import { foePose } from './foes'
import { tidePose } from './tide'
import { Runner } from './run/runner'

type Image = Phaser.GameObjects.Image
type Actor = {
  shade: Image
  sprite: Image
  flash: Image
  aura?: Image
  ice?: Image
  runner?: Runner
  hit: number
  hitColor: number
  shock: number
}
const ADD = Phaser.BlendModes.ADD
// Draw each spell around its visible core. The long tail is decorative.
const shots = {
  slash1: ['mshot', 0.79, 157, 60],
  slash2: ['mviolet', 0.8, 174, 65],
  slash3: ['mbig', 0.75, 226, 106],
  aerial: ['mshot', 0.79, 183, 69],
  wave: ['mwave', 0.83, 382, 167],
} as const
const SHADOW = { hero: 194, grunt: 143, brute: 186, caster: 120, boss: 267 }
const HERO_POSE = { wind: heroPose, frost: frostPose, thunder: thunderPose, astral: astralPose }

// Leading glove, in world pixels relative to each frame's foot pivot.
const gloves: Record<string, [number, number]> = {
  idle0: [51, 135],
  idle1: [48, 143],
  idle2: [47, 150],
  idle3: [51, 138],
  idle4: [48, 132],
  idle5: [48, 132],
  breathe0: [52, 131],
  breathe1: [47, 144],
  breathe2: [48, 150],
  breathe3: [51, 135],
  breathe4: [48, 129],
  breathe5: [47, 127],
  run0: [88, 110],
  run1: [53, 95],
  run3: [95, 130],
  run4: [44, 90],
  run5: [95, 130],
  step0: [79, 110],
  step1: [71, 103],
  step2: [62, 92],
  step3: [86, 115],
  step4: [74, 114],
  step5: [56, 90],
  stride0: [74, 121],
  stride1: [62, 123],
  stride2: [74, 130],
  stride3: [72, 127],
  stride4: [61, 125],
  stride5: [62, 115],
  jump0: [54, 60],
  jump1: [65, 144],
  jump2: [62, 163],
  jump3: [73, 126],
  jump4: [68, 111],
  jump5: [13, 34],
  dash0: [74, 28],
  dash1: [-37, 96],
  dash2: [-15, 96],
  dash3: [98, 68],
  dash4: [143, 104],
  dash5: [133, 91],
  lunge0: [77, 70],
  lunge1: [115, 76],
  lunge2: [98, 82],
  lunge3: [103, 109],
  lunge4: [110, 59],
  lunge5: [40, 24],
  jab0: [52, 123],
  jab1: [51, 119],
  jab2: [82, 127],
  jab3: [120, 128],
  jab4: [115, 119],
  jab5: [58, 120],
  cross0: [69, 117],
  cross1: [-18, 139],
  cross2: [86, 126],
  cross3: [130, 132],
  cross4: [122, 111],
  cross5: [57, 100],
  kick0: [50, 124],
  kick1: [71, 129],
  kick2: [40, 157],
  kick3: [31, 161],
  kick4: [51, 159],
  kick5: [45, 156],
  spin0: [69, 144],
  spin1: [38, 157],
  spin2: [51, 146],
  spin3: [80, 140],
  spin4: [-30, 160],
  spin5: [66, 145],
  sweep0: [52, 147],
  sweep1: [47, 143],
  sweep2: [47, 145],
  sweep3: [-47, 161],
  sweep4: [-24, 155],
  sweep5: [59, 148],
  dive0: [51, 119],
  dive1: [53, 142],
  dive2: [22, 118],
  dive3: [-74, 137],
  dive4: [47, 121],
  dive5: [13, 29],
  rise0: [-10, 31],
  rise1: [64, 85],
  rise2: [99, 190],
  rise3: [34, 252],
  rise4: [22, 252],
  rise5: [50, 152],
  crash0: [70, 93],
  crash1: [31, 190],
  crash2: [-1, 203],
  crash3: [82, 76],
  crash4: [92, 20],
  crash5: [57, 25],
  palm0: [5, 114],
  palm1: [-12, 85],
  palm2: [0, 104],
  palm3: [79, 121],
  palm4: [94, 123],
  palm5: [77, 120],
  fall0: [-30, 82],
  fall1: [34, 124],
  fall2: [-8, 133],
  fall3: [-35, 73],
  fall4: [-27, 11],
  fall5: [56, 92],
  roar0: [19, 90],
  roar1: [60, 100],
  roar2: [76, 119],
  roar3: [125, 122],
  roar4: [145, 114],
  roar5: [45, 104],
} satisfies Record<ReturnType<typeof thunderPose>['frame'], [number, number]>

export const headHeight = (actor: Hero | Foe) => (actor.kind === 'hero' ? 201 : FOE_INFO[actor.kind].height)

export class Actors {
  bodyRatio = 1
  private actors = new Map<number, Actor>()
  private shots = new Map<number, Image>()
  private marker: Image
  constructor(
    private scene: Phaser.Scene,
    private session: Session,
  ) {
    this.marker = scene.add.image(0, 0, 'pointer').setDepth(1030).setDisplaySize(21, 13)
  }
  get(id: number) {
    return this.actors.get(id)?.sprite
  }
  getShot(id: number) {
    return this.shots.get(id)
  }
  step(h: Hero, tick: number) {
    return this.actors.get(h.id)?.runner?.gait.advance(h, tick, this.bodyRatio)
  }
  glove(h: Hero) {
    const hand = this.actors.get(h.id)?.runner?.hand
    if (hand && (h.motion === 'run' || h.motion === 'idle')) return hand
    const frame = this.get(h.id)?.frame.name ?? 'idle0'
    const [x, y] = gloves[frame] ?? gloves.idle0
    const aspect = this.bodyRatio
    return { x: h.x + h.dir * x * aspect, y: h.y - h.z - y / aspect }
  }
  impact(id: number, critical = false, style?: HeroStyle, chain = false) {
    const actor = this.actors.get(id)
    if (!actor) return
    actor.hit = chain ? 10 : critical ? 8 : 5
    actor.hitColor =
      id <= 0
        ? 0xff8c85
        : style === 'frost'
          ? 0x97efff
          : style === 'thunder'
            ? 0xffdc70
            : style === 'astral'
              ? 0xffbaaf
              : 0xffffff
    if (chain) actor.shock = 11
  }
  reset() {
    for (const a of this.actors.values()) this.remove(a)
    this.actors.clear()
    for (const shot of this.shots.values()) shot.destroy()
    this.shots.clear()
    this.marker.setVisible(false)
  }
  private remove(a: Actor) {
    a.shade.destroy()
    a.sprite.destroy()
    a.flash.destroy()
    a.aura?.destroy()
    a.ice?.destroy()
    a.runner?.destroy()
  }
  private add(a: Hero | Foe, key: string, frame: string): Actor {
    const actor: Actor = {
      shade: this.scene.add.image(0, 0, 'shade').setDepth(-40),
      sprite: this.scene.add.image(0, 0, key, frame),
      flash: this.scene.add.image(0, 0, key, frame).setBlendMode(ADD),
      hit: 0,
      hitColor: 0xffffff,
      shock: 0,
    }
    if (a.kind === 'hero') actor.runner = new Runner(this.scene, a, this.session.combat.tick)
    this.actors.set(a.id, actor)
    return actor
  }
  private body(a: Hero | Foe, t: number, delta: number) {
    const hero = a.kind === 'hero',
      sea = this.session.realm === 'sea'
    // A held direction can still be clamped by a wall. The rig only shows
    // while there is travel or a short settling motion; otherwise use guard.
    const running = hero && a.motion === 'run'
    const idle = running || (a.motion === 'idle' && this.session.phase === 'ready')
    const progress = idle ? (t % HERO_MOTIONS.idle) / (HERO_MOTIONS.idle - 1) : a.progress
    const pose = hero
      ? HERO_POSE[a.style](running ? 'idle' : a.motion, progress, t)
      : sea
        ? tidePose(a.kind, a.motion, a.progress, t + a.id * 19, a.attack, a.empowered)
        : foePose(a.kind, a.motion, a.progress, t + a.id * 19, a.attack)
    const actor = this.actors.get(a.id) ?? this.add(a, pose.key, pose.frame)
    const { sprite, shade, flash, runner } = actor
    const moving = hero && runner && runner.gait.weight > 0 && (running || a.motion === 'idle')
    // A discharge jolts the drawing only. Feet, shadows and collision stay in place.
    const jolt =
      actor.shock && this.session.profile.settings.shake && !hero && !a.frozen
        ? Math.round(Math.sin(actor.shock * 2.36) * actor.shock * 0.47)
        : 0
    const x = Math.round(a.x),
      y = Math.round(a.y - a.z),
      flip = hero ? a.dir === -1 : a.dir === 1
    const k = pose.scale * (flip ? -1 : 1)
    const local = hero && a.id === this.session.player.id
    // Same-lane ties draw the locally controlled fighter above the partner.
    const depth = Math.round(a.y) + (local ? 0.75 : hero ? 0.55 : 0.1)
    const dying = a.motion === 'dead',
      frozen = !hero && a.frozen > 0
    let alpha = 1
    if (dying && !hero) alpha = clamp((1 - a.progress) * 2.5)
    else if (dying && this.session.combat.heroes.length > 1) alpha = 1 - a.progress * 0.48
    const airborne = clamp(a.z / 300)
    const facing = (image: Image) => {
      if (image.texture.key !== pose.key || image.frame.name !== pose.frame)
        image.setTexture(pose.key, pose.frame)
      image
        .setOrigin(pose.originX, pose.originY)
        .setScale(k * this.bodyRatio, pose.scale / this.bodyRatio)
        .setPosition(x + jolt, y)
    }
    facing(sprite)
    sprite.setDepth(depth).setAlpha(alpha).setVisible(!moving)
    shade
      .setPosition(x, a.y - 1)
      .setDisplaySize(SHADOW[a.kind] * (1 - 0.3 * airborne), hero ? 32 : a.kind === 'boss' ? 49 : 27)
      .setAlpha((hero ? 0.82 : 0.76) * alpha * (1 - airborne * 0.64))

    if (frozen) {
      sprite.setTint(0xa5e6ff, 0x91d8ff, 0x579eff, 0x73ceff)
      const h = headHeight(a)
      const crystal = (actor.ice ??= this.scene.add.image(0, 0, 'fslam').setOrigin(0.5, 0.89))
      crystal
        .setVisible(true)
        .setDepth(depth + 0.03)
        .setPosition(x, y)
        .setDisplaySize(h * this.bodyRatio, (h * 0.64) / this.bodyRatio)
        .setAlpha(0.89 * clamp(a.frozen / 5))
    } else {
      if (sprite.isTinted) sprite.clearTint()
      actor.ice?.setVisible(false)
    }

    if (hero && a.style === 'astral') {
      const fade = moving ? 1 - runner.gait.weight : 1
      if ((a.motion === 'idle' || running) && fade > 0 && a.hp > 0) {
        const weapon = this.session.profile.active('weapon')
        const tier = this.session.trial || this.session.duel ? 2 : weapon.tier
        const plus = this.session.trial || this.session.duel ? 0 : weapon.plus
        const focus = (actor.aura ??= this.scene.add.image(x, y, 'focus-' + tier))
        const size = 36 + tier * 1.6 + plus * 0.66
        const bob = 6 * Math.cos(progress * Math.PI * 2) + 2 * Math.sin(t * 0.13)
        if (focus.texture.key !== 'focus-' + tier) focus.setTexture('focus-' + tier)
        focus
          .setVisible(true)
          .setDepth(depth + 0.02)
          .setAlpha(fade)
          .setPosition(
            x + (moving ? runner.gait.facing : a.dir) * 32 * this.bodyRatio,
            y - (173 - bob) / this.bodyRatio,
          )
          .setDisplaySize(size * this.bodyRatio, size / this.bodyRatio)
          .setRotation(0.29 * Math.sin(t * 0.047))
      } else actor.aura?.setVisible(false)
    }

    if (a.kind === 'boss' && a.phase === 2) {
      const aura = (actor.aura ??= this.scene.add.image(0, 0, 'corona').setBlendMode(ADD))
      aura
        .setPosition(x, y - 129 / this.bodyRatio)
        .setDepth(depth - 0.1)
        .setDisplaySize(484 * this.bodyRatio, 400 / this.bodyRatio)
        .setTint(sea ? 0x3bd4ff : 0xff5010)
        .setAlpha(alpha * (0.46 + 0.08 * Math.sin(t * 0.12)))
    }

    const wind = a.motion === 'windup' && !frozen
    const flashes = this.session.profile.settings.flashes
    const hit = actor.hit > 0 && flashes
    const glowing = !dying && (hit || frozen || wind || a.invulnerable > 0)
    flash.setVisible(glowing)
    if (glowing) {
      facing(flash)
      const guard = a.motion === 'ultimate' ? 0.14 : flashes ? 0.3 + 0.13 * Math.sin(t * 0.22) : 0.16
      const amount = hit
        ? Math.min(frozen ? 0.46 : 0.68, actor.hit * 0.17)
        : frozen
          ? 0.33
          : wind
            ? 0.15 + 0.38 * a.progress
            : guard
      const color = hit
        ? actor.hitColor
        : frozen
          ? 0x7feaff
          : wind
            ? 0xff562b
            : hero && a.style === 'thunder'
              ? 0xffce53
              : hero && a.style === 'astral'
                ? 0xff8dc6
                : 0x58ccff
      flash
        .setDepth(depth + 0.01)
        .setAlpha(amount)
        .setTintFill(color)
    }
    if (moving) runner.show(a, depth, this.bodyRatio, flash)
    else runner?.hide()
    actor.hit = Math.max(0, actor.hit - delta)
    actor.shock = Math.max(0, actor.shock - delta)
    if (local) {
      const { phase, age, combat } = this.session
      const lift =
        a.style === 'thunder' && a.motion === 'rise'
          ? 62 * clamp((a.progress - 0.19) * 9) * clamp((0.72 - a.progress) * 8)
          : 0
      this.marker
        .setPosition(
          x,
          y - ((a.style === 'astral' ? 253 : 224) + lift) / this.bodyRatio + Math.sin(t * 0.085) * 4,
        )
        .setVisible(
          !dying &&
            (phase === 'ready' ||
              (phase === 'combat' && (combat.heroes.length > 1 || (a.motion === 'idle' && age < 155)))),
        )
    }
  }
  private projectile(a: Projectile, clock: number) {
    if ((a.kind === 'star' || a.kind === 'comet') && a.move) {
      const [texture, core, w, h] = shots[a.move],
        hand = ASTRAL_MUZZLES[a.move]
      let img = this.shots.get(a.id)
      if (!img) {
        img = this.scene.add.image(0, 0, texture).setDepth(855)
        this.shots.set(a.id, img)
      }
      const d = a.dir,
        aspect = this.bodyRatio
      const start = clamp(1 - a.progress * 6)
      const x = a.x + d * hand.x * (aspect - 1) * start
      const y = a.y - a.z - hand.z * (1 / aspect - 1) * start
      const tilt = d * Math.atan2(a.vy - (a.vz ?? 0), Math.abs(a.vx))
      img
        .setPosition(x, y)
        .setFlipX(d < 0)
        .setOrigin(d < 0 ? 1 - core : core, 0.5)
        .setRotation(tilt)
        .setDisplaySize(
          w * (1 - 0.59 * start),
          (h * (1 - 0.24 * start + 0.039 * Math.cos(clock * 0.62))) / aspect,
        )
      return
    }
    const wave = a.kind === 'wave',
      ground = a.kind === 'quake'
    const ice = this.session.realm === 'sea' && !wave && !ground
    let image = this.shots.get(a.id)
    if (!image) {
      const style = wave ? this.session.combat.heroes.find((h) => h.id === a.sourceId)?.style : undefined
      const texture = wave
        ? style === 'thunder'
          ? 'twave'
          : style === 'frost'
            ? 'fwave'
            : 'arc'
        : ground
          ? 'eruption'
          : ice
            ? 'shard'
            : 'bolt'
      image = this.scene.add.image(0, 0, texture)
      if (texture === 'twave') image.setOrigin(a.dir === 1 ? 0.8 : 0.2, 0.5)
      else if (wave) image.setDisplaySize(style === 'frost' ? 188 : 160, 221)
      else if (ground) image.setDisplaySize(164, 119).setOrigin(0.5, 0.87).setTint(0xff8055)
      else if (ice)
        image
          .setDisplaySize(a.kind === 'barrage' ? 44 : 38, a.kind === 'barrage' ? 132 : 112)
          .setOrigin(0.5, 0.75)
      else image.setDisplaySize(a.kind === 'barrage' ? 151 : 129, 72)
      this.shots.set(a.id, image)
    }
    image.setPosition(a.x, a.y - a.z + (ground ? 0 : Math.sin(clock * 0.3) * 2)).setDepth(855)
    if (ice) {
      // The native icicle points down. Put its leading facets at the collision point.
      image.setRotation(Math.atan2(a.vy, a.vx) - Math.PI * 0.5)
    } else {
      const flip = a.dir === -1
      image.setFlipX(flip)
      if (image.texture.key === 'twave') {
        // Start at the open palm, then extend the trail behind the moving head.
        const lead = 108 * this.bodyRatio * clamp(1 - a.progress * 7)
        const width = clamp((a.progress * 1030 + lead - 42) * 1.24, 93, 340)
        const lift = 83 + (120 / this.bodyRatio - 83) * clamp(1 - a.progress * 3.2)
        image
          .setDisplaySize(width, (88 + width * 0.22 + 5 * Math.sin(clock * 0.47)) / this.bodyRatio)
          .setPosition(a.x + lead * a.dir, a.y - lift)
      }
      if (!wave && !ground)
        image.setOrigin(flip ? 0.23 : 0.77, 0.52).setRotation(Math.atan2(a.vy, a.vx) - (flip ? Math.PI : 0))
    }
  }
  update(delta: number) {
    const { combat: c, clock } = this.session
    const tick = this.session.phase === 'ready' ? clock : c.tick
    for (const h of c.heroes) this.body(h, tick, delta)
    for (const foe of c.foes) this.body(foe, tick, delta)
    for (const [id, actor] of this.actors)
      if (id > 0 && !c.foes.some((f) => f.id === id)) {
        this.remove(actor)
        this.actors.delete(id)
      }
    for (const shot of c.projectiles) this.projectile(shot, tick)
    for (const [id, shot] of this.shots)
      if (!c.projectiles.some((p) => p.id === id)) {
        shot.destroy()
        this.shots.delete(id)
      }
  }
}
