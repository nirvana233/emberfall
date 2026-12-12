import type { Blessing } from '../game/tower'
import { otherStyle } from '../party/trial'
import { MatchLink } from '../party/link'
import type { Session } from '../game/session'
import type { Controls } from '../game/input'
import type { Layout } from '../game/layout'
import type { Command, Hud } from './hud'
import { sound, type Cue } from '../audio'
import type { Skill, HeroStyle, Realm } from '../combat'
import { MODES, CHAPTER, HEROES, HERO_IDS } from '../game/content'
import { gearName, gearScore, sellPrice, type Potion, type Slot } from '../progression/equipment'
import { decodeSave, MAX_SAVE_BYTES, type Save, type Result } from '../progression/profile'
import { windowFrame, type Panel, type Selection } from './views'

const tabKeys = ['bag', 'map', 'quests', 'skills', 'help', 'party', 'arena', 'heroes']
const special = (tab: Panel) => tab === 'settings' || tab === 'help'
const result = (tab: Panel) => tab === 'defeat' || tab === 'victory' || tab === 'blessing'
/** Modal screens share a single focus boundary. Combat and buffered actions stop together. */
export class Panels {
  visible = false
  private host = document.getElementById('overlay')!
  private pendingSave?: Save
  private waiting?: MatchLink
  private page: Panel = 'pause'
  private backTo: Panel[] = []
  private sel: Selection = { item: 1, realm: 'sky', skill: 'rise', mode: 0, area: 0, shop: 'medicine' }
  private get p() {
    return this.session.profile
  }
  constructor(
    private session: Session,
    private controls: Controls,
    private hud: Hud,
    private layout: Layout,
    private reflow: () => void,
  ) {
    this.host.addEventListener('click', this.click)
    this.host.addEventListener('input', this.changeVolume)
    this.host.addEventListener('input', (e) => {
      if (e.target instanceof HTMLInputElement && e.target.id === 'join-number')
        e.target.value = e.target.value.replace(/[^0-9]/g, '').slice(0, 6)
    })
    this.host.addEventListener('keydown', this.focus)
    this.host.addEventListener('change', (e) => {
      if (e.target instanceof HTMLInputElement) {
        sound.play('click')
        if (e.target.id === 'save-file' && e.target.files?.length) void this.readSave(e.target.files[0])
      }
    })
  }
  resize(layout: Layout) {
    this.layout = layout
  }
  open(tab: Panel) {
    if (this.session.tower && !special(tab) && tab !== 'pause' && tab !== 'boons' && !result(tab)) return
    if ((this.session.trial || this.session.duel) && !special(tab) && tab !== 'pause' && !result(tab)) return
    if (
      this.session.phase === 'won' &&
      !this.session.challenge &&
      ['tower', 'party', 'arena', 'heroes'].includes(tab)
    )
      this.session.retreat()
    this.cancelRoom()
    if (tab === 'arena') {
      this.sel.couch = false
      this.sel.grade ??= 0
      this.sel.champion ??= this.session.style
      this.sel.rival ??= otherStyle(this.sel.champion)
    }
    if (tab === 'party') {
      this.sel.couch = false
      if (!this.sel.mate || this.sel.mate === this.session.style)
        this.sel.mate = otherStyle(this.session.style)
    }
    if (!this.visible) {
      this.visible = this.controls.blocked = true
      this.controls.reset()
      this.session.save()
      if (!this.session.finished) this.session.link?.pause(true)
      this.hud.root.inert = true
      sound.pause(true)
      this.host.hidden = false
      this.backTo = []
      if (!result(tab)) sound.play('open')
    } else if (this.page !== tab) {
      if (
        this.page === 'pause' ||
        this.page === 'victory' ||
        (this.page === 'map' && tab === 'tower') ||
        (this.page === 'bag' && tab === 'heroes') ||
        (!special(this.page) && special(tab))
      )
        this.backTo.push(this.page)
      sound.play('click')
    }
    this.pendingSave = undefined
    document.getElementById('notices')?.replaceChildren()
    this.page = tab
    this.sel.confirm = undefined
    if (tab === 'map') {
      this.sel.realm = this.session.realm
      this.sel.area = this.session.run.area
      this.sel.mode = this.session.run.mode
    }
    if (tab === 'bag' || tab === 'forge') {
      const pick = this.p.bag.find((g) => gearScore(g) > gearScore(this.p.active(g.slot)))
      this.sel.item = tab === 'bag' && pick ? pick.id : this.p.active('weapon').id
      this.hud.newGear = false
      this.hud.refresh()
    }
    if (tab === 'shop') this.sel.shop = 'medicine'
    this.render()
  }
  storageChanged() {
    if (!this.visible || (this.page !== 'pause' && this.page !== 'settings')) return
    if (this.sel.confirm?.action === 'import-now') {
      this.sel.confirm = undefined
      this.pendingSave = undefined
    }
    this.render()
  }
  private render() {
    const grid = this.host.querySelector<HTMLElement>('.bag-grid')
    const offset = grid?.scrollTop ?? 0
    this.host.innerHTML = windowFrame(this.page, this.session, this.sel, this.controls)
    const next = this.host.querySelector<HTMLElement>('.bag-grid')
    if (next) next.scrollTop = offset
    this.host.tabIndex = -1
    this.host.focus({ preventScroll: true })
  }
  private focus = (e: KeyboardEvent) => {
    if (e.code !== 'Tab') return
    const list = [
      ...this.host.querySelectorAll<HTMLElement>(
        (this.sel.confirm ? '.confirm-layer ' : '') + ':is(button:enabled,input:not([hidden]))',
      ),
    ]
    const i = list.indexOf(document.activeElement as HTMLElement)
    e.preventDefault()
    if (list.length) list[(i + (e.shiftKey ? -1 : 1) + list.length) % list.length].focus()
  }
  private back() {
    if (this.sel.confirm) {
      this.sel.confirm = undefined
      this.render()
      return
    }
    if (this.page === 'party' || this.page === 'arena') {
      if (this.waiting) {
        this.cancelRoom()
        this.render()
        return
      }
      if (this.sel.couch) {
        this.sel.couch = false
        this.render()
        return
      }
    }
    const previous = this.backTo.pop()
    if (previous) {
      this.page = previous
      this.render()
      sound.play('close')
      return
    }
    if (!result(this.page)) this.close()
  }
  key(key: Command) {
    if (key === 'pause') {
      this.back()
      return
    }
    if (key === 'confirm') {
      if (this.sel.confirm) this.act(this.sel.confirm.action)
      else if (this.page === 'blessing') return
      else if (this.session.challenge && result(this.page)) this.act('leave-trial')
      else if (
        (this.page === 'party' || this.page === 'arena') &&
        document.activeElement?.id === 'join-number'
      )
        this.act('join')
      else if (this.page === 'defeat') this.act('revive')
      else if (this.page === 'victory') this.act('town')
      else this.back()
      return
    }
    if (result(this.page) || this.sel.confirm) return
    if (tabKeys.includes(key)) {
      if (key === this.page) this.back()
      else this.open(key as Panel)
    }
  }
  close() {
    if (!this.visible) return
    this.cancelRoom()
    this.session.link?.pause(false)
    this.visible = this.controls.blocked = false
    this.controls.reset()
    this.hud.root.inert = false
    this.hud.root.classList.remove('can-hover')
    this.hud.refresh()
    this.host.hidden = true
    this.pendingSave = undefined
    this.host.replaceChildren()
    this.sel.confirm = undefined
    this.backTo = []
    sound.pause(false)
    sound.play('close')
  }
  private changeVolume = (e: Event) => {
    const t = e.target as HTMLInputElement,
      key = t.dataset.volume as 'master' | 'music' | 'sfx'
    if (!key) return
    const value = t.valueAsNumber
    t.closest('label')!.querySelector('output')!.textContent = value + '%'
    this.p.settings[key] = value / 100
    sound.configure(this.p.settings)
    this.p.save()
  }
  private click = (e: MouseEvent) => {
    if (e.target === this.host) {
      this.back()
      return
    }
    const source = e.target as Element
    const el =
      source.closest<HTMLButtonElement>('[data-do]') ??
      source.closest('.hero-choice')?.querySelector<HTMLButtonElement>('button[data-do]')
    if (el && !el.disabled) this.act(el.dataset.do!)
  }
  private notify(res: Result, cue: Cue = 'click') {
    if (res.ok) {
      this.session.syncStats()
      sound.play(cue)
      this.hud.refresh()
      this.render()
    } else sound.play('error')
    this.hud.toast(res.text, res.ok ? 'good' : 'warn')
  }
  private exportSave() {
    this.session.save()
    const data = this.p.data
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = '烬刃-' + HEROES[data.style].name + '-Lv' + data.level + '-' + Date.now() + '.json'
    document.body.append(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 30000)
    sound.play('equip')
    this.hud.toast('已生成存档，可在其他设备导入', 'good')
  }
  private async readSave(file: File) {
    let data: Save | null = null
    try {
      if (file.size <= MAX_SAVE_BYTES) data = decodeSave(await file.text())
    } catch {}
    if (!this.visible || this.page !== 'settings' || this.session.challenge || this.p.stale) return
    if (!data) {
      this.hud.toast('无法读取该文件，请选择有效的烬刃存档', 'warn')
      sound.play('error')
      this.render()
      return
    }
    document.getElementById('notices')?.replaceChildren()
    this.pendingSave = data
    const r = data.run
    this.sel.confirm = {
      title: '导入存档',
      detail:
        HEROES[data.style].name +
        '　Lv.' +
        data.level +
        '　' +
        CHAPTER[r.realm].stages[r.area].title +
        '。导入会替换此设备当前的存档和设置。继续吗？',
      action: 'import-now',
      button: '确认导入',
    }
    this.render()
  }
  private cancelRoom() {
    this.waiting?.close()
    this.waiting = undefined
    this.sel.room = undefined
  }
  private connect(join: boolean) {
    const input = this.host.querySelector<HTMLInputElement>('#join-number')
    const code = input?.value ?? ''
    if (join && !/^[0-9]{6}$/.test(code)) {
      this.hud.toast('请输入 6 位数字房间号', 'warn')
      input?.focus()
      return
    }
    this.cancelRoom()
    this.sel.room = 'waiting'
    this.render()
    const duel = this.page === 'arena'
    const invitation = join
      ? { code, duel }
      : duel
        ? { style: this.sel.champion!, partner: this.sel.rival!, duel }
        : { style: this.session.style, partner: this.sel.mate }
    const waiting = (this.waiting = new MatchLink(invitation, {
      created: (code) => {
        if (this.waiting !== waiting) return
        this.sel.room = code
        this.render()
        sound.play('equip')
      },
      error: (message) => {
        if (this.waiting !== waiting) return
        this.cancelRoom()
        this.hud.toast(message, 'warn')
        sound.play('error')
        this.render()
      },
      start: (link, config) => {
        if (this.waiting !== link) {
          link.close()
          return
        }
        this.waiting = undefined
        this.sel.room = undefined
        const started = config.duel
          ? this.session.startDuel({
              mode: 'online',
              style: config.style,
              seed: config.seed,
              seat: config.seat,
              link,
              opponent: config.partner,
              grade: 1,
            })
          : this.session.startTrial('online', config.style, config.seed, config.seat, link, config.partner)
        if (!started) {
          link.close()
          return
        }
        if (document.hidden) this.open('pause')
      },
    }))
  }
  private async copyCode() {
    const code = this.sel.room
    if (!code || code === 'waiting') return
    try {
      await navigator.clipboard.writeText(code)
      this.hud.toast('房间号已复制', 'good')
    } catch {
      const range = document.createRange()
      const element = this.host.querySelector('#party-code')
      if (element) {
        range.selectNodeContents(element)
        const selection = window.getSelection()
        selection?.removeAllRanges()
        selection?.addRange(range)
        this.hud.toast('已选中房间号，请手动复制')
      }
    }
  }
  private act(code: string) {
    const [action, key] = code.split(':'),
      s = this.session,
      v = this.sel,
      p = this.p
    const n = Number(key)
    const gear = p.gear(v.item)
    switch (action) {
      case 'export':
        this.exportSave()
        return
      case 'latest':
        v.confirm = {
          title: '载入最新存档',
          detail:
            '另一个页面更新了本机存档。重新载入会放弃本页未保存的进度。需要保留时，请先取消并导出本页存档。',
          action: 'reload',
          button: '重新载入',
        }
        break
      case 'reload':
        if (p.stale && !s.challenge) location.reload()
        return
      case 'import':
        this.host.querySelector<HTMLInputElement>('#save-file')?.click()
        return
      case 'import-now': {
        if (!this.pendingSave || s.challenge || p.stale) return
        this.hud.newGear = false
        s.restore(this.pendingSave)
        sound.configure(p.settings)
        this.reflow()
        this.hud.toast('存档已载入', 'good')
        return
      }
      case 'tower-start':
        s.enterTower(false)
        return
      case 'tower-reset':
        v.confirm = {
          title: '重新登塔',
          detail: '将从第 1 层重新开始挑战。当前星塔进度与祝福会被替换，已经获得的金币、经验和装备保留。',
          button: '重新开始',
          action: 'tower-start',
        }
        break
      case 'tower-resume':
        s.enterTower()
        return
      case 'tower-again':
        s.retryTower()
        return
      case 'choose':
        if (s.chooseBlessing(key as Blessing)) sound.play('blessing')
        return
      case 'host':
      case 'join':
        this.connect(action === 'join')
        return
      case 'copy-room':
        void this.copyCode()
        return
      case 'cancel-room':
        this.cancelRoom()
        break
      case 'local':
        this.cancelRoom()
        v.couch = key === 'couch'
        break
      case 'champion':
      case 'rival':
        if (!this.waiting) {
          const current = v[action] ?? s.style
          v[action] = HERO_IDS[(HERO_IDS.indexOf(current) + 1) % HERO_IDS.length]
        }
        break
      case 'grade':
        if (n === 0 || n === 1 || n === 2) v.grade = n
        break
      case 'tutorial':
        this.cancelRoom()
        s.startDuel({ mode: 'companion', opponent: otherStyle(s.style), style: s.style, training: 'guided' })
        return
      case 'duel':
        this.cancelRoom()
        s.startDuel({
          mode: key === 'couch' ? 'couch' : 'companion',
          opponent: v.rival!,
          style: v.champion,
          grade: v.grade,
          training: key === 'guided' ? 'guided' : key === 'practice',
        })
        return
      case 'coach':
        s.practice('coach')
        return
      case 'quit-duel':
        if (s.duel?.training) {
          s.leaveTrial()
          this.open('arena')
          return
        }
        v.confirm = {
          title: '离开擂台',
          detail: s.link ? '退出后，电脑会接替你完成这场对战。' : '本场对决将结束，返回之前的冒险进度？',
          action: 'leave-trial',
          button: '确认退出',
        }
        break
      case 'duel-again':
        s.leaveTrial()
        this.open('arena')
        return
      case 'teammate':
        if (!this.waiting) {
          const available = HERO_IDS.filter((h) => h !== s.style)
          v.mate = available[(available.indexOf(v.mate ?? otherStyle(s.style)) + 1) % available.length]
        }
        break
      case 'begin':
        this.cancelRoom()
        s.startTrial(key === 'couch' ? 'couch' : 'companion', s.style, undefined, 0, undefined, v.mate)
        return
      case 'quit-trial':
        v.confirm = {
          title: '退出试炼',
          detail: s.link
            ? '退出后，电脑将接替你协助队友。你会回到之前的单人冒险。'
            : '放弃本次试炼，返回之前的冒险进度？',
          action: 'leave-trial',
          button: '确认退出',
        }
        break
      case 'another':
        s.leaveTrial()
        this.open('party')
        return
      case 'leave-trial':
        s.leaveTrial()
        return
      case 'close':
      case 'back':
        this.back()
        return
      case 'cancel':
        v.confirm = undefined
        break
      case 'tab':
        this.open(key as Panel)
        return
      case 'town':
        s.retreat()
        return
      case 'resume':
        s.resume()
        return
      case 'select-hero': {
        const r = s.changeHero(key as HeroStyle)
        if (r.ok) v.champion = v.rival = undefined
        if (!r.ok) this.hud.toast(r.text, 'warn')
        else sound.play('equip')
        return
      }
      case 'sail':
        s.start(0, s.run.mode, 'sea')
        return
      case 'replay':
        s.start(0, s.run.mode)
        return
      case 'retry':
        s.retry()
        return
      case 'revive': {
        const r = s.revive()
        if (r.ok) this.close()
        this.hud.toast(r.text, r.ok ? 'good' : 'warn')
        if (!r.ok) sound.play('error')
        return
      }
      case 'pick':
        v.item = n
        break
      case 'equip':
        this.notify(p.equip(v.item), 'equip')
        return
      case 'enhance':
        this.notify(p.enhance(v.item), 'upgrade')
        return
      case 'sell':
        if (!gear || p.wearing(gear)) return
        v.confirm = {
          title: '出售装备',
          detail:
            '出售「' + gearName(gear, p.style) + '」换取 ' + sellPrice(gear) + ' 金币？出售后无法找回。',
          action: 'sell-now',
          button: '确认出售',
        }
        break
      case 'sell-now': {
        if (!gear) return
        v.confirm = undefined
        v.item = p.active(gear.slot).id
        this.notify(p.sell(gear.id), 'coin')
        return
      }
      case 'elixir': {
        const r = s.potion(key as Potion)
        if (r.ok) {
          this.hud.refresh()
          this.render()
        }
        this.hud.toast(r.ok ? '已使用' + r.text : r.text, r.ok ? 'good' : 'warn')
        return
      }
      case 'skill':
        v.skill = key as Skill
        break
      case 'learn':
        this.notify(p.learn(v.skill), 'upgrade')
        return
      case 'respec':
        v.confirm = {
          title: '重置加点',
          detail: '返还已分配的所有技能点，技能回到 1 级。已消耗的金币不返还。',
          action: 'respec-now',
          button: '重置',
        }
        break
      case 'respec-now':
        v.confirm = undefined
        this.render()
        this.notify(p.resetSkills(), 'equip')
        return
      case 'claim':
        this.notify(p.claimQuest(n), 'coin')
        return
      case 'area':
        v.area = n
        break
      case 'realm':
        if (!p.unlocked(0, 0, key as Realm)) {
          this.hud.toast('通关苍穹遗迹后解锁第二章', 'warn')
          sound.play('error')
          return
        }
        v.realm = key as Realm
        v.mode = p.unlocked(v.mode, 0, v.realm) ? v.mode : 0
        v.area = v.realm === s.realm && v.mode === s.run.mode ? s.run.area : 0
        break
      case 'mode':
        if (!p.unlocked(n, 0, v.realm)) {
          this.hud.toast('通关「' + MODES[n - 1].name + '」难度后解锁', 'warn')
          sound.play('error')
          return
        }
        v.mode = n
        v.area = Math.min(v.area, p.highest(v.realm)[n])
        break
      case 'travel':
        if (!p.unlocked(v.mode, v.area, v.realm)) return
        if (
          s.run.phase === 'won' ||
          (s.run.phase === 'clear' &&
            s.realm === v.realm &&
            s.run.area + 1 === v.area &&
            s.run.mode === v.mode)
        ) {
          if (s.run.phase === 'clear') s.next(true)
          else s.start(v.area, v.mode, v.realm)
          return
        }
        v.confirm = {
          title: '进入区域',
          detail:
            '从「' +
            CHAPTER[v.realm].stages[v.area].title +
            '」开始新的冒险？保留角色成长与背包物品，本次作战记录将重新计算。',
          action: 'travel-now',
          button: '出发',
        }
        break
      case 'travel-now':
        s.start(v.area, v.mode, v.realm)
        return
      case 'shelf':
        v.shop = key === 'medicine' ? 'medicine' : n === 3 ? 3 : 2
        break
      case 'buy-potion':
        this.notify(p.buyPotion(key as Potion), 'coin')
        return
      case 'buy-item':
        if (v.shop === 'medicine') return
        const purchase = p.buyItem(key as Slot, v.shop)
        if (purchase.ok) this.hud.newGear = true
        this.notify(purchase, 'coin')
        return
      case 'keys':
      case 'toggle': {
        const settings = p.settings
        if (action === 'keys') settings.controls = key === 'classic' ? 'classic' : 'wasd'
        else {
          const id = key as 'muted' | 'shake' | 'flashes' | 'touch' | 'numbers'
          settings[id] = !settings[id]
        }
        p.save()
        sound.configure(settings)
        this.hud.refresh()
        this.reflow()
        break
      }
    }
    sound.play('click')
    this.render()
  }
}
