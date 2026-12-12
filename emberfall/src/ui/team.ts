import { type Session } from '../game/session'
import { HEROES, SKILL_IDS, heroArt, icon, skillIcon, clock } from '../game/content'
import { TRIAL_DURATION } from '../party/trial'
import { clamp } from '../util/math'

export function teamOverlay(s: Session) {
  if (!s.trial) return ''
  const { partner } = s
  const actionNames = [...SKILL_IDS, 'hp', 'mp'] as const
  return `<div class="ally-info">
      <img src="${heroArt(partner.style, 'portrait')}" alt="">
      <span><strong id="ally-role"></strong>${HEROES[partner.style].name} <b id="ally-hp"></b></span>
      <i class="hp"><em id="ally-health"></em></i>
      <i class="mp"><em id="ally-mana"></em></i>
    </div>
    <div class="team-scene">
      <span class="team-tag" id="teammate"></span>
      <span class="team-tag own" id="fighter"></span>
      <div id="trial-message" hidden><strong></strong><span></span></div>
    </div>
    <button class="team-hints" data-action="help">
      <b id="match-mode"></b>
      ${
        s.partyMode === 'couch'
          ? '<span id="second-keys">数字键盘　普攻 1　跳跃 2　闪避 3</span><div class="ally-actions">' +
            actionNames
              .map(
                (name, i) =>
                  '<div><img src="' +
                  icon(name === 'hp' || name === 'mp' ? name : skillIcon(partner.style, name)) +
                  '" alt=""><kbd>' +
                  ['4', '5', '6', '7', '8', '9', '0', '.'][i] +
                  '</kbd><span id="ally-' +
                  name +
                  '-cd"></span></div>',
              )
              .join('') +
            '</div>'
          : '<span>三关连战　·　倒地后坚守 7 秒可救援</span>'
      }
    </button>`
}

const elem = (id: string) => document.getElementById(id)!
function set(node: Element, value: string) {
  if (node.textContent !== value) node.textContent = value
}
export function teamStatus(s: Session, screenX: (x: number) => number, sy: number, width: number) {
  const t = s.trial!
  const seat = s.seat,
    other = 1 - seat
  const ally = s.partner
  const ai = s.partyMode === 'companion',
    offline = s.partyMode === 'couch'
  const role = (index: number) => (ai && index === other ? '协战' : index + 1 + 'P')
  const seconds = Math.max(0, Math.ceil((TRIAL_DURATION - t.elapsed) / 60))
  const countdown = elem('trial-timer')
  set(countdown, clock(seconds * 60))
  countdown.classList.toggle('urgent', seconds < 31)
  set(elem('ally-role'), role(other))
  const rescue = (index: number) =>
    t.rescue[index] > 0 ? '救援 ' + Math.ceil(t.rescue[index] / 60) + ' 秒' : '已倒地'
  set(elem('ally-hp'), !ally.hp ? rescue(other) : Math.ceil(ally.hp) + ' / ' + ally.maxHp)
  elem('ally-health').style.width = (ally.hp / ally.maxHp) * 100 + '%'
  elem('ally-mana').style.width = (ally.mp / ally.maxMp) * 100 + '%'
  set(
    elem('match-mode'),
    offline ? '同屏双人　·　2P' : ai ? '双人试炼　·　电脑队友' : '双人试炼　·　在线协作',
  )
  const x1 = screenX(s.player.x),
    x2 = screenX(ally.x)
  for (const own of [false, true]) {
    const el = elem(own ? 'fighter' : 'teammate'),
      h = own ? s.player : ally
    const x = own ? x1 : x2
    const label = role(own ? seat : other) + (t.phase === 'ready' ? ' ' + HEROES[h.style].name : '')
    set(el, x < 26 ? '◀ ' + label : x > width - 26 ? label + ' ▶' : label)
    const overlap = own && Math.abs(x1 - x2) < 80 && Math.abs(s.player.y - ally.y) < 26
    const position = clamp(x, 53, width - 53)
    el.style.transform =
      'translate3d(' +
      Math.round(position) +
      'px,' +
      Math.round((h.y + 13 + (overlap ? 24 : 0)) * sy) +
      'px,0) translateX(-50%)'
    el.hidden = h.hp <= 0
  }
  const msg = elem('trial-message')
  let title = '',
    caption = ''
  if (s.link?.paused) {
    title = '队友已暂停'
    caption = '等待队友继续试炼'
  } else if (t.phase === 'ready') {
    title = '第 ' + (s.area + 1) + ' 关'
    caption = role(seat) + '　' + HEROES[s.style].name + ' 出战　·　' + Math.max(1, t.countdown) + ' 秒后开始'
  } else if (t.phase === 'interlude') {
    title = t.round === 2 ? '双王已败' : '区域肃清'
    caption = t.round === 2 ? '试炼完成' : '即将进入 ' + s.route[s.area + 1].title
  } else if (!s.player.hp) {
    title = t.rescue[seat] > 0 ? '救援中　' + Math.ceil(t.rescue[seat] / 60) : '等待队友清场'
    caption = t.rescue[seat] > 0 ? '队友存活即可再战' : '本关救援次数已用尽'
  }
  msg.hidden = !title
  if (title) {
    set(msg.firstElementChild!, title)
    set(msg.lastElementChild!, caption)
  }
  if (offline) {
    for (const k of [...SKILL_IDS, 'hp', 'mp'] as const) {
      const potion = k === 'hp' || k === 'mp'
      const cd = potion ? t.cooldowns[other][k] : ally.cooldowns[k]
      set(
        elem('ally-' + k + '-cd'),
        cd > 0
          ? String(Math.ceil(cd / 60))
          : potion
            ? '×' + t.stock[other][k]
            : k === 'ultimate' && ally.rage < 100
              ? Math.floor(ally.rage) + '%'
              : '',
      )
    }
  }
}
