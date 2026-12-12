import { arenaOverlay, arenaStatus } from './duel'
import { art, sceneBackdrop } from './window-parts'
import { towerStatus } from './tower'
import { TRIAL_LEVEL, TRIAL_SUPPLY_CD } from '../party/trial'
import { teamOverlay, teamStatus } from './team'
import { dashCooldownFor, skillsFor, type Button, type Foe, type Skill } from '../combat'
import { headHeight } from '../art/actors'
import { residents } from '../art/environment'
import {
  resourceName,
  EXIT_X,
  EXIT_Y,
  foeNames,
  goldLabel,
  HEROES,
  heroArt,
  rankCode,
  SKILL_IDS,
  skillText,
  skillIcon,
} from '../game/content'
import type { Bind, Controls } from '../game/input'
import { POTION_TICKS, type GameEvent, type Session } from '../game/session'
import type { Layout } from '../game/layout'
import {
  gearIcon,
  gearName,
  gearScore,
  levelCost,
  MAX_LEVEL,
  POTIONS,
  type Potion,
} from '../progression/equipment'
import { clamp } from '../util/math'
import { svg, wings } from './svg'

export type Command =
  Bind | 'sound' | 'fullscreen' | 'shop' | 'forge' | 'town' | 'resume' | 'settings' | 'next' | 'boons'
const quick: Record<string, string> = {
  bag: '背包',
  skills: '技能',
  map: '地图',
  quests: '委托',
  party: '组队',
  arena: '竞技',
}
const base: Record<string, string> = { attack: '普攻', jump: '跳跃', dash: '闪避' }
const $ = (id: string) => document.getElementById(id)!
const txt = (id: string, value: string | number) => {
  const el = $(id),
    s = String(value)
  if (el && el.textContent !== s) el.textContent = s
}
const percentage = (p: number) => Number((100 * clamp(p)).toFixed(2)) + '%'
const bar = (id: string, p: number) => {
  const el = $(id)
  if (el) el.style.width = percentage(p)
}
const jewel = '<span class="jewel"></span>'
const button = (id: string, label: string, path: string) =>
  '<button class="mini metal" aria-label="' +
  label +
  '" title="' +
  label +
  '" id="' +
  id +
  '-toggle" data-action="' +
  id +
  '">' +
  svg(path) +
  '</button>'
const placeAt = (element: HTMLElement, x: number, y: number, aboveActions = false) => {
  const bottom = Math.round(y) + 'px'
  const anchor = aboveActions ? `min(${bottom}, var(--uiH) - var(--actions-height) - 18px)` : bottom
  element.style.transform = `translate3d(${Math.round(x)}px,${anchor},0) translate(-50%,-100%)`
}
export class Hud {
  readonly root = $('hud')
  newGear = false
  private skillButtons = new Map<Skill | Potion | 'dash', HTMLElement>()
  private names = new Map<number, HTMLDivElement>()
  private scroll = 0
  private sx = 1
  private sy = 1
  private lastCombo = 0
  private lastArea = ''
  private lastRevision = -1
  private renderedStyle = ''
  private inTeam = false
  private inDuel = false
  private inTower = false
  private lastFrame = -1
  private lastMode = ''
  private announceTimer?: number
  private layout: Layout
  constructor(
    readonly session: Session,
    readonly input: Controls,
    layout: Layout,
    send: (command: Command) => void,
  ) {
    this.layout = layout
    this.build()
    document.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse' && !this.root.inert) this.root.classList.add('can-hover')
    })
    this.root.addEventListener('click', (e) => {
      const follow = (e.target as Element).closest<HTMLButtonElement>('[data-foe]')
      if (follow) {
        this.input.pursue(Number(follow.dataset.foe))
        follow.blur()
        return
      }
      const b = (e.target as Element).closest<HTMLButtonElement>('[data-action]')
      if (b) {
        send(b.dataset.action as Command)
        b.blur()
      }
    })
    this.root.addEventListener('keydown', (e) => {
      if (e.code !== 'Enter') return
      const held = (e.target as HTMLElement).closest<HTMLElement>('[data-hold]')
      if (held) {
        e.preventDefault()
        e.stopPropagation()
        if (!e.repeat) this.input.tap(held.dataset.hold as Button)
        return
      }
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-action],[data-foe]')
      if (el) {
        e.preventDefault()
        e.stopPropagation()
        el.click()
      }
    })
  }
  resize(l: Layout) {
    if (l.phone !== this.layout.phone) $('loot-feed').replaceChildren()
    this.layout = l
    this.lastRevision = -1
    this.lastFrame = -1
  }
  private skillButton(skill: Skill | Potion) {
    const SKILLS = skillsFor(this.session.style),
      SKILL_TEXT = skillText(this.session.style)
    const potion = skill === 'hp' || skill === 'mp'
    const name = potion ? POTIONS[skill].name : SKILL_TEXT[skill].name
    const text = potion
      ? this.session.trial
        ? skill === 'hp'
          ? '恢复 730 点生命值'
          : '恢复 120 点法力值'
        : POTIONS[skill].desc
      : SKILL_TEXT[skill].detail
    const meta = potion
      ? this.session.trial
        ? '冷却 4.5 秒'
        : '冷却 3.5 秒'
      : (skill === 'ultimate'
          ? '消耗 100 ' + resourceName(this.session.style)
          : '消耗 ' + SKILLS[skill].mp + ' MP') +
        '　冷却 ' +
        Number((SKILLS[skill].cooldown / 60).toFixed(2)) +
        ' 秒'
    return `<button type="button" class="skill slot ${potion ? 'potion' : ''} ${skill === 'ultimate' ? 'ultimate' : ''}"
        id="key-${skill}" aria-label="${name}" ${potion ? 'data-action' : 'data-hold'}="${skill}">
        ${art(potion ? skill : skillIcon(this.session.style, skill))}
        <span class="cool-cover"></span><span class="cool-text"></span>
        <kbd data-key="${skill}"></kbd>
        ${potion ? '<span class="stock" id="stock-' + skill + '"></span>' : ''}
        ${skill === 'ultimate' ? '<span class="rage-cap"><i id="rage-fill"></i></span>' : ''}
        <span class="pop-tip"><b>${name}</b><small>${meta}</small>${text}</span></button>`
  }
  private build() {
    const { style } = this.session
    this.inTeam = !!this.session.trial
    this.inDuel = !!this.session.duel
    this.root.classList.toggle('duel', this.inDuel)
    this.root.classList.toggle('practice', !!this.session.duel?.training)
    this.inTower = !!this.session.tower
    this.root.classList.toggle('tower', this.inTower)
    this.root.classList.toggle('team', this.inTeam)
    this.renderedStyle = style
    this.root.classList.toggle('frost', style === 'frost')
    this.root.classList.toggle('thunder', style === 'thunder')
    this.root.innerHTML = `
      <div class="scene-ui" id="scene-ui">
        <div class="shade-top"></div><div class="shade-bottom"></div>
        <div id="names"></div><div id="numbers"></div>
        <button class="edge-foe west" id="edge-left" data-foe="" aria-label="追击左侧敌人" title="追击左侧敌人" hidden>${svg('swords')}<b></b>${svg('arrow')}</button>
        <button class="edge-foe east" id="edge-right" data-foe="" aria-label="追击右侧敌人" title="追击右侧敌人" hidden>${svg('swords')}<b></b>${svg('arrow')}</button>
        <div id="fight-combo" hidden><span id="combo-count">0</span><b>HIT</b><i><em id="combo-bar"></em></i></div>
        <div id="new-room" hidden></div>
        <div class="art-cutin" id="cutin" hidden><span>烬天断空</span></div><div id="flash-veil"></div><div id="danger-veil" hidden></div>
      </div>
      <button id="resume-prompt" data-action="confirm" hidden>
        ${svg('play')}　移动或出招继续冒险
      </button>
      ${teamOverlay(this.session)}${arenaOverlay(this.session)}
      ${this.session.tower ? towerStatus(this.session.tower) : ''}
      ${style === 'thunder' ? '<button class="charges" id="charges" data-action="help" aria-label="雷印与连锁闪电"><i></i><i></i><i></i> 雷印</button>' : ''}
      <button class="status" data-action="${this.inTower ? 'boons' : this.inTeam || this.inDuel ? 'help' : 'heroes'}" aria-label="${this.inTower ? '当前星辰祝福' : this.inDuel ? '竞技场规则' : this.inTeam ? '试炼操作指南' : '切换角色'}">
        <span class="status-deck">
          <span class="identity"><b>${HEROES[style].name}</b>${jewel}<span>${HEROES[style].job}</span></span>
          ${(['hp', 'mp'] as const).map((k) => `<span class="gauge ${k}"><span class="gauge-in"><span id="${k}-trail"></span><span id="${k}-fill"></span></span><b>${k.toUpperCase()}</b><em id="${k}-value"></em></span>`).join('')}
          <span class="xp"><span id="xp-fill"></span></span>
        </span>
        <span class="avatar"><span class="face" style="background-image:url('${heroArt(style, 'portrait')}')"></span><span class="level"><i>Lv.</i><b id="level"></b></span></span>
        <span id="swap-hint" hidden>${svg('swap')}换人<kbd>N</kbd></span>
        <span id="xp-label" class="pop-tip"></span>
      </button>
      <button class="area" data-action="${this.inTower ? 'boons' : this.inTeam || this.inDuel ? 'help' : 'map'}" aria-label="${this.inTower ? '当前星辰祝福' : this.inDuel ? '竞技场规则' : this.inTeam ? '试炼操作指南' : '当前区域与冒险地图'}">
        <span class="location">${wings}<b id="location"></b>${wings}</span>
        <span class="steps" id="steps"></span>
      </button>
      <div class="actions">
        ${this.inTeam ? '<button data-action="help" class="coin-counter timer" aria-label="剩余时间" id="trial-timer">04:00</button>' : ''}
        <button class="coin-counter money" data-action="${this.inTower ? 'boons' : 'shop'}" aria-label="金币">${art('gold')}<span id="balance"></span></button>
        ${button('sound', '声音', 'volume')}${button('fullscreen', '全屏', 'fullscreen')}${button('pause', '暂停 (Esc)', 'pause')}
      </div>
      <button class="mission" id="mission" data-action="quests"><span class="mission-icon">${svg('swords')}</span><span id="task"></span><strong id="task-count"></strong></button>
      <div class="boss-info" id="boss-info" hidden>
        <div><span>${svg('skull')}<span id="boss-title"></span></span><b id="boss-health"></b></div><i><b id="boss-bar"></b></i>
      </div>
      <div class="utilities">
        ${Object.keys(quick)
          .map(
            (k) => `<button data-action="${k}" id="util-${k}" class="shortcut">
          ${art(k === 'quests' ? 'quest' : k === 'arena' ? 'duel-arena' : k)}
          <span>${quick[k]}</span><kbd data-key="${k}"></kbd><i class="dot" hidden></i>
        </button>`,
          )
          .join('')}
      </div>
      <div id="hotbar" class="hotbar">
        <span class="rail-side">${wings}</span>
        <div class="skill-row">${SKILL_IDS.map((k) => this.skillButton(k)).join('')}</div>
        <span class="divider">${jewel}</span>
        <div class="potions">${this.skillButton('hp')}${this.skillButton('mp')}</div>
        <span class="rail-side">${wings}</span>
      </div>
      <div class="control-legend">
        <button data-action="help" class="move-help"><span class="key-directions"><kbd data-key="left"></kbd><kbd data-key="up"></kbd><kbd data-key="down"></kbd><kbd data-key="right"></kbd></span>移动</button>
        ${(['attack', 'jump', 'dash'] as const)
          .map(
            (k) => `<button id="key-${k}" class="basic ${k}" data-hold="${k}" aria-label="${base[k]}">
           <span class="basic-image">${art(k)}<i class="cool-cover"></i><i class="cool-text"></i></span>
           <kbd data-key="${k}"></kbd><span>${base[k]}</span></button>`,
          )
          .join('')}
        <button data-action="help" class="keyboard-help" aria-label="查看操作说明">${svg('help')}</button>
      </div>
      <div class="stick" data-stick="stick"><i>▲</i><i>▲</i><i>▲</i><i>▲</i><div></div></div>
      <div class="town-links" id="town-links" hidden>
        <button class="npc-tag" data-action="forge">${art('forge')} 铁匠 · 奥林</button>
        <button class="npc-tag" data-action="shop">${art('shop')} 药剂师 · 芙娜</button>
      </div>
      <button class="exit-guide" id="exit" data-action="next" hidden></button>
      <div class="loot-feed" id="loot-feed"></div>
      <div id="banner" class="banner" hidden></div>
    `
    for (const k of [...SKILL_IDS, 'hp', 'mp', 'dash'] as const) this.skillButtons.set(k, $('key-' + k))
    this.labels()
    this.refresh()
    this.scene()
  }
  labels() {
    this.root.classList.toggle('pad', this.input.usingGamepad)
    if (this.input.couch) {
      const pad = this.input.partnerGamepad
      txt('second-keys', pad ? '手柄　普攻 X　跳跃 A　闪避 B' : '数字键盘　普攻 1　跳跃 2　闪避 3')
      const keys = pad
        ? ['Y', 'RB', 'LB', 'RT', 'LT', 'R3', 'L3', 'View']
        : ['4', '5', '6', '7', '8', '9', '0', '.']
      this.root
        .querySelectorAll<HTMLElement>('.ally-actions kbd')
        .forEach((el, i) => (el.textContent = keys[i]))
    }
    this.root
      .querySelectorAll<HTMLElement>('[data-key]')
      .forEach((el) => (el.textContent = this.input.label(el.dataset.key as Bind)))
  }
  soundIcon() {
    const muted = this.session.profile.settings.muted
    $('sound-toggle').innerHTML = svg(muted ? 'muted' : 'volume')
    $('sound-toggle').setAttribute('aria-label', muted ? '开启声音' : '静音')
    $('sound-toggle').title = muted ? '开启声音' : '静音'
    $('fullscreen-toggle').innerHTML = svg(document.fullscreenElement ? 'shrink' : 'fullscreen')
    $('fullscreen-toggle').title = document.fullscreenElement ? '退出全屏' : '全屏'
  }
  refresh() {
    const p = this.session.profile,
      d = p.data
    txt('level', this.inDuel ? this.session.seat + 1 + 'P' : this.inTeam ? TRIAL_LEVEL : d.level)
    txt('balance', goldLabel(d.gold))
    txt('stock-hp', this.session.stock.hp)
    txt('stock-mp', this.session.stock.mp)
    txt(
      'xp-label',
      this.inTower
        ? '查看星辰祝福'
        : this.inDuel
          ? '竞技场 · 查看规则'
          : this.inTeam
            ? '双人试炼 · 属性已统一'
            : (d.level >= MAX_LEVEL ? '已达满级' : '经验值  ' + d.xp + ' / ' + levelCost(d.level)) +
              '　切换角色 ' +
              this.input.label('heroes'),
    )
    if (!this.inDuel) bar('xp-fill', this.inTeam || d.level >= MAX_LEVEL ? 1 : d.xp / levelCost(d.level))
    const alerts = [this.newGear, !!d.points, false, p.pending > 0, false, false]
    Object.keys(quick).forEach(
      (k, i) => ($('util-' + k).querySelector<HTMLElement>('.dot')!.hidden = !alerts[i]),
    )
    this.soundIcon()
    this.labels()
    this.lastRevision = p.revision
  }
  scene() {
    if (
      this.inDuel !== !!this.session.duel ||
      this.inTower !== !!this.session.tower ||
      this.renderedStyle !== this.session.style ||
      this.inTeam !== !!this.session.trial
    ) {
      this.build()
      return
    }
    if (this.session.tower) {
      const current = this.root.querySelector('.tower-status')
      if (current) current.outerHTML = towerStatus(this.session.tower)
    }
    this.root.classList.remove('can-hover')
    this.lastArea = this.session.place.id
    this.root.style.setProperty('--scenic', 'url("' + sceneBackdrop(this.session.place.id) + '")')
    const s = this.session
    txt('location', s.place.title)
    txt('boss-title', foeNames(s.realm).boss)
    const STAGES = s.route
    $('steps').innerHTML = s.duel
      ? ''
      : s.tower
        ? '<span class="haven-tag">星陨之塔 · ' + (s.area + 1) + ' / 12</span>'
        : s.town
          ? '<span class="haven-tag">安全区</span>'
          : STAGES.map(
              (_, i) =>
                `<span class="node ${i === s.area ? 'here' : i < s.area ? 'done' : ''} ${i === STAGES.length - 1 ? 'boss' : ''}">${i === STAGES.length - 1 ? svg('skull') : '<i></i>'}</span>`,
            ).join('')
    this.root.classList.toggle('town', s.town)
    $('town-links').hidden = !s.town
    $('boss-info').hidden = true
    $('names').replaceChildren()
    $('numbers').replaceChildren()
    $('loot-feed').replaceChildren()
    this.names.clear()
    this.lastMode = ''
    this.lastFrame = -1
    this.lastCombo = 0
    this.refresh()
  }
  private objectives() {
    const s = this.session
    const boss = s.finalArea && !s.town
    const hash = s.phase + '-' + s.area + '-' + s.areaKilled
    if (hash !== this.lastMode) {
      $('swap-hint').hidden = !s.canSwap
      txt(
        'task',
        s.town
          ? '查看区域地图'
          : boss
            ? s.realm === 'sky'
              ? '击败烬王'
              : '击败龙王'
            : s.phase === 'clear'
              ? '区域已肃清'
              : '击败所有敌人',
      )
      txt('task-count', s.town ? '' : s.areaKilled + ' / ' + s.areaTotal)
      $('mission').hidden = boss || !!s.duel
      $('mission').dataset.action = s.tower ? 'boons' : s.trial ? 'help' : s.town ? 'map' : 'quests'
      const exit = $('exit')
      exit.hidden = !s.town && s.phase !== 'clear'
      if (!exit.hidden) {
        exit.dataset.action = s.town ? (s.run.phase === 'won' ? 'map' : 'resume') : 'next'
        const name = s.town
          ? s.run.phase === 'won'
            ? '再次冒险'
            : '继续冒险'
          : s.route[s.run.area + 1]?.title
        exit.innerHTML = `${name}${svg('arrow')}<kbd data-key="confirm">${this.input.label('confirm')}</kbd>`
      }
      this.lastMode = hash
    }
    if (boss) {
      const f = s.combat.foes.find((f) => f.kind === 'boss')
      $('boss-info').hidden = !f || f.hp <= 0
      if (f) {
        txt('boss-health', Math.ceil(f.hp) + ' / ' + f.maxHp)
        bar('boss-bar', f.hp / f.maxHp)
        $('boss-info').classList.toggle('enraged', f.phase === 2)
      }
    }
  }
  private resources() {
    const s = this.session,
      h = s.player,
      SKILLS = skillsFor(s.style)
    for (const key of ['hp', 'mp'] as const) {
      const max = key === 'hp' ? h.maxHp : h.maxMp,
        val = Math.ceil(h[key])
      txt(key + '-value', val + ' / ' + max)
      bar(key + '-trail', val / max)
      bar(key + '-fill', val / max)
    }
    if (s.challenge) {
      txt('stock-hp', s.stock.hp)
      txt('stock-mp', s.stock.mp)
      if (s.duel) arenaStatus(s, this.input, (x) => this.X(x), this.sy, this.layout.w / this.layout.hudScale)
      if (s.trial) teamStatus(s, (x) => this.X(x), this.sy, this.layout.w / this.layout.hudScale)
    }
    $('resume-prompt').hidden = !s.awaitingInput
    $('danger-veil').hidden = !s.profile.settings.flashes || h.hp / h.maxHp > 0.25 || h.hp <= 0
    if (s.style === 'thunder') {
      const el = $('charges')
      if (el.dataset.charge !== String(h.charge)) {
        el.dataset.charge = String(h.charge)
        el.querySelectorAll('i').forEach((it, i) => it.classList.toggle('full', i < h.charge))
        if (h.charge === 3)
          el.animate([{ filter: 'brightness(2)' }, { filter: 'brightness(1)' }], { duration: 350 })
      }
    }
    bar('rage-fill', h.rage / 100)
    for (const [key, b] of this.skillButtons) {
      const potion = key === 'hp' || key === 'mp'
      const t = potion ? s.cooldown[key] : key === 'dash' ? h.dashCooldown : h.cooldowns[key]
      const max = potion
        ? this.inTeam
          ? TRIAL_SUPPLY_CD
          : POTION_TICKS
        : key === 'dash'
          ? dashCooldownFor(h.style)
          : SKILLS[key].cooldown
      const rage = key === 'ultimate' && h.rage < 100
      const blocked = potion ? s.stock[key] === 0 : key !== 'dash' && h.mp < SKILLS[key].mp
      const cd = b.querySelector<HTMLElement>('.cool-text')!
      const label =
        t > 0
          ? (t > 60 ? Math.ceil(t / 60) : Math.ceil(t / 6) / 10).toString()
          : rage
            ? Math.floor(h.rage) + '%'
            : ''
      if (cd.textContent !== label) cd.textContent = label
      b.style.setProperty('--wait', percentage(rage && !t ? 1 - h.rage / 100 : t / max))
      b.classList.toggle('cooling', !!t || rage)
      b.classList.toggle('insufficient', blocked)
      b.classList.toggle('charged', key === 'ultimate' && !rage && t === 0)
    }
    this.root.querySelectorAll<HTMLElement>('[data-hold]').forEach((el) => {
      el.classList.toggle('pressed', this.input.held(el.dataset.hold as Button))
    })
    const combo = s.duel ? s.combat.duelCombos[s.seat] : s.combat.combo
    const counter = $('fight-combo')
    counter.hidden = combo < 2 || s.town
    if (combo >= 2) {
      if (combo !== this.lastCombo) {
        txt('combo-count', combo)
        $('combo-count').animate([{ transform: 'scale(1.42)' }, { transform: 'scale(1)' }], {
          duration: 195,
          easing: 'ease-out',
        })
      }
      bar('combo-bar', (s.duel ? s.combat.duelComboTime[s.seat] : s.combat.comboTime) / 120)
      counter.classList.toggle('fierce', combo >= 10)
    }
    this.lastCombo = combo
  }
  private tag(foe: Foe) {
    if (this.names.has(foe.id)) return this.names.get(foe.id)!
    const el = document.createElement('div')
    el.className = 'foe-tag ' + foe.kind
    el.innerHTML =
      '<span><b>Lv.' +
      foe.level +
      '</b> ' +
      foeNames(this.session.realm)[foe.kind] +
      '</span><div><i></i></div>'
    $('names').append(el)
    this.names.set(foe.id, el)
    return el
  }
  private edgeMarker(id: string, direction: 1 | -1, foes: readonly Foe[]) {
    const node = $(id)
    const edge = this.scroll + (direction > 0 ? this.layout.worldWidth : 0)
    let closest: Foe | undefined,
      n = 0
    if (this.session.phase === 'combat' || this.session.phase === 'ready')
      for (const foe of foes) {
        if (foe.hp <= 0 || (foe.x - edge) * direction < (foe.kind === 'boss' ? 76 : 32)) continue
        n++
        if (!closest || direction * (foe.x - closest.x) < 0) closest = foe
      }
    node.hidden = !closest
    if (closest) {
      if (node.dataset.foe !== String(closest.id)) node.dataset.foe = String(closest.id)
      const count = node.querySelector('b')!
      if (count.textContent !== String(n)) count.textContent = String(n)
      const top = Math.round((closest.y - 154) * this.sy) + 'px'
      node.style.top =
        this.layout.phone && direction > 0 ? `min(${top}, 100% - var(--actions-height) - 40px)` : top
      node.classList.toggle('casting', closest.motion === 'windup' && !closest.frozen)
    }
  }
  private positions() {
    const s = this.session
    const foes = s.combat.foes
    this.edgeMarker('edge-left', -1, foes)
    this.edgeMarker('edge-right', 1, foes)
    for (const [id, el] of this.names) {
      if (!foes.some((f) => f.id === id && f.hp > 0)) {
        el.remove()
        this.names.delete(id)
      }
    }
    const points: { x: number; y: number }[] = []
    for (const f of foes) {
      if (!f.hp || f.kind === 'boss') continue
      const tag = this.tag(f)
      const x = this.X(f.x)
      let y =
        (f.y -
          f.z -
          headHeight(f) / this.layout.bodyRatio -
          (f.motion === 'windup' || (f.motion === 'attack' && f.progress < 0.16) ? 37 : 11)) *
        this.sy
      const fighting = s.phase === 'combat'
      if (fighting) {
        const h = s.player
        if (Math.abs(f.x - h.x) < 110 && Math.abs(f.y - f.z - h.y + h.z) < 155) {
          y = Math.min(y, (h.y - h.z - 222 / this.layout.bodyRatio) * this.sy)
        }
        const ordered = points.slice().sort((a, b) => b.y - a.y)
        for (const point of ordered)
          if (Math.abs(point.x - x) < 102 && Math.abs(point.y - y) < 24) y = point.y - 25
      }
      points.push({ x, y })
      placeAt(tag, x, y)
      tag.classList.toggle('compact', fighting)
      tag.classList.toggle('danger', f.motion === 'windup' && !f.frozen)
      tag.classList.toggle('frozen', f.frozen > 0)
      tag.dataset.marks = String(f.marks)
      tag.querySelector('i')!.style.width = percentage(f.hp / f.maxHp)
    }
    if (s.town) {
      ;([...$('town-links').children] as HTMLElement[]).forEach((child, i) => {
        const r = residents[i]
        placeAt(child, this.X(r.x), this.sy * (r.y - (i === 0 ? 174 : 204)), this.layout.phone && i === 1)
      })
    }
    const exit = $('exit')
    if (!exit.hidden) {
      const gate = this.X(EXIT_X)
      const off = gate > this.layout.w / this.layout.hudScale - 145
      exit.classList.toggle('beyond', off)
      const x = s.town
        ? this.layout.w / this.layout.hudScale / 2
        : Math.min(this.layout.w / this.layout.hudScale - 149, gate)
      placeAt(exit, x, (s.town ? 271 : off ? 431 : EXIT_Y - 252) * this.sy, this.layout.phone && !s.town)
    }
  }
  private X(x: number) {
    return (x - this.scroll) * this.sx
  }
  draw(scrollX: number, worldWidth: number, uiHeight: number) {
    const s = this.session
    if (this.lastArea !== s.place.id) this.scene()
    if (this.lastRevision !== s.profile.revision) this.refresh()
    if (this.lastFrame === s.clock && this.scroll === scrollX) return
    this.scroll = scrollX
    this.sx = this.layout.w / this.layout.hudScale / worldWidth
    this.sy = uiHeight / 810
    this.lastFrame = s.clock
    this.resources()
    this.objectives()
    this.positions()
  }
  /** UI notices appear above the battle, outside the world camera. */
  toast(text: string, kind: 'warn' | 'good' | 'plain' = 'plain') {
    const holder = $('notices'),
      div = document.createElement('div')
    if ([...holder.children].some((el) => el.textContent === text)) return
    div.className = 'toast ' + kind
    div.textContent = text
    holder.append(div)
    while (holder.children.length > (this.root.inert ? 1 : 2)) holder.firstElementChild?.remove()
    window.setTimeout(() => div.remove(), 1800)
  }
  private feed(text: string, asset: string) {
    const feed = $('loot-feed')
    const el = document.createElement('div')
    el.innerHTML = art(asset) + '<span>' + text + '</span>'
    feed.prepend(el)
    if (feed.children.length > (this.layout.phone ? 2 : 4)) feed.lastElementChild?.remove()
    window.setTimeout(() => el.remove(), 3000)
    return el
  }
  private feedReward(gold: number, xp: number) {
    // Only the visible row carries totals. Replacing it also restarts its fade and expiry.
    const previous = this.layout.phone && $('loot-feed').querySelector<HTMLElement>('[data-gold]')
    if (previous) {
      gold += Number(previous.dataset.gold)
      xp += Number(previous.dataset.xp)
      previous.remove()
    }
    const row = this.feed('+' + gold + ' 金币　+' + xp + ' 经验', 'gold')
    if (this.layout.phone) {
      row.dataset.gold = String(gold)
      row.dataset.xp = String(xp)
    }
  }
  banner(title: string, info: string, time = 1630) {
    const node = $('banner')
    node.innerHTML = '<div>' + wings + '<b>' + title + '</b>' + wings + '</div><span>' + info + '</span>'
    node.hidden = false
    node.animate(
      [
        { opacity: 0, transform: 'translateX(-50%) scale(1.15)' },
        { opacity: 1, transform: 'translateX(-50%) scale(1)', offset: 0.14 },
        { opacity: 1, offset: 0.8 },
        { opacity: 0 },
      ],
      { duration: time },
    )
    window.clearTimeout(this.announceTimer)
    this.announceTimer = window.setTimeout(() => (node.hidden = true), time)
  }
  private float(text: string, x: number, y: number, style: string, combo = 0) {
    const el = document.createElement('span')
    el.className = 'float ' + style
    el.textContent = text
    el.style.left = this.X(x) + 'px'
    el.style.top = y * this.sy + 'px'
    $('numbers').append(el)
    const dx = Math.round((combo % 2 === 1 ? -1 : 1) * (18 + ((combo * 13) % 52)))
    const f = el.animate(
      [
        { transform: 'translate(-50%, -10%) scale(.3)', opacity: 0.3 },
        { transform: 'translate(-50%, -65%) scale(1.2)', opacity: 1, offset: 0.105 },
        { transform: 'translate(-50%, -54%) scale(.94)', opacity: 1, offset: 0.24 },
        { transform: 'translate(calc(-50% + ' + dx * 0.7 + 'px), -135%) scale(1)', opacity: 1, offset: 0.67 },
        { transform: 'translate(calc(-50% + ' + dx + 'px), -180%) scale(.86)', opacity: 0 },
      ],
      { duration: 780 },
    )
    f.onfinish = () => el.remove()
  }
  event(e: GameEvent) {
    const s = this.session
    const h = s.player
    if (e.type === 'room') {
      this.scene()
      if (s.tower && !s.tower.cleared)
        this.banner(
          '第 ' + (s.area + 1) + ' 层',
          s.stage.title + '　·　' + (s.tower.boss ? '首领降临' : '消灭所有敌人'),
          1230,
        )
      else if (!s.challenge && !s.awaitingInput)
        this.banner(
          s.place.title,
          s.town
            ? '白曜城 · 安全区'
            : rankCode(s.run.area, s.realm) +
                '　' +
                s.mode.name +
                '　' +
                (s.finalArea ? '首领区域' : '消灭所有敌人'),
        )
    } else if (
      e.type === 'action' &&
      e.kind === 'hero' &&
      e.motion === 'ultimate' &&
      s.profile.settings.flashes
    ) {
      $('banner').hidden = true
      const cut = $('cutin')
      const style = s.combat.heroes.find((a) => a.id === e.id)?.style ?? s.style
      cut.classList.toggle('frost', style === 'frost')
      cut.classList.toggle('thunder', style === 'thunder')
      cut.classList.toggle('astral', style === 'astral')
      cut.style.backgroundImage = 'url("' + heroArt(style, 'cutin') + '")'
      cut.querySelector('span')!.textContent = skillText(style).ultimate.name
      cut.getAnimations().forEach((a) => a.cancel())
      cut.hidden = false
      const motion = cut.animate(
        [
          { transform: 'translateX(-113%)', opacity: 0 },
          { transform: 'translateX(-8%)', opacity: 1, offset: 0.18 },
          { transform: 'translateX(-2%)', opacity: 1, offset: 0.66 },
          { transform: 'translateX(90%)', opacity: 0 },
        ],
        { duration: 630, easing: 'ease-out' },
      )
      motion.onfinish = () => (cut.hidden = true)
    } else if (e.type === 'denied' && (e.id === h.id || s.partyMode === 'couch')) {
      this.toast(
        e.reason === 'mp'
          ? '法力不足 · ' +
              (this.layout.touch ? '点击蓝色药剂' : '按 ' + this.input.label('mp') + ' 使用药剂')
          : e.reason === 'rage'
            ? resourceName(h.style) + '不足 · 命中敌人可积攒'
            : '技能冷却中',
        'warn',
      )
    } else if (e.type === 'wave') this.banner('增援来袭', '第 ' + (s.run.wave + 1) + ' 波', 980)
    else if (e.type === 'clear')
      this.banner(
        '区域肃清',
        this.layout.touch
          ? '点击右侧传送门继续'
          : '前往右侧传送门　·　' + this.input.label('confirm') + ' 继续',
        1820,
      )
    else if (e.type === 'phase') this.banner(s.realm === 'sky' ? '烬王狂怒' : '霜龙觉醒', '小心余震', 1100)
    else if (e.type === 'level') {
      this.toast('等级提升  Lv.' + e.level + '　技能点 +1', 'good')
      this.float('升级！', h.x, h.y - h.z - 250, 'level')
    } else if (e.type === 'restore' || e.type === 'revive') {
      const a = s.combat.heroes.find((hero) => hero.id === e.heroId) ?? h
      if (e.type === 'restore') this.float('+' + e.amount, a.x, a.y - a.z - 180, e.potion)
      else if (s.trial) this.float('救援成功', a.x, a.y - a.z - 185, 'perfect')
    } else if (e.type === 'perfect') this.float('完美闪避', e.x, e.y - e.z - 185, 'perfect')
    else if (e.type === 'hit' && s.profile.settings.numbers) {
      if (e.arc === 1) this.float('雷印爆发', e.x, e.y - e.z - 213, 'thunder', e.combo + 1)
      else if (e.arc) this.float('连锁', e.x, e.y - e.z - 203, 'thunder', e.combo + 1)
      if (e.reflux) this.float('星火回流', e.x, e.y - e.z - 213, 'reflux', e.combo + 1)
      if (e.shatter) this.float('霜碎', e.x, e.y - e.z - 213, 'ice', e.combo + 1)
      const hero = e.kind === 'hero' && (!s.duel || e.id === s.player.id)
      this.float(
        (hero ? '−' : '') + e.damage,
        e.x,
        Math.max(155, e.y - e.z - 149 - (e.combo % 4) * 18),
        hero ? 'wounded' : e.crit ? 'critical' : 'normal',
        e.combo,
      )
    } else if (e.type === 'reward') {
      this.feedReward(e.gold, e.xp)
      if (e.gear) {
        this.feed(gearName(e.gear, s.style), gearIcon(e.gear, s.style))
        this.newGear = this.newGear || gearScore(e.gear) > gearScore(s.profile.active(e.gear.slot))
      }
      if (e.sold) this.toast('背包已满，掉落装备已折算为金币')
    }
  }
}
