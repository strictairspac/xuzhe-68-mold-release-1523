import { fields, seedRecords } from '../domain/records'
import { controls } from '../domain/controls'
import { readState, writeState } from './storage'
import { evaluate } from '../domain/analysis'
import { validateFields } from './validation'
import { LEGACY_SCALE_VERSION, TARGET_SCALE_VERSION } from '../domain/scale'
import type { HorizontalScaleVersion, Item, Parameters, Role, Snapshot, State } from './types'

export function createWorkspace() {
  let current: State = readState() ?? { items: structuredClone(seedRecords), runs: [], handoffs: [], role: 'operator' }
  // 缺省按原尺出图，老工作区与全新工作区口径一致。
  current = { ...current, scaleVersion: current.scaleVersion ?? LEGACY_SCALE_VERSION }
  const observers = new Set<() => void>()
  // 换尺进行中标记：同一次启用未完成落盘前，重试不会再叠加一次。
  let scaleSwitchPending = false

  function commit(next: State) {
    const error = writeState(next)
    if (!error) {
      current = next
      for (const refresh of observers) refresh()
    }
    return error
  }

  return {
    state: () => current,
    subscribe(refresh: () => void) {
      observers.add(refresh)
      return () => { observers.delete(refresh) }
    },
    role(role: Role) { return commit({ ...current, role }) },
    /**
     * 预演后由用户确认才调用。整副模在同一提交里切到目标标尺版本：
     * - 量点（实物理尺寸）一律不动，横向只切换读数口径，所以重复调用不会二次缩放；
     * - 已处于目标版本时直接幂等返回，重试不重复处理；
     * - 中断恢复后以落盘版本为准：落盘仍是旧版就只认旧版，可再次确认启用；落盘已是新版则整模只认新版。
     */
    applyScale(target: HorizontalScaleVersion = TARGET_SCALE_VERSION) {
      if (scaleSwitchPending) return '横向标尺切换仍在进行，请勿重复提交，恢复后整副模只认同一版。'
      if (current.scaleVersion === target) return ''
      scaleSwitchPending = true
      try {
        // 不触碰 items/runs/handoffs：换尺只改全模统一的版本号，旧签发记录随自身快照仍按原尺复现。
        const error = commit({ ...current, scaleVersion: target })
        return error
      } finally {
        scaleSwitchPending = false
      }
    },
    save(source: Item) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      const item = { ...source, name: source.name.trim(), group: source.group.trim(), values: { ...source.values } }
      if (!item.name || !item.group) return '请填写记录名称和分组。'
      const error = validateFields(fields, item.values)
      if (error) return error
      if (!item.id) return commit({ ...current, items: [...current.items, { ...item, id: crypto.randomUUID() }] })
      return commit({ ...current, items: current.items.map(existing => existing.id === item.id ? item : existing) })
    },
    remove(id: string) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      return commit({ ...current, items: current.items.filter(item => item.id !== id) })
    },
    run(parameters: Parameters, scenario: string, selected: string[]) {
      if (current.role === 'reader') return '访客仅可查看已有结论。'
      const items = current.items.filter(item => selected.includes(item.id))
      if (!items.length) return '请至少选择一条记录。'
      const error = validateFields(controls, parameters)
      if (error) return error
      try {
        const run: Snapshot = {
          id: crypto.randomUUID(),
          at: new Date().toISOString(),
          scenario,
          parameters: { ...parameters },
          inputs: items.map(item => item.name + ' · ' + item.id),
          result: evaluate(items, parameters),
          // 记录出图时的横向标尺版本；新演算随当前整模版本，老记录仍保留各自版本。
          scaleVersion: current.scaleVersion ?? LEGACY_SCALE_VERSION,
        }
        return commit({ ...current, runs: [run, ...current.runs] })
      } catch {
        return '演算未完成，请检查当前输入和参数。'
      }
    },
    sign(runId: string, note: string) {
      if (current.role !== 'reviewer') return '请切换到复核员后签发。'
      if (!note.trim()) return '请填写交接说明。'
      if (!current.runs.some(run => run.id === runId)) return '这份演算记录已经不存在。'
      if (current.handoffs.some(handoff => handoff.runId === runId)) return '这份记录已签发。'
      const handoffs = [{ runId, at: new Date().toISOString(), note: note.trim() }, ...current.handoffs]
      return commit({ ...current, handoffs })
    },
  }
}

export const workspace = createWorkspace()
