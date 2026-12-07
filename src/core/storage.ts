import { meta } from './workspace'
import { LEGACY_SCALE_VERSION } from '../domain/scale'
import type { HorizontalScaleVersion, State } from './types'

const key = meta.slug + ':workspace:v1'
const scaleVersions: HorizontalScaleVersion[] = ['v1', 'v2']

export function readState(): State | undefined {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (!data || !Array.isArray(data.items) || !Array.isArray(data.runs) || !Array.isArray(data.handoffs)) return
    if (!['operator', 'reviewer', 'reader'].includes(data.role)) return
    // 横向标尺版本只接受已登记的两版；老工作区或异常值一律回到原尺，绝不猜测成新尺。
    const scaleVersion: HorizontalScaleVersion = scaleVersions.includes(data.scaleVersion) ? data.scaleVersion : LEGACY_SCALE_VERSION
    return { ...data, scaleVersion }
  } catch {
    return undefined
  }
}

export function writeState(state: State) {
  try {
    // 单次写入整体落盘：换尺与状态更新在同一个提交里，要么整副模都到新版，要么保持原版，不存在半副模。
    localStorage.setItem(key, JSON.stringify(state))
    return ''
  } catch {
    return '浏览器无法保存本次更改，请释放存储空间后重试，或先导出交接凭证。'
  }
}
