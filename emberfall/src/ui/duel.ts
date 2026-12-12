import { ASTRAL, DUEL_RULES } from '../combat'
import type { Controls, Bind } from '../game/input'
import type { Session } from '../game/session'
import type { Selection } from './views'
import {
  HEROES,
  SKILL_IDS,
  skillText,
  heroArt,
  skillIcon,
  icon,
  place,
  goldLabel,
  clock,
} from '../game/content'
import { GRADES, DUEL_SECONDS } from '../party/duel'
import { art, action, close, gold, heading, rule, sceneBackdrop } from './window-parts'
import { networkBox, localKeys } from './match'
import { svg } from './svg'

export function arenaLobby(s: Session, v: Selection, c: Controls) {
  const p1 = v.champion!,
    p2 = v.rival!
  const grade = v.grade ?? 0,
    rank = GRADES[grade]
  const seals = s.profile.data.arena.medals[p1]
  const earned = !!(seals & (1 << grade))
  const waiting = !!v.room
  const role = (side: 1 | 2) => {
    const left = side === 1,
      hero = left ? p1 : p2
    const name = HEROES[hero].name
    return `<img src="${heroArt(hero, 'victory')}" alt="${name}" class="${left ? 'left' : 'right'}">
      <button data-do="${left ? 'champion' : 'rival'}" class="trial-role ${left ? 'player-side' : ''}" ${waiting ? 'disabled' : ''}>
        ${side}P　${name} ${waiting ? '' : '　切换 ' + svg('arrow')}
      </button>`
  }
  return `<div class="trial-lobby duel-lobby">
    <div class="trial-hero versus">
      ${role(1)}${role(2)}
      <div class="trial-title">
        <h3>赤霞演武台</h3>
        <div>${HEROES[p1].name}<em>VS</em>${HEROES[p2].name}</div>
        <p>三局两胜　·　每局 ${DUEL_SECONDS} 秒</p>
      </div>
    </div>
    <div class="trial-methods">
      <div class="inset duel-local">
        ${
          v.couch
            ? `<h3>${art('duel-arena')} 同屏对决</h3>${localKeys(c, true)}
          <div>${action('返回', 'local:back')}${action('开始对决', 'duel:couch', 'primary')}</div>`
            : `<div class="rival-grades">${GRADES.map(
                ({ id, name }, i) => `<button class="${grade === i ? 'selected' : ''}"
          data-do="grade:${i}" aria-pressed="${grade === i}" ${waiting ? 'disabled' : ''}>
          ${art('duel-' + id)}${name}${seals & (1 << i) ? svg('check') : ''}</button>`,
              ).join('')}</div>
        <div class="duel-award">${
          earned
            ? art('duel-laurel') + ' ' + HEROES[p1].name + '已获' + rank.name + '勋章'
            : HEROES[p1].name + '首胜　' + gold(rank.gold) + '　EXP +' + rank.xp
        }</div>
        <div>${action('同屏对决', 'local:couch', '', waiting)}${action('挑战电脑', 'duel:bot', 'primary', waiting)}</div>`
        }
      </div>
      ${networkBox(v.room, true)}
    </div>
    <div class="arena-footer">
      <p>统一属性，禁用药剂。<wbr>超时后生命值较高者获胜。</p>
      ${action(art('skills') + ' 连招教学', 'duel:guided', '', waiting)}
      ${action(art('duel-training') + ' 自由练习', 'duel:practice', '', waiting)}
    </div>
  </div>`
}
export function arenaHelp(s: Session, c: Controls) {
  const d = s.duel!
  const couch = s.partyMode === 'couch'
  const trait =
    s.style === 'frost'
      ? `3 秒内叠满 4 层霜痕，追加 ${100 * DUEL_RULES.shatter}% 攻击力的伤害。擂台上不会冻结玩家。`
      : s.style === 'thunder'
        ? `普攻第三段、空中踢或技能命中获得雷印，完美闪避获得两枚。满三枚后下次技能命中追加 ${100 * DUEL_RULES.discharge}% 攻击力的伤害。`
        : s.style === 'astral'
          ? `第三段星焰弹可贯穿敌人，首次命中额外恢复 ${ASTRAL.duelRefundMp} 法力。擂台上普通技能冷却缩短 ${ASTRAL.duelRefundTicks / 60} 秒。`
          : HEROES[s.style].text
  const buttons = [
    ['移动', 'left', 'up', 'down', 'right'],
    ['普攻 / 跳跃 / 闪避', 'attack', 'jump', 'dash'],
    ['技能与奥义', ...SKILL_IDS],
    ...(d.training
      ? [['重置练习 / 切换陪练', 'hp', 'mp'], ...(!c.usingGamepad ? [['连招教学 / 下一组', 'confirm']] : [])]
      : []),
    ['暂停', 'pause'],
  ]
  return `<div class="help-view trial-help">
    <div class="bindings inset">
      <div class="inv-top">${couch ? '同屏对决' : d.training ? '自由练习' : '竞技场'}</div>
      ${
        couch
          ? localKeys(c, true)
          : `<h3>${HEROES[s.style].name} · ${HEROES[s.style].job}</h3>
        ${buttons.map(([label, ...keys]) => '<div><span>' + label + '</span><b>' + keys.map((k) => '<kbd>' + c.label(k as Bind) + '</kbd>').join(' ') + '</b></div>').join('')}`
      }
      <p>点地面移动，点对手追击。受击时可按闪避脱身，起身时有短暂无敌。对准远程剑气跳跃，可越过攻击。</p>
    </div>
    <div class="tips inset">
      <div class="inv-top">擂台须知</div>
      <h3>${d.training ? '训练规则' : '三局两胜'}</h3>
      <p>${
        d.training
          ? '生命自动恢复，法力和奥义全满。选择「连招教学」，在招式亮起时依次命中。重置可清除冷却、站位和数据。'
          : '双方属性相同，技能均为 2 级。每局 60 秒，先击倒对手或时间到时剩余生命更高的一方获胜。平局不得分，最多三局。'
      }</p>
      <h3>${HEROES[s.style].trait}</h3><p>${trait}</p>
      <h3>${s.link ? '联机对决' : d.training ? '切换陪练' : '首胜奖励'}</h3>
      <p>${s.link ? '任意一方可暂停，最多三分钟。对手断线后改为电脑陪练，保留本次对局结果。' : d.training ? '可让陪练站立或反击。反击强度由进入前选择的电脑难度决定。' : '每个角色首次战胜对应难度的电脑可获得勋章、金币和经验。与好友切磋不消耗道具。'}</p>
    </div>
    <footer>${action('游戏设置', 'tab:settings')}${action('知道了', 'back', 'primary')}</footer>
  </div>`
}

export function arenaPause(s: Session) {
  const d = s.duel!
  return `<div class="pause-page">
    ${close}${heading(d.training ? '练习暂停' : '对决暂停')}
    <div class="pause-still" style="background-image:url('${place('arena')}')">
      <div>${d.training ? '自由练习' : '竞技场 · 第 ' + (d.round + 1) + ' 局'}</div>
      <h3>${HEROES[d.style].name}　VS　${HEROES[d.partnerStyle].name}</h3>
    </div>
    <div class="pause-main">${action(svg('play') + (d.training ? ' 继续练习' : ' 继续对决'), 'close', 'primary')}</div>
    <div class="pause-choices">
      ${action(svg('gear') + ' 游戏设置', 'tab:settings')}
      ${action(svg('help') + ' 操作指南', 'tab:help')}
      ${d.training ? action('返回竞技场', 'quit-duel') + action('返回冒险', 'leave-trial') : ''}
    </div>
    ${d.training ? '' : action('离开擂台', 'quit-duel', 'quit-trial')}
    ${d.training ? '<button class="coach-menu" data-do="coach">' + (d.coach.lesson ? '切换连招课程' : '连招教学') + '　' + svg('arrow') + '</button>' : '<p>' + (s.link ? '已为对手同步暂停 · 暂停上限 3 分钟' : '离开后保留单人冒险进度') + '</p>'}
  </div>`
}
export function arenaResult(s: Session) {
  const d = s.duel!,
    winner = d.winner,
    couch = s.partyMode === 'couch'
  const won = winner === s.seat,
    draw = winner === -1
  const featured = winner === 1 ? d.partnerStyle : d.style
  const title = draw ? '平分秋色' : couch ? winner + 1 + 'P 获胜' : won ? '对决胜利' : '惜败擂台'
  const nick = (i: number) => i + 1 + 'P　' + HEROES[i === 0 ? d.style : d.partnerStyle].name
  const numbers = (i: number) => [goldLabel(d.totals[i].damage), d.totals[i].maxCombo, d.totals[i].dodges]
  const labels = ['总伤害', '最高连击', '完美闪避']
  const points = d.prize
  return `<div class="settlement spire-result duel-result ${won || couch ? 'victory' : 'defeated'}" style="--sky:url('${sceneBackdrop('arena')}')">
    <div class="poster"><img src="${heroArt(featured, 'victory')}" alt="${HEROES[featured].name}">
      ${points ? art('duel-' + GRADES[d.grade].id, 'winner-medal') : ''}</div>
    <div class="results">
      ${heading(title)}
      <p>赤霞演武台　·　${d.rounds.length} 局　·　${clock(d.elapsed)}</p>
      ${rule}
      <div class="versus-table">
        <strong>${nick(0)}</strong><em>${d.wins.join('　–　')}</em><strong>${nick(1)}</strong>
        ${labels.map((k, i) => '<b>' + numbers(0)[i] + '</b><span>' + k + '</span><b>' + numbers(1)[i] + '</b>').join('')}
      </div>
      ${rule}
      <div class="rewards">${
        points
          ? GRADES[d.grade].name + '首胜　' + gold(points.gold) + '<b>EXP +' + points.xp + '</b>'
          : d.exhibition
            ? '对手离开，电脑接替完成切磋'
            : draw
              ? '胜局相同，本场平局'
              : couch
                ? '同屏对决'
                : s.link
                  ? '好友切磋'
                  : won
                    ? '已获得该难度勋章'
                    : '调整连招，再战一场'
      }</div>
      <div class="stage-actions">${action('返回竞技场', 'duel-again')}${action('返回冒险', 'leave-trial', 'primary')}</div>
    </div>
  </div>`
}

function role(s: Session, own: boolean) {
  if (!own && s.partyMode === 'companion') return s.duel!.training ? '陪练' : '电脑'
  return (own ? s.seat + 1 : 2 - s.seat) + 'P'
}

export function arenaOverlay(s: Session) {
  const d = s.duel
  if (!d) return ''
  const opponent = s.partner.style
  const portrait = heroArt(opponent, 'portrait')
  const badge = (side: string) => `<span class="points" id="points-${side}"><i></i><i></i></span>`
  const training = d.training
  const actions = training
    ? `<button class="coach" id="coach" data-action="confirm" aria-label="连招教学与切换课程"></button>
    <div class="drills">
      <button data-action="hp" class="metal">重置 <kbd data-key="hp"></kbd></button>
      <button data-action="mp" class="metal"><span id="drill-ai"></span> <kbd data-key="mp"></kbd></button>
    </div>`
    : ''
  const otherKeys =
    s.partyMode === 'couch'
      ? '<span id="second-keys"></span><div class="ally-actions">' +
        SKILL_IDS.map(
          (k) =>
            '<div><img src="' +
            icon(skillIcon(opponent, k)) +
            '" alt=""><kbd></kbd><span id="ally-' +
            k +
            '-cd"></span></div>',
        ).join('') +
        '</div>'
      : ''
  return `<div class="duel-board">
    <button class="status opponent" data-action="help" aria-label="对手信息与竞技场规则">
      <span class="status-deck">
        <span class="identity"><b>${HEROES[opponent].name}</b><span class="jewel"></span><span>${HEROES[opponent].job}</span></span>
        ${(['hp', 'mp'] as const).map((k) => `<span class="gauge ${k}"><span class="gauge-in"><span id="opp-${k}-trail"></span><span id="opp-${k}-fill"></span></span><b>${k.toUpperCase()}</b><em id="opp-${k}"></em></span>`).join('')}
        <span class="xp"><span id="opp-power"></span></span>
      </span>
      <span class="avatar"><span class="face" style="background-image:url('${portrait}')"></span><span class="level"><b id="rival-name"></b></span></span>
    </button>
    <button data-action="help" class="round-clock">
      <strong id="duel-round">${training ? '自由练习' : '第 ' + (d.round + 1) + ' 局'}</strong>
      <span>${badge('own')}<b id="round-time"></b>${badge('other')}</span>
    </button>
    <div class="team-scene">
      <span class="team-tag own" id="duel-self"></span><span class="team-tag" id="duel-foe"></span>
      <div id="trial-message" hidden><strong></strong><span></span></div>
    </div>
    <button class="team-hints" data-action="help">
      <b id="duel-mode"></b>${training ? '<span id="drill-total"></span>' : otherKeys || '<span id="duel-status"></span>'}
    </button>
    ${actions}
  </div>`
}

const get = (id: string) => document.getElementById(id)!
const set = (id: string, value: string) => {
  const node = get(id)
  if (node.textContent !== value) node.textContent = value
}
function points(id: string, n: number) {
  const node = get(id)
  if (node.dataset.points === String(n)) return
  node.dataset.points = String(n)
  Array.from(node.children).forEach((el, i) => el.classList.toggle('scored', i < n))
}
function fill(id: string, ratio: number) {
  get(id).style.width = Math.round(1000 * ratio) / 10 + '%'
}
export function arenaStatus(
  s: Session,
  controls: Controls,
  screenX: (n: number) => number,
  sy: number,
  width: number,
) {
  const d = s.duel!,
    h = s.player,
    opp = s.partner,
    seat = s.seat,
    other = 1 - seat
  const couch = s.partyMode === 'couch'
  const training = d.training
  const name = role(s, false),
    own = role(s, true)
  set('rival-name', name)
  set('level', own)
  set('duel-round', training ? '自由练习' : '第 ' + (d.round + 1) + ' 局')
  set('round-time', training ? '∞' : String(d.remaining).padStart(2, '0'))
  get('round-time').classList.toggle('urgent', !training && d.remaining <= 10)
  points('points-own', d.wins[seat])
  points('points-other', d.wins[other])
  for (const k of ['hp', 'mp'] as const) {
    const max = k === 'hp' ? opp.maxHp : opp.maxMp
    set('opp-' + k, Math.ceil(opp[k]) + ' / ' + max)
    fill('opp-' + k + '-trail', opp[k] / max)
    fill('opp-' + k + '-fill', opp[k] / max)
  }
  fill('opp-power', opp.rage / 100)
  fill('xp-fill', h.rage / 100)
  const mode = training
    ? '每秒伤害　' + goldLabel(d.dps)
    : d.exhibition
      ? '自由切磋　·　电脑接替'
      : s.link
        ? '竞技场　·　在线对决'
        : couch
          ? '竞技场　·　同屏对决'
          : GRADES[d.grade].name + '挑战　·　电脑对手'
  set('duel-mode', mode)
  if (training) {
    set('drill-total', '总伤害 ' + goldLabel(d.totals[0].damage) + '　最高连击 ' + d.totals[0].maxCombo)
    set('drill-ai', d.targetMoving ? '停止反击' : '开启反击')
    drawCoach(s, controls)
  } else if (couch) {
    for (const k of SKILL_IDS) {
      const cd = opp.cooldowns[k]
      set(
        'ally-' + k + '-cd',
        cd > 0
          ? String(Math.ceil(cd / 60))
          : k === 'ultimate' && opp.rage < 100
            ? Math.floor(opp.rage) + '%'
            : '',
      )
    }
  } else set('duel-status', '三局两胜　·　点击查看操作')
  for (const self of [true, false]) {
    const hero = self ? h : opp
    const pos = screenX(hero.x)
    const overlap = self && Math.abs(screenX(h.x) - screenX(opp.x)) < 82 && Math.abs(h.y - opp.y) < 26
    const id = self ? 'duel-self' : 'duel-foe',
      tag = get(id)
    const marks = s.combat.duelMarks[self ? seat : other]
    const suffix = marks
      ? '　霜 ×' + marks
      : hero.style === 'thunder' && hero.charge
        ? '　雷 ×' + hero.charge
        : ''
    set(id, (self ? own : name) + suffix)
    tag.style.transform =
      'translate3d(' +
      Math.round(Math.max(54, Math.min(width - 54, pos))) +
      'px,' +
      Math.round((hero.y + (overlap ? 29 : 6)) * sy) +
      'px,0) translateX(-50%)'
    tag.hidden = !hero.hp
  }
  const msg = get('trial-message')
  let title = '',
    caption = ''
  if (s.link?.paused) {
    title = '对方已暂停'
    caption = '等待对手继续对决'
  } else if (d.phase === 'ready') {
    title = '第 ' + (d.round + 1) + ' 局'
    caption = own + '　' + HEROES[s.style].name + '　·　' + d.countdown + ' 秒后开战'
  } else if (d.phase === 'interlude') {
    const winner = d.rounds.at(-1)!
    title = winner === -1 ? '平局' : couch ? winner + 1 + 'P 胜' : winner === seat ? '本局胜利' : '本局落败'
    caption = (!h.hp || !opp.hp ? '击倒' : '时间到') + '　·　' + d.wins[seat] + '　–　' + d.wins[other]
  }
  msg.hidden = !title
  if (title) {
    const a = msg.firstElementChild!,
      b = msg.lastElementChild!
    if (a.textContent !== title) a.textContent = title
    if (b.textContent !== caption) b.textContent = caption
  }
}

function drawCoach(s: Session, controls: Controls) {
  const coach = s.duel!.coach,
    lesson = coach.lesson
  const el = get('coach'),
    ready = coach.canAct(s.combat)
  const state = [
    coach.index,
    coach.progress,
    coach.failed,
    ready,
    controls.usingGamepad,
    controls.scheme,
    s.style,
  ].join('/')
  if (state === el.dataset.keyState) return
  el.dataset.keyState = state
  const bind = controls.usingGamepad ? '' : '<kbd>Enter</kbd>'
  el.classList.toggle('active', !!lesson)
  el.classList.toggle('success', !!coach.complete)
  el.classList.toggle('failed', coach.failed)
  for (const key of ['attack', ...SKILL_IDS]) get('key-' + key).classList.remove('prompted')
  if (!lesson) {
    el.innerHTML = art('duel-training') + ' 连招教学　' + bind + svg('arrow')
    return
  }
  const label = coach.complete
    ? '达成！'
    : coach.failed
      ? '请重置'
      : !coach.index
        ? '长按普攻'
        : ready
          ? '现在出招'
          : '等待时机'
  const list = lesson.steps
    .map((k, i) => {
      const skill = k === 'slash1' || k === 'slash2' || k === 'slash3' ? 'attack' : k
      const on = i === coach.progress && ready
      if (on) get('key-' + skill).classList.add('prompted')
      const name = skill === 'attack' ? '普攻' : skillText(s.style)[skill].name
      return (
        '<span class="step ' +
        (i < coach.progress ? 'reached' : on ? 'current' : '') +
        '" title="' +
        name +
        '">' +
        art(skill === 'attack' ? 'attack' : skillIcon(s.style, skill)) +
        '<kbd>' +
        controls.label(skill) +
        '</kbd>' +
        (i < coach.progress ? svg('check') : '') +
        '</span>'
      )
    })
    .join('')
  const next = coach.index + 1 === coach.count ? '自由练习' : '下一组'
  el.innerHTML =
    '<span class="course"><b>' +
    lesson.title +
    '</b><em>' +
    label +
    '</em></span>' +
    list +
    '<span class="skip">' +
    next +
    bind +
    svg('arrow') +
    '</span>'
}
