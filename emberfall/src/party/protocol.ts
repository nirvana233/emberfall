import type { HeroStyle } from '../combat'
import type { Seat } from './trial'
/** Bump when the shared tick format or simulation changes. */
export const TRIAL_VERSION = 4
export const TRIAL_PATH = '/party/v1'
export type ClientMsg =
  | { kind: 'host'; duel?: boolean; version: number; style: HeroStyle; partner?: HeroStyle }
  | { kind: 'join'; duel?: boolean; version: number; code: string }
  | { kind: 'pause'; value: boolean }
  | { kind: 'input'; mask: number }
export type ServerMsg =
  | { kind: 'lobby'; code: string }
  | { kind: 'start'; duel?: boolean; seed: number; style: HeroStyle; partner: HeroStyle; seat: Seat }
  | { kind: 'frames'; start: number; inputs: number[]; checksum?: number }
  | { kind: 'paused'; value: boolean }
  | { kind: 'done'; draw?: boolean; won: boolean; checksum: number }
  | {
      kind: 'end'
      reason: 'departed' | 'timeout' | 'missing' | 'version' | 'capacity' | 'busy' | 'bad' | 'mode'
    }
