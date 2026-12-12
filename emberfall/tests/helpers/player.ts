import { skillsFor, type Combat, type Foe, type Input, type Skill } from '../../src/combat'

/** A headless player using only the same movement and action buttons as the UI. */
export function play(room: Combat, h = room.hero): Partial<Input> {
  if (!h.hp) return {}
  const score = (f: Foe) => Math.abs(f.x - h.x) + Math.abs(f.y - h.y) * 1.6
  const target = room.foes.filter((f) => f.hp).sort((a, b) => score(a) - score(b))[0]
  if (!target) return {}
  const dx = target.x - h.x
  const dy = target.y - h.y
  const x = Math.abs(dx) > 106 ? Math.sign(dx) : 0
  const y = Math.abs(dy) > 34 ? Math.sign(dy) : 0
  const input: Partial<Input> = { x, y, attack: Math.abs(dx) < 197 && Math.abs(dy) < 61 }
  const incoming = room.telegraphs.some((warning) => {
    if (warning.remaining > 8 || warning.attack === 'bolt' || warning.attack === 'barrage') return false
    if (Math.abs(warning.y - h.y) > warning.ry) return false
    if (warning.shape === 'ellipse') return Math.abs(warning.x - h.x) <= warning.rx
    return h.x >= Math.min(warning.x, warning.x2) && h.x <= Math.max(warning.x, warning.x2)
  })
  const shot = room.projectiles.some(
    (p) => p.sourceId > 0 && Math.abs(p.y - h.y) < 30 && (h.x - p.x) * p.dir > 0 && (h.x - p.x) * p.dir < 88,
  )
  if ((incoming || shot) && !h.dashCooldown) return { x: Math.sign(dx), dash: true }

  if (!['idle', 'run', 'jump'].includes(h.motion) && h.progress < 0.78) return input
  const close = Math.abs(dx) < 185 && Math.abs(dy) < 66
  const can = (skill: Skill) => !h.cooldowns[skill] && h.mp >= skillsFor(h.style)[skill].mp
  if (h.rage >= 100 && can('ultimate') && Math.abs(dx) < 456) input.ultimate = true
  else if (can('spin') && close) input.spin = true
  else if (can('slam') && Math.abs(dx) < 323) input.slam = true
  else if (can('wave') && Math.abs(dx) < 865 && Math.abs(dy) < 79) input.wave = true
  else if (can('rush') && !close && Math.abs(dx) < 444) input.rush = true
  else if (can('rise') && close) input.rise = true
  return input
}
