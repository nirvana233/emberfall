import type { Session } from '../game/session'
import { BLESSINGS, SEALS, TOWER_AREAS, TOWER_NAMES, TOWER_TOP, type Tower } from '../game/tower'
import { clock, HEROES, heroArt } from '../game/content'
import { art, gold, action, heading, rule, sceneBackdrop } from './window-parts'
import { svg } from './svg'

export function towerView(s: Session) {
  const record = s.profile.data.tower,
    q = record.checkpoint
  const hero = q?.style ?? s.style
  return `<div class="tower-entry">
    <div class="tower-poster inset" style="--sky:url('${sceneBackdrop('zenith')}')">
      ${art('bless-' + (record.wins ? 'medal' : 'tower'))}
      <h3>${record.wins ? '星穹征服者' : '逐星之路'}</h3>
      <p>每过一层选取星辰祝福<br>冲破十二层星界，赢取神话装备</p>
      ${rule}
      <span>最高层数<b>${record.best} / ${TOWER_TOP}</b></span>
      <span>登顶次数<b>${record.wins}</b></span>
      <span>最快登顶<b>${record.time ? clock(record.time) : '—'}</b></span>
    </div>
    <div class="tower-journey">
      <div class="tower-info">
        <span>${HEROES[hero].name}　Lv.${s.profile.data.level}</span>
        <b>${q ? '已保存 · 第 ' + (q.picked.length + 1) + ' 层' + (q.completed > q.picked.length ? '待选祝福' : '入口') : '单人挑战 · 推荐 Lv.7 以上'}</b>
      </div>
      ${TOWER_AREAS.map(
        (id, i) => `<div class="sky-strip" style="--sky:url('${sceneBackdrop(id)}')">
        <span><b>${i * 4 + 1}–${i * 4 + 4}</b> 层</span><h3>${TOWER_NAMES[i]}</h3>
        <div>${art(['chest', 'trophy', 'frostgem'][i])}${['稀有', '传说', '神话'][i]}装备</div>
      </div>`,
      ).join('')}
      <p>每四层挑战一位首领。继承装备与技能，药剂独立。暂离后从本层起点继续，倒下后本轮祝福消散，已获奖励保留。</p>
      <div class="stage-actions">${q ? action('重新挑战', 'tower-reset') + action('继续登塔', 'tower-resume', 'primary') : action('开始登塔', 'tower-start', 'primary')}</div>
    </div>
  </div>`
}

export function blessingView(s: Session) {
  const t = s.tower!,
    r = t.run,
    h = s.player
  return `<div class="blessing-choice">
    <div class="blessing-top"><span>第 ${r.completed} 层已通过</span>
      <b>生命　${Math.ceil(r.life * h.maxHp)} / ${h.maxHp}</b>
      <span>下一层　${t.stages[r.completed].title}</span>
    </div>
    <div class="blessing-deck">${t.options
      .map((id) => {
        const item = BLESSINGS[id]
        return `<button class="blessing-card inset" style="--tint:${item.tint}" data-do="choose:${id}">
        <span class="seal-orbit">${art('bless-' + id)}</span>
        <div class="seal-text"><h3>${item.name}</h3><b>Lv.${t.count(id) + 1} / ${item.limit}</b>
          <p>${item.description}</p></div>
        <div class="choose-seal">选择祝福 ${svg('arrow')}</div>
      </button>`
      })
      .join('')}</div>
    <footer><p>选择后进入下一层，恢复 15% 生命和 36% 法力。</p>${action('暂离星塔', 'leave-trial')}</footer>
  </div>`
}

export function boonView(s: Session) {
  const t = s.tower!,
    stats = s.combat.stats,
    h = s.player
  const data = SEALS.filter((id) => t.count(id) > 0)
  return `<div class="boon-view">
    <div class="tower-info"><b>第 ${t.index + 1} 层 · ${s.place.title}</b><span>攻击 ${stats.atk}　防御 ${stats.def}　暴击率 ${Number((stats.crit * 100).toFixed(2))}%　生命 ${h.maxHp}</span></div>
    <div class="boon-list">${
      data.length
        ? data
            .map((id) => {
              const item = BLESSINGS[id]
              return `<div class="inset">${art('bless-' + id)}<div><h3 style="color:${item.tint}">${item.name}　Lv.${t.count(id)}</h3><p>${item.description}</p></div></div>`
            })
            .join('')
        : `<div class="empty-boon">${art('bless-tower')}<p>通过第一层后获得首个祝福</p></div>`
    }</div>
    <footer><p>同名祝福每升一级，叠加一次所列效果。</p>${action('返回', 'back', 'primary')}</footer>
  </div>`
}
export function towerStatus(t: Tower) {
  const items = SEALS.filter((id) => t.count(id) > 0)
  return `<button class="tower-status" data-action="boons">
    <span>${art('bless-tower')} 星辰祝福　${t.index} ${svg('arrow')}</span>
    ${items.length ? '<div>' + items.map((id) => art('bless-' + id)).join('') + '</div>' : '<p>通过本层后，可选择祝福</p>'}
  </button>`
}
export function towerResult(s: Session, won: boolean) {
  const r = s.tower!.run
  const metrics = [
    ['通过层数', r.completed + ' / ' + TOWER_TOP],
    ['最高连击', r.combo],
    ['击败敌人', r.kills],
    ['挑战用时', clock(r.ticks)],
  ]
  return `<div class="settlement spire-result ${won ? 'victory' : 'defeated'}" style="--sky:url('${sceneBackdrop(s.stage.id)}')">
    <div class="poster"><img src="${heroArt(s.style, 'victory')}" alt="${HEROES[s.style].name}">
    ${won ? art('bless-medal', 'winner-medal') : ''}</div>
    <div class="results">
      ${heading(won ? '登顶星穹' : '星塔止步')}
      <p>星陨之塔　·　${s.stage.title}</p>
      ${rule}
      <div class="records">${metrics.map(([name, value]) => '<div>' + name + '<b>' + value + '</b></div>').join('')}</div>
      <div class="rewards">${gold(r.gold)} <b>EXP +${r.xp}</b> <span>累计奖励</span></div>
      ${rule}
      <p class="unlock">${won ? '已获星穹勋章　·　最高纪录 ' + clock(s.profile.data.tower.time) : '本轮祝福消散，已获奖励保留'}</p>
      <div class="stage-actions">${action('再登星塔', 'tower-again')}${action('返回冒险', 'leave-trial', 'primary')}</div>
    </div>
  </div>`
}
