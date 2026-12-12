import type { Combat, CombatEvent, HeroStyle, Skill } from '../combat'

export type DrillStep = Skill | 'slash1' | 'slash2' | 'slash3'
export type Course = { title: string; steps: DrillStep[] }
const basic: Course = { title: '普攻三连', steps: ['slash1', 'slash2', 'slash3'] }
const lessons: Record<HeroStyle, Course[]> = {
  wind: [
    basic,
    { title: '疾风挑空', steps: ['rush', 'spin', 'rise'] },
    { title: '烬天剑舞', steps: ['wave', 'rush', 'rise', 'spin', 'ultimate'] },
  ],
  frost: [
    basic,
    { title: '破冰突袭', steps: ['rush', 'rise', 'slam'] },
    { title: '冰月连舞', steps: ['wave', 'rush', 'spin', 'slam', 'ultimate'] },
  ],
  thunder: [
    basic,
    { title: '聚雷崩拳', steps: ['rush', 'spin', 'slam'] },
    { title: '雷狮追击', steps: ['rush', 'spin', 'rise', 'slam', 'ultimate'] },
  ],
  astral: [
    basic,
    { title: '星火追击', steps: ['rise', 'slam', 'wave'] },
    { title: '凤舞流星', steps: ['wave', 'rush', 'spin', 'rise', 'ultimate'] },
  ],
}

/** Optional local training. Read only combat outcomes, never inject inputs.
 * Repeated pulses from a single skill fill only one step of a sequence. */
export class Coach {
  index = -1
  progress = 0
  failed = false
  private courses: Course[]
  constructor(style: HeroStyle) {
    this.courses = lessons[style]
  }
  get lesson(): Course | undefined {
    return this.courses[this.index]
  }
  get count() {
    return this.courses.length
  }
  get complete() {
    return this.progress === this.lesson?.steps.length
  }
  next() {
    this.index = this.index + 1 === this.count ? -1 : this.index + 1
    this.reset()
  }
  reset() {
    this.progress = 0
    this.failed = false
  }
  canAct(c: Combat) {
    if (!this.lesson || this.complete || this.failed) return false
    if (!this.index) return true
    const next = this.lesson.steps[this.progress] as Skill
    return (
      c.hero.motion === 'idle' &&
      c.partner?.motion === 'idle' &&
      !c.partner.invulnerable &&
      !c.hero.cooldowns[next]
    )
  }
  observe(events: readonly CombatEvent[], c: Combat) {
    const path = this.lesson?.steps
    if (!path || this.complete || this.failed) return
    for (const e of events) {
      if (e.type !== 'hit' || e.sourceId !== 0) continue
      if (this.progress && e.combo === 1) {
        this.failed = true
        return
      }
      if (path[this.progress] === e.move) {
        this.progress++
        if (this.complete) return
      } else if (path[this.progress - 1] !== e.move) this.failed = true
    }
    if (this.progress !== 0 && !c.duelCombos[0]) this.failed = true
    // A whiff can start the cooldown without moving the hit counter.
    // Wait for projectiles to finish travelling before reporting it.
    if (
      this.index > 0 &&
      c.hero.motion === 'idle' &&
      !c.projectiles.some((p) => p.sourceId === 0) &&
      c.hero.cooldowns[path[this.progress] as Skill] > 0
    )
      this.failed = true
  }
}
