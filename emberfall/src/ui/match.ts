import type { Controls } from '../game/input'
import { supportsOnline } from '../party/link'
import { art, action } from './window-parts'

export const localKeys = (c: Controls, duel = false) =>
  c.gamepadCount
    ? `<div class="pair-keys"><b>1P</b><span>${c.gamepadCount > 1 ? '第一只手柄 · 左摇杆移动，X A B 操作' : 'WASD 移动　J K L 操作　Q E R F U I 技能'}</span>
    <b>2P</b><span>手柄 · 左摇杆移动　X A B 操作<br>Y RB LB RT LT R3 技能${duel ? '' : '　L3 / View 药剂'}</span></div>`
    : `<div class="pair-keys"><b>1P</b><span>WASD 移动　J K L 普攻 / 跳跃 / 闪避<br>Q E R F U I 技能${duel ? '' : '　1 / 2 药剂'}</span>
  <b>2P</b><span>方向键移动　数字键盘 1 / 2 / 3 操作<br>数字键盘 4 至 9 技能${duel ? '' : '　0 / . 药剂'}</span></div>`

export function networkBox(room?: string, duel = false) {
  const offline = duel ? '离线版可与电脑或同屏好友切磋。' : '离线版可选择电脑队友和同屏双人。'
  const use = duel ? '对战' : '组队'
  return `<div class="inset network">
    <h3>${art('crystal')} ${duel ? '好友对战' : '联机房间'}</h3>
    ${
      !supportsOnline()
        ? '<p>请在联网版中创建或加入房间。' + offline + '</p>'
        : room
          ? room === 'waiting'
            ? `<p role="status">正在连接房间…</p><div>${action('取消', 'cancel-room')}</div>`
            : `<div class="invite">房间号 <b id="party-code">${room}</b></div>
      <p role="status">等待同一服务器上的${duel ? '对手' : '队友'}加入　·　保留 5 分钟</p>
      <div>${action('取消等待', 'cancel-room')}${action('复制房间号', 'copy-room', 'primary')}</div>`
          : `<p>在同一服务器上输入房间号${use}。加入者使用房主指定的 2P 角色。</p>
      <div class="join-code">${action('创建房间', 'host')}
        <input id="join-number" type="text" maxlength="6" inputmode="numeric" autocomplete="off" placeholder="6 位房间号" aria-label="6 位房间号">
        ${action('加入', 'join', 'primary')}</div>`
    }
  </div>`
}
