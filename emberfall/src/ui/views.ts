import { action, close, heading, rule, trim } from './window-parts'
import { towerView, towerResult, blessingView, boonView } from './tower'
import { asset } from '../util/asset'
import { TRIAL_REWARD, TRIAL_DURATION, otherStyle } from '../party/trial'
import { networkBox, localKeys } from './match'
import { arenaLobby, arenaHelp, arenaResult, arenaPause } from './duel'
import type { Grade } from '../party/duel'
import { ASTRAL, THUNDER, skillsFor, type Realm, type Skill, type HeroStyle } from '../combat'
import {
  CHAPTER,
  clock,
  goldLabel,
  MODES,
  HEROES,
  HERO_IDS,
  resourceName,
  heroArt,
  skillIcon,
  place,
  rankCode,
  SKILL_IDS,
  skillText,
} from '../game/content'
import type { Session } from '../game/session'
import type { Bind, Controls } from '../game/input'
import { QUESTS, type Profile } from '../progression/profile'
import {
  GEAR_TINT,
  MAX_GEAR,
  MAX_LEVEL,
  MAX_PLUS,
  MAX_SKILL,
  POTIONS,
  SLOT_TEXT,
  SLOTS,
  STAT_KEYS,
  STAT_NAME,
  TIER_NAME,
  bonus,
  enhancePrice,
  formatStat,
  gearIcon,
  gearName,
  levelCost,
  sellPrice,
  shopPrice,
  skillPrice,
  type Gear,
  type Potion,
  type Slot,
} from '../progression/equipment'
import { art, gold } from './window-parts'
import { svg, wings } from './svg'

export type Panel =
  | 'pause'
  | 'settings'
  | 'help'
  | 'bag'
  | 'skills'
  | 'map'
  | 'quests'
  | 'shop'
  | 'forge'
  | 'defeat'
  | 'victory'
  | 'heroes'
  | 'party'
  | 'tower'
  | 'blessing'
  | 'boons'
  | 'arena'
export type Confirm = { title: string; detail: string; action: string; button: string }
export type Selection = {
  item: number
  realm: Realm
  skill: Skill
  area: number
  mode: number
  shop: 'medicine' | 2 | 3
  confirm?: Confirm
  room?: string
  couch?: boolean
  mate?: HeroStyle
  champion?: HeroStyle
  rival?: HeroStyle
  grade?: Grade
}

const tabs: Panel[] = ['bag', 'skills', 'map', 'quests', 'shop']
const panelTitle: Record<Panel, string> = {
  bag: '背包',
  skills: '技能',
  map: '地图',
  quests: '委托',
  shop: '商店',
  forge: '装备强化',
  pause: '暂停',
  settings: '游戏设置',
  help: '操作指南',
  defeat: '挑战失败',
  victory: '讨伐成功',
  heroes: '选择角色',
  arena: '竞技场',
  party: '双人试炼',
  tower: '星陨之塔',
  blessing: '选择星辰祝福',
  boons: '已获祝福',
}
const marks = { bag: 'bag', skills: 'skills', map: 'map', quests: 'quest', shop: 'shop', forge: 'forge' }
const tag = (name: string) => '<span class="tag">' + name + '</span>'
const money = (n: number) =>
  '<button class="funds" data-do="tab:shop" aria-label="商店与金币">' + gold(n) + '</button>'

export function windowFrame(tab: Panel, session: Session, selected: Selection, controls: Controls) {
  const d = session.profile.data
  let content: string
  switch (tab) {
    case 'bag':
    case 'forge':
      content = equipment(tab, session.profile, selected)
      break
    case 'skills':
      content = skills(session.profile, selected, controls)
      break
    case 'map':
      content = map(session, selected)
      break
    case 'quests':
      content = quests(session.profile)
      break
    case 'shop':
      content = shop(session.profile, selected)
      break
    case 'tower':
      content = towerView(session)
      break
    case 'boons':
      content = boonView(session)
      break
    case 'blessing':
      content = blessingView(session)
      break
    case 'heroes':
      content = heroes(session)
      break
    case 'arena':
      content = arenaLobby(session, selected, controls)
      break
    case 'party':
      content = party(session, selected, controls)
      break
    case 'pause':
      content = pause(session, controls)
      break
    case 'settings':
      content = settings(session.profile, session.challenge)
      break
    case 'help':
      content = session.duel
        ? arenaHelp(session, controls)
        : session.trial
          ? teamHelp(controls, session)
          : help(controls, session.style, !session.challenge && !session.finished)
      break
    case 'victory':
    case 'defeat':
      content = session.duel
        ? arenaResult(session)
        : session.tower
          ? towerResult(session, tab === 'victory')
          : session.trial
            ? teamResult(session, tab === 'victory')
            : settlement(session, tab === 'victory')
      break
  }
  const main = tabs.includes(tab) || tab === 'forge'
  const header = main
    ? `
    <div class="tabstrip" role="navigation">
      ${tabs
        .map(
          (
            t,
          ) => `<button class="panel-tab ${t === tab || (t === 'bag' && tab === 'forge') ? 'chosen' : ''}" data-do="tab:${t}">
        ${art(marks[t as keyof typeof marks])}<span>${panelTitle[t]}</span>
        ${(t === 'quests' && session.profile.pending) || (t === 'skills' && d.points) ? '<i class="dot"></i>' : ''}
      </button>`,
        )
        .join('')}
    </div>${money(d.gold)}${close}`
    : tab === 'blessing'
      ? heading(panelTitle[tab])
      : ['help', 'settings', 'heroes', 'party', 'arena', 'tower', 'boons'].includes(tab)
        ? heading(panelTitle[tab]) + close
        : ''
  const confirm = selected.confirm
  return `<section class="window panel-${tab} ${main ? 'large' : ''}" role="dialog" aria-modal="true" aria-label="${panelTitle[tab]}">
    ${trim}
    ${header ? '<header>' + header + '</header>' : ''}
    <div class="panel-content">${content}</div>
    ${
      confirm
        ? `<div class="confirm-layer"><div class="verify">
      ${trim}${heading(confirm.title)}<p>${confirm.detail}</p>
      <div>${action('取消', 'cancel')}${action(confirm.button, confirm.action, 'primary')}</div></div></div>`
        : ''
    }
  </section>`
}
function gearCell(g: Gear, selected: number, wearing: boolean, style: HeroStyle, slot = false) {
  return `<button data-do="pick:${g.id}" class="gear-cell ${g.id === selected ? 'picked' : ''}" style="--tier:${GEAR_TINT[g.tier]}" aria-label="${gearName(g, style)}${wearing ? ' 已装备' : ''}" title="${gearName(g, style)}">
    ${art(gearIcon(g, style))}${g.plus ? '<b>+' + g.plus + '</b>' : ''}
    ${!slot && wearing ? '<i>' + svg('check') + '</i>' : ''}${slot ? '<span>' + SLOT_TEXT[g.slot] + '</span>' : ''}
  </button>`
}
function potionCell(p: Profile, id: Potion) {
  return `<button class="gear-cell" style="--tier:#b3dfff" data-do="elixir:${id}" aria-label="${POTIONS[id].name}" title="${POTIONS[id].desc}">
    ${art(id)}<b>${p.data[id]}</b>
  </button>`
}
function equipment(tab: 'bag' | 'forge', p: Profile, v: Selection) {
  const d = p.data,
    stats = p.stats,
    g = p.gear(v.item) ?? p.active('weapon')
  const equipped = p.wearing(g)
  const compare = bonus(p.active(g.slot)),
    current = bonus(g)
  const full = g.plus >= MAX_PLUS,
    next = bonus({ ...g, plus: g.plus + 1 })
  const list = [...d.items].sort(
    (a, b) =>
      Number(p.wearing(a)) - Number(p.wearing(b)) || b.tier - a.tier || b.plus - a.plus || b.id - a.id,
  )
  const xp = levelCost(d.level)
  return `<div class="equipment-view">
    <div class="character inset">
      <div class="char-title"><span>${HEROES[p.style].name}</span><b>Lv.${d.level}</b><button class="swap" data-do="tab:heroes">换人 ${svg('arrow')}</button></div>
      <div class="doll">
        <div class="sigil"></div>
        <img class="bag-art" src="${heroArt(p.style, 'victory')}" alt="${HEROES[p.style].name}">
        ${SLOTS.map((slot) => gearCell(p.active(slot), v.item, true, p.style, true)).join('')}
      </div>
      <div class="xp-meter"><div style="width:${d.level === MAX_LEVEL ? 100 : (100 * d.xp) / xp}%"></div><span>EXP　${d.level === MAX_LEVEL ? 'MAX' : d.xp + ' / ' + xp}</span></div>
      <div class="stat-matrix">${STAT_KEYS.map((k) => `<div>${STAT_NAME[k]}<b>${formatStat(k, stats[k] * (p.style === 'thunder' && k === 'speed' ? THUNDER.speed : 1))}</b></div>`).join('')}</div>
    </div>
    <div class="inventory inset">
      <div class="inv-top">随身物品 <span>装备　${p.bag.length} / ${MAX_GEAR}</span></div>
      <div class="bag-grid">
        ${list.map((i) => gearCell(i, v.item, p.wearing(i), p.style)).join('')}
        ${potionCell(p, 'hp')}${potionCell(p, 'mp')}
        ${'<span class="empty-slot"></span>'.repeat(Math.max(0, 20 - d.items.length - 2))}
      </div>
      <div class="inv-note">${svg('check')} 已穿戴　·　点选装备查看详情</div>
    </div>
    <div class="gear-detail inset" style="--tier:${GEAR_TINT[g.tier]}">
      <div class="inv-top">${tab === 'forge' ? '铁匠铺 · 强化装备' : '装备详情'} ${tag(equipped ? '已装备' : '可穿戴')}</div>
      <div class="item-banner">${art(gearIcon(g, p.style))}
        <div><h3>${gearName(g, p.style)}</h3><p>${TIER_NAME[g.tier]}　·　${SLOT_TEXT[g.slot]}</p></div>
      </div>
      ${rule}
      <div class="bonus-list">
        ${STAT_KEYS.filter((k) => current[k] !== undefined)
          .map((k) => {
            const a = current[k]!,
              b = compare[k] ?? 0
            return `<div><span>${STAT_NAME[k]}</span><b>+${formatStat(k, a)}</b>${equipped || Math.abs(a - b) < 0.0001 ? '' : '<small class="' + (a > b ? 'positive' : 'negative') + '">' + (a > b ? '↑ ' : '↓ ') + formatStat(k, Math.abs(a - b)) + '</small>'}</div>`
          })
          .join('')}
      </div>
      <div class="forge-preview"><b>${full ? '已强化至上限' : '强化至 +' + (g.plus + 1)}</b><span>${
        full
          ? '大师锻造的杰作'
          : STAT_KEYS.filter((k) => current[k] !== undefined)
              .map((k) => STAT_NAME[k] + ' +' + formatStat(k, next[k]! - current[k]!))
              .join('　')
      }</span></div>
      <div class="gear-buttons">
        ${action(art('forge') + '强化 ' + (full ? '已满' : gold(enhancePrice(g))), 'enhance', equipped ? 'primary' : '', full)}
        ${!equipped ? `<div>${action('出售 ' + gold(sellPrice(g)), 'sell', 'sell')}${action('装备', 'equip', 'primary')}</div>` : action('前往商店', 'tab:shop')}
      </div>
    </div>
  </div>`
}
function skills(p: Profile, v: Selection, controls: Controls) {
  const SKILLS = skillsFor(p.style),
    SKILL_TEXT = skillText(p.style)
  const selected = v.skill,
    d = p.data,
    meta = SKILL_TEXT[selected],
    spec = SKILLS[selected]
  const level = d.skills[selected],
    max = level >= MAX_SKILL
  const rate = (lv: number) => Math.round(spec.power * (1 + 0.1 * (lv - 1)) * 100) + '%'
  return `<div class="skills-view">
    <div class="skills-list">
      <div class="inv-top">战技修习　<span>可用技能点 <b>${d.points}</b></span></div>
      ${SKILL_IDS.map((id) => {
        const k = SKILL_TEXT[id],
          l = d.skills[id]
        return `<button data-do="skill:${id}" class="skill-select ${id === selected ? 'chosen' : ''}" style="--tint:${k.tint}">
          ${art(skillIcon(p.style, id))}<div><b>${k.name}</b>${tag(k.tag)}<div class="ticks">${'<i></i>'.repeat(l)}${'<em></em>'.repeat(MAX_SKILL - l)}</div></div>
          <span>Lv.${l}</span><kbd>${controls.label(id)}</kbd></button>`
      }).join('')}
    </div>
    <div class="skill-detail inset" style="--tint:${meta.tint}">
      <div class="item-banner">${art(skillIcon(p.style, selected))}<div><h3>${meta.name}</h3>Lv.${level} / ${MAX_SKILL}　·　${meta.tag}</div></div>
      <p>${meta.detail}</p>
      <div class="specs">
        <div><span>技能伤害</span><b>${rate(level)} 攻击力</b></div>
        <div><span>攻击次数</span><b>${spec.hits} 次</b></div>
        <div><span>冷却时间</span><b>${Number((spec.cooldown / 60).toFixed(2))} 秒</b></div>
        <div><span>技能消耗</span><b>${selected === 'ultimate' ? '100 ' + resourceName(p.style) : spec.mp + ' MP'}</b></div>
      </div>
      <div class="skill-learn">
        <div>${max ? '已达到最高等级' : '下一级伤害　' + rate(level + 1) + ' 攻击力'}</div>
        ${action(max ? '等级已满' : '升级　1 技能点 ' + gold(skillPrice(level)), 'learn', 'primary', max)}
        <button class="minor-link" data-do="respec">重置技能点</button>
      </div>
    </div>
  </div>`
}
const skyLocations = [
  [11, 63],
  [29.7, 51],
  [50.2, 59],
  [71.1, 50],
  [90.3, 56],
]
const seaLocations = [
  [12.4, 64.9],
  [29.9, 43.6],
  [49.2, 65],
  [71.2, 46.5],
  [89.2, 50],
]
function map(s: Session, v: Selection) {
  const { realm } = v,
    chapter = CHAPTER[realm],
    STAGES = chapter.stages
  const locations = realm === 'sky' ? skyLocations : seaLocations
  const p = s.profile,
    area = v.area,
    mode = v.mode,
    stage = STAGES[area],
    current = realm === s.realm && mode === s.run.mode && area === s.run.area && s.run.phase !== 'won'
  return `<div class="atlas-view">
    <div class="route-options">
      <div class="chapters">${(['sky', 'sea'] as Realm[]).map((id) => `<button data-do="realm:${id}" class="${id === realm ? 'chosen' : ''}">${p.unlocked(0, 0, id) ? '' : svg('lock')}${CHAPTER[id].name}</button>`).join('')}<button class="tower-tab" data-do="tab:tower">星陨之塔</button></div>
      <div class="modes">${MODES.map((m, i) => `<button data-do="mode:${i}" class="${i === mode ? 'chosen' : ''}">${p.unlocked(i, 0, realm) ? '' : svg('lock')}${m.name}</button>`).join('')}</div>
      <span>${p.best(realm)[mode] ? '最佳通关　' + clock(p.best(realm)[mode]) : '已解锁　' + (p.highest(realm)[mode] + 1) + ' / ' + STAGES.length}</span>
    </div>
    <div class="world-map" style="background-image:url('${asset('./art/places/' + chapter.atlas + '.webp')}')">
      ${STAGES.map((room, i) => {
        const here = s.realm === realm && s.run.mode === mode && s.run.area === i
        return `<button style="left:${locations[i][0]}%;top:${locations[i][1]}%" class="point ${p.unlocked(mode, i, realm) ? '' : 'locked'} ${area === i ? 'selected' : ''} ${here ? 'current' : ''}" data-do="area:${i}" aria-label="${room.title}">
          <span>${!p.unlocked(mode, i, realm) ? svg('lock') : i === 4 ? svg('skull') : i + 1}</span><b>${room.title}</b>
        </button>`
      }).join('')}
    </div>
    <div class="destination">
      <div>
        <h3>${rankCode(area, realm)}　${stage.title} ${tag(area === 4 ? '首领' : stage.waves.length + ' 波敌人')}</h3>
        <p>${stage.story}</p>
      </div>
      <div class="map-buttons">${s.town ? '' : action('返回城镇', 'town')}
      ${action(current ? (s.town ? '继续冒险' : '回到战斗') : p.unlocked(mode, area, realm) ? '进入区域' : '尚未解锁', current ? (s.town ? 'resume' : 'close') : 'travel', 'primary', !p.unlocked(mode, area, realm))}
      </div>
    </div>
  </div>`
}
function quests(p: Profile) {
  const d = p.data
  const questArt = ['attack', 'rush', 'skills', 'forge', 'dash', 'trophy']
  return `<div class="quest-view">
    <div class="quest-poster inset">
      ${art('chest')}${heading('冒险委托')}
      <p>白曜城的居民为守护古道的冒险者备下了赏金。</p>
      ${rule}
      <div>已领取赏金 <b>${d.claimed.length} / ${QUESTS.length}</b></div>
      <div>累计击败 <b>${d.stats.kills}</b></div>
      <div>最高连击 <b>${d.stats.combo}</b></div>
      <div>完美闪避 <b>${d.stats.dodges}</b></div>
    </div>
    <div class="task-list">
      ${QUESTS.map((q, i) => {
        const value = Math.min(d.stats[q.target], q.count),
          done = value === q.count,
          claimed = d.claimed.includes(i)
        return `<div class="task ${done && !claimed ? 'available' : ''}">
          ${art(questArt[i])}<div><b>${q.name}</b><small>${q.desc}</small></div><em>${value}/${q.count}</em>
          ${gold(q.prize)}${action(claimed ? '已领取' : done ? '领取' : '进行中', 'claim:' + i, done && !claimed ? 'primary' : '', !done || claimed)}
        </div>`
      }).join('')}
    </div>
  </div>`
}
function shop(p: Profile, v: Selection) {
  const potions = v.shop === 'medicine'
  const tier = potions ? 2 : Number(v.shop)
  return `<div class="shop-view">
    <div class="vendor inset">
      <div class="merchant-pose"></div>${heading('旅人商店')}
      <p>“带上几瓶药剂吧。要是走得更远，记得回来看看。”</p>
      <div>药剂师 · 芙娜</div>
    </div>
    <div class="shelves">
      <div class="shop-tabs">${(['medicine', 2, 3] as const).map((id, i) => `<button data-do="shelf:${id}" class="${v.shop === id ? 'chosen' : ''}">${['恢复药剂', '银翼装备', '烬羽装备'][i]}</button>`).join('')}</div>
      <div class="goods ${potions ? 'medicine' : ''}">
      ${
        potions
          ? (['hp', 'mp'] as Potion[])
              .map(
                (id) => `
        <div class="inset">${art(id)}<h3>${POTIONS[id].name}</h3><p>${POTIONS[id].desc}</p>
        <small>已拥有　${p.data[id]}</small>${action('购买 ' + gold(POTIONS[id].cost), 'buy-potion:' + id, 'primary')}</div>`,
              )
              .join('')
          : SLOTS.map((slot) => {
              const item = { slot, id: 0, tier, plus: 0 },
                b = bonus(item)
              return `<div class="inset" style="--tier:${GEAR_TINT[tier]}"><div class="stock-top">${art(gearIcon(item, p.style))}<div><h3>${gearName(item, p.style)}</h3>${TIER_NAME[tier]} · ${SLOT_TEXT[slot]}</div></div>
          <p>${STAT_KEYS.filter((k) => b[k])
            .map((k) => STAT_NAME[k] + ' +' + formatStat(k, b[k]!))
            .join('　')}</p>
          ${action('购买 ' + gold(shopPrice(tier)), 'buy-item:' + slot, 'primary')}</div>`
            }).join('')
      }
      </div>
    </div>
  </div>`
}
function pause(s: Session, controls: Controls) {
  if (s.duel) return arenaPause(s)
  if (s.tower)
    return `<div class="pause-page">
    ${close}${heading('星塔暂停')}
    <div class="pause-still" style="background-image:url('${place(s.place.id)}')">
      <div>星陨之塔 · 第 ${s.area + 1} 层</div><h3>${s.place.title}</h3>
    </div>
    <div class="pause-main">${action(svg('play') + ' 继续挑战', 'close', 'primary')}</div>
    <div class="pause-choices">
      ${action(art('bless-tower') + ' 当前祝福', 'tab:boons')}
      ${action(svg('help') + ' 操作指南', 'tab:help')}
      ${action(svg('gear') + ' 游戏设置', 'tab:settings')}
      ${action('暂离星塔', 'leave-trial')}
    </div>
    <p>暂离后可从本层起点继续，已获奖励保留</p>
  </div>`
  if (s.trial)
    return `<div class="pause-page">
    ${close}${heading('试炼暂停')}
    <div class="pause-still" style="background-image:url('${place(s.place.id)}')">
      <div>双王讨伐战 · 第 ${s.area + 1} 关</div>
      <h3>${s.place.title}</h3>
    </div>
    <div class="pause-main">${action(svg('play') + ' 继续试炼', 'close', 'primary')}</div>
    <div class="pause-choices">
      ${action(svg('gear') + ' 游戏设置', 'tab:settings')}
      ${action(svg('help') + ' 操作指南', 'tab:help')}
    </div>
    ${action('退出试炼', 'quit-trial', 'quit-trial')}
    <p>${s.link ? '已为队友同步暂停 · 暂停上限 3 分钟' : '退出后返回原来的冒险进度'}</p>
  </div>`
  return `<div class="pause-page">
    ${close}${heading('游戏暂停')}
    <div class="pause-still" style="background-image:url('${place(s.place.id)}')">
      <div>${s.town ? '安全区' : rankCode(s.run.area, s.realm) + ' · ' + s.mode.name}</div>
      <h3>${s.place.title}</h3>
    </div>
    <div class="pause-main">${action(svg('play') + ' 继续游戏', 'close', 'primary')}</div>
    <div class="pause-choices main-choices">
      ${action(art('party') + ' 双人试炼', 'tab:party')}
      ${action(art('duel-arena') + ' 竞技场', 'tab:arena')}
      ${action(art('helm') + ' 选择角色', 'tab:heroes')}
      ${action(art('skills') + ' 技能', 'tab:skills')}
      ${action(svg('gear') + ' 游戏设置', 'tab:settings')}
      ${action(svg('help') + ' 操作指南', 'tab:help')}
      ${action(art('bag') + ' 背包', 'tab:bag')}
      ${action(art('bless-tower') + ' 星陨之塔', 'tab:tower')}
      ${action(art('map') + ' 冒险地图', 'tab:map')}
      ${s.town ? action(art('forge') + ' 铁匠铺', 'tab:forge') : action(art('shop') + ' 返回城镇', 'town')}
    </div>
    <p>${s.profile.stale ? '自动保存已暂停，详情见游戏设置' : controls.usingGamepad ? '摇杆选择　A 确认　B 返回' : s.profile.persistent ? '进度已保存在此浏览器' : '当前浏览器无法保存进度'}　<kbd>${controls.label('pause')}</kbd> 返回</p>
  </div>`
}
function settings(p: Profile, inTrial: boolean) {
  const s = p.settings
  const switcher = (key: 'shake' | 'flashes' | 'numbers' | 'touch' | 'muted', text: string) =>
    `<button class="switch-row" role="switch" data-do="toggle:${key}" aria-checked="${s[key]}"><span>${text}</span><i></i></button>`
  return `<div class="settings-view">
    <div class="inset">
      <div class="inv-top">声音 ${svg(s.muted ? 'muted' : 'volume')}</div>
      ${(['master', 'music', 'sfx'] as const)
        .map(
          (key, i) => `
        <label class="volume-label"><span>${['主音量', '背景音乐', '战斗音效'][i]}</span>
          <output>${Math.round(s[key] * 100)}%</output><input type="range" aria-label="${['主音量', '背景音乐', '战斗音效'][i]}" data-volume="${key}" min="0" max="100" value="${Math.round(s[key] * 100)}">
        </label>`,
        )
        .join('')}
      ${switcher('muted', '静音')}
    </div>
    <div class="inset">
      <div class="inv-top">操作与显示</div>
      <div class="scheme">
        <button class="${s.controls === 'classic' ? 'chosen' : ''}" data-do="keys:classic">方向键 + X</button>
        <button class="${s.controls === 'wasd' ? 'chosen' : ''}" data-do="keys:wasd">WASD + J</button>
      </div>
      ${switcher('shake', '打击震动')}${switcher('flashes', '战斗闪光')}${switcher('numbers', '伤害数字')}${switcher('touch', '始终显示虚拟摇杆')}
    </div>
    <footer>${action('导出存档', 'export')}${p.stale ? action('载入最新', 'latest', '', inTrial) : action('导入存档', 'import', '', inTrial)}<input type="file" accept=".json,application/json" id="save-file" hidden>
      ${p.stale ? '<span class="save-alert">其他页面已更新<br>自动保存已暂停</span>' : action('操作指南', 'tab:help')}${action('完成', 'back', 'primary')}</footer>
  </div>`
}
function help(c: Controls, style: HeroStyle, canLearn: boolean) {
  const names = skillText(style)
  const k = (id: Bind) => '<kbd>' + c.label(id) + '</kbd>'
  const row = (text: string, ...actions: Bind[]) =>
    '<div><span>' + text + '</span><b>' + actions.map(k).join(' ') + '</b></div>'
  return `<div class="help-view">
    <div class="bindings inset">
      <div class="inv-top">${c.usingGamepad ? '标准手柄' : '按键一览'} ${c.gamepadCount ? '<span>已连接 ' + c.gamepadCount + ' 只手柄</span>' : ''}</div>
      ${row('移动', 'left', 'up', 'down', 'right')}
      ${row('普攻 · 长按连续攻击', 'attack')}
      ${row('跳跃 / 空中攻击', 'jump', 'attack')}
      ${row('闪避', 'dash')}
      ${row('技能与奥义', ...SKILL_IDS)}
      ${row('生命 / 魔力药剂', 'hp', 'mp')}
      ${
        c.usingGamepad
          ? row('交互 / 选择', 'confirm') + row('菜单中返回', 'dash')
          : row('背包 / 技能 / 地图 / 委托', 'bag', 'skills', 'map', 'quests') +
            row('角色 / 双人 / 竞技 / 交互', 'heroes', 'party', 'arena', 'confirm')
      }
      ${row('暂停 / 关闭窗口', 'pause')}
    </div>
    <div class="tips inset">
      <div class="inv-top">战斗手册</div>
      ${
        style === 'astral'
          ? `<h3>星火回流</h3><p>长按 ${k('attack')} 自动对线，在远处连射。第三段星焰弹可贯穿敌人，首次命中额外恢复 ${ASTRAL.refundMp} 法力，并使普通技能冷却缩短 ${ASTRAL.refundTicks / 60} 秒。</p>`
          : style === 'thunder'
            ? '<h3>雷印连锁</h3><p>第三段普攻、空中踢击或命中技能可获得 1 枚雷印，完美闪避获得 2 枚。攒满 3 枚后，下个命中技能追加 140% 攻击力，并连锁至多两个目标。</p>'
            : `<h3>连招与追击</h3>
      <p>上下移动对准敌人。普攻接${names.rise.name} ${k('rise')} 挑飞敌人，接空中普攻，再用${names.slam.name} ${k('slam')} 收尾。</p>`
      }
      <h3>完美闪避</h3>
      <p>红色预警将满或法球即将命中时按 ${k('dash')}，可躲避伤害，恢复 15 法力与 18 ${resourceName(style)}。${resourceName(style)}满后按 ${k('ultimate')} 施放奥义。</p>
      <h3>${c.usingGamepad ? '手柄操作' : '鼠标、触屏与手柄'}</h3>
      <p>${c.usingGamepad ? '左摇杆或方向键移动，按 Start 打开菜单，A 确认，B 返回。L3 和 R3 表示按下左右摇杆。' : '点地面移动，点敌人追击，点图标出招。掉落自动拾取，清场后点传送门前进。支持标准手柄。'}</p>
    </div>
    <footer>${canLearn ? action('连招教学', 'tutorial') : ''}${action('游戏设置', 'tab:settings')}${action('知道了', 'back', 'primary')}</footer>
  </div>`
}
function settlement(s: Session, won: boolean) {
  const r = s.run
  const rewards = [
    ['击败敌人', r.kills],
    ['最高连击', r.combo],
    ['完美闪避', r.dodges],
    ['战斗用时', clock(r.ticks)],
  ]
  return `<div class="settlement ${won ? 'victory' : 'defeated'}">
    <div class="poster">
      <img src="${heroArt(s.style, 'victory')}" alt="${HEROES[s.style].name}">
      ${won ? '<div class="rank-mark">' + s.score + '</div>' : ''}
    </div>
    <div class="results">
      ${heading(won ? '讨伐成功' : '挑战失败')}
      <p>${s.mode.name} · ${s.stage.title}　${won ? (s.realm === 'sky' ? '苍穹火种已夺回' : '北海的冰雪已消融') : '重新整备，继续挑战'}</p>
      ${rule}
      <div class="records">${rewards.map(([label, v]) => '<div>' + label + '<b>' + v + '</b></div>').join('')}</div>
      <div class="rewards">${gold(r.gold)} <b>EXP +${r.xp}</b> <span>装备 × ${r.gearCount}</span></div>
      ${rule}
      ${
        won
          ? `<p class="unlock">${s.realm === 'sky' ? '已解锁第二章「冰潮海域」' : r.mode + 1 < MODES.length ? '已解锁「' + MODES[r.mode + 1].name + '」难度' : '已征服全部难度'}</p>
      <div class="stage-actions">${action('返回城镇', 'town')}${s.realm === 'sky' ? action('进入第二章', 'sail', 'primary') : action('再次挑战', 'replay', 'primary')}</div>
      <button data-do="tab:map" class="minor-link">选择区域与难度</button>`
          : `<div class="revive">${action('原地复活　' + (s.getUpCost ? gold(s.getUpCost) : '免费'), 'revive', 'primary')}</div>
      <div class="stage-actions">${action('返回城镇', 'town')}${action('重试本波', 'retry')}</div>`
      }
    </div>
  </div>`
}

function heroes(session: Session) {
  return `<div class="hero-select">
    ${HERO_IDS.map((style) => {
      const h = HEROES[style],
        current = session.style === style
      return `<div class="hero-choice ${style} inset ${current ? 'current' : ''}" role="group" aria-label="${h.name} · ${h.job}">
        <div class="hall"><img src="${heroArt(style, 'victory')}" alt="${h.name}"></div>
        <div class="hero-intro">
          <h3>${h.name} <small>${h.job}</small></h3>
          <div class="ability-preview">${SKILL_IDS.map((k) => art(skillIcon(style, k))).join('')}</div>
          <p><b>${h.trait}</b>　${h.text}</p>
        </div>
        ${action(current ? svg('check') + ' 当前出战' : '选择出战', 'select-hero:' + style, current ? '' : 'primary', current || !session.canSwap)}
      </div>`
    }).join('')}
    <p>${session.canSwap ? '全角色共享等级、装备和加点。转用专属武器时保留强化等级。' : '离开战斗、接战前或清场后可切换角色。'}</p>
  </div>`
}
function party(s: Session, v: Selection, c: Controls) {
  const guest = v.mate ?? otherStyle(s.style)
  const room = v.room
  const local = v.couch
  return `<div class="trial-lobby">
    <div class="trial-hero">
      <img class="left" src="${heroArt(s.style, 'victory')}" alt="${HEROES[s.style].name}">
      <img class="right" src="${heroArt(guest, 'victory')}" alt="${HEROES[guest].name}">
      <div class="trial-role host-role">1P　${HEROES[s.style].name}</div>
      <button class="trial-role" data-do="teammate" ${room ? 'disabled' : ''}>2P　${HEROES[guest].name}${!room ? '　切换 ' + svg('arrow') : ''}</button>
      <div class="trial-title">
        <h3>双王讨伐战</h3>
        <div>暮钟城垣　${svg('arrow')}　烬王祭坛　${svg('arrow')}　寒渊龙宫</div>
        <p>限时 4 分钟　·　统一 Lv.12　·　每关可救援一次</p>
        <span>通关奖励　${gold(TRIAL_REWARD.gold)}　EXP +${TRIAL_REWARD.xp}</span>
      </div>
    </div>
    <div class="trial-methods">
      <div class="inset">
        <h3>${art('party')} ${local ? '同屏双人' : '本地试炼'}</h3>
        ${local ? localKeys(c) : `<p>你将操控<b>${HEROES[s.style].name}</b>出战。让<b>${HEROES[guest].name}</b>自动协助，或与好友用键盘、手柄同屏挑战。</p>`}
        <div>${
          local
            ? action('返回', 'local:back') + action('开始同屏', 'begin:couch', 'primary')
            : action('同屏双人', 'local:couch') + action('电脑队友', 'begin:companion', 'primary')
        }</div>
      </div>
      ${networkBox(room)}
    </div>
    <p>单人冒险会暂停，试炼使用独立药剂。队友倒地时，坚持 7 秒即可救援。</p>
  </div>`
}

function teamHelp(c: Controls, s: Session) {
  const couch = s.partyMode === 'couch'
  return `<div class="help-view trial-help">
    <div class="bindings inset">
      <div class="inv-top">${couch ? '同屏双人' : '双人试炼'}</div>
      ${
        couch
          ? localKeys(c)
          : `<h3>${HEROES[s.style].name} · ${HEROES[s.style].job}</h3>
        ${[
          ['移动', 'left', 'up', 'down', 'right'],
          ['普攻 / 跳跃 / 闪避', 'attack', 'jump', 'dash'],
          ['生命 / 魔力药剂', 'hp', 'mp'],
          ['技能与奥义', ...SKILL_IDS],
          ['暂停', 'pause'],
        ]
          .map(
            ([label, ...keys]) =>
              '<div><span>' +
              label +
              '</span><b>' +
              keys.map((k) => '<kbd>' + c.label(k as Bind) + '</kbd>').join(' ') +
              '</b></div>',
          )
          .join('')}`
      }
      <p>点击地面移动，点击敌人追击。用闪避躲开红色预警，${resourceName(s.style)}满后可释放奥义。</p>
    </div>
    <div class="tips inset">
      <div class="inv-top">试炼规则</div>
      <h3>三场连战</h3><p>四分钟内依次突破城垣、祭坛和龙宫。每一关开始时回满生命与法力，补给跨关保留。</p>
      <h3>战场救援</h3><p>每位角色每关可获救一次。队友倒地后坚持 7 秒，即可将其救起。两人同时倒地则试炼结束。</p>
      <h3>${s.link ? '联机协作' : couch ? '共用视野' : '电脑队友'}</h3>
      <p>${s.link ? '任意一方都可以暂停战斗，超过三分钟会断开。队友断线后将由电脑接替。' : couch ? '两人共享同一个画面。保持距离，分别拦下两侧的敌人。' : '你开始行动时，队友会协助作战。长时间停止操作后，队友会回到你身旁。'}</p>
    </div>
    <footer>${action('游戏设置', 'tab:settings')}${action('知道了', 'back', 'primary')}</footer>
  </div>`
}

function teamResult(s: Session, won: boolean) {
  const t = s.trial!
  const records = [
    ['击败敌人', t.kills],
    ['最高连击', t.maxCombo],
    ['成功救援', t.revives],
    ['战斗用时', clock(t.elapsed)],
  ]
  return `<div class="settlement paired ${won ? 'victory' : 'defeated'}">
    <div class="poster">
      <img src="${heroArt(s.partner.style, 'victory')}" alt="${HEROES[s.partner.style].name}">
      <img src="${heroArt(s.style, 'victory')}" alt="${HEROES[s.style].name}">
    </div>
    <div class="results">
      ${heading(won ? '双王讨伐成功' : '试炼结束')}
      <p>${won ? '暮钟至寒渊　·　三关全胜' : (t.elapsed >= TRIAL_DURATION ? '时间耗尽' : '全队倒地') + '　·　' + s.stage.title}</p>
      ${rule}
      <div class="records">${records.map(([label, v]) => '<div>' + label + '<b>' + v + '</b></div>').join('')}</div>
      <div class="rewards">${won ? gold(TRIAL_REWARD.gold) + '<b>EXP +' + TRIAL_REWARD.xp + '</b>' : '本次试炼未消耗背包物品'}</div>
      ${rule}
      <p class="unlock">团队共造成 ${goldLabel(t.damage)} 点伤害</p>
      <div class="stage-actions">${action('再组一队', 'another')}${action('返回冒险', 'leave-trial', 'primary')}</div>
    </div>
  </div>`
}
