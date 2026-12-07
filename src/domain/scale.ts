import type { HorizontalScaleVersion, ScalePreview } from '../core/types'

/**
 * 横向标尺版本。
 *
 * v1：原图横向标尺。左零线在 0，右标线在同一物理位置读作 100 mm。
 * v2：换尺后的整副模横向标尺。左零线仍在 0，右标线物理位置不动，读作 101 mm。
 *
 * 换尺只改「横向读数口径」，不改任何实测量点，也不移动屏幕上的物理图形：
 * 左零线共用、右标线物理位置重合，所以新旧图叠图时两根标线都贴合。
 * 高度（轴向 z）始终沿用原尺，不参与横向换算。
 */

/** 左零线的读数（两个版本共用同一条线）。 */
export const ZERO_LINE_MM = 0
/** 旧标尺（v1）右标线读数。 */
export const OLD_RIGHT_LINE_MM = 100
/** 新标尺（v2）右标线读数。 */
export const NEW_RIGHT_LINE_MM = 101
/** 卡尺实测、与旧图一致的顶口宽度（旧标尺读数）。 */
export const CALIPER_TOP_WIDTH_MM = 50
/** 旧标尺即原始量点单位，换算系数恒为 1。 */
export const LEGACY_SCALE_VERSION: HorizontalScaleVersion = 'v1'
/** 换尺后整副模统一启用的标尺版本。 */
export const TARGET_SCALE_VERSION: HorizontalScaleVersion = 'v2'

type ScaleSpec = {
  version: HorizontalScaleVersion
  label: string
  /** 1 个原始量点单位（旧 mm）在该标尺上读作多少 mm。 */
  mmPerStoredUnit: number
  /** 该标尺右标线的读数（mm），物理位置与旧右标线完全相同。 */
  rightLineMm: number
}

export const SCALE_SPECS: Record<HorizontalScaleVersion, ScaleSpec> = {
  v1: { version: 'v1', label: '原尺（右标线 100 mm）', mmPerStoredUnit: 1, rightLineMm: OLD_RIGHT_LINE_MM },
  v2: { version: 'v2', label: '新横向标尺（右标线 101 mm）', mmPerStoredUnit: NEW_RIGHT_LINE_MM / OLD_RIGHT_LINE_MM, rightLineMm: NEW_RIGHT_LINE_MM },
}

export const SCALE_VERSIONS = Object.values(SCALE_SPECS)

/** 原始量点（v1 单位）横向读数 -> 指定标尺上的横向读数。高度方向永不调用。 */
export function toScaleMm(storedUnit: number, version: HorizontalScaleVersion): number {
  return storedUnit * SCALE_SPECS[version].mmPerStoredUnit
}

/** 指定标尺横向读数 -> 原始量点（v1 单位）。用于把标线读数定位回原图形坐标系。 */
export function toStoredUnit(scaleMm: number, version: HorizontalScaleVersion): number {
  return scaleMm / SCALE_SPECS[version].mmPerStoredUnit
}

/**
 * 换尺预演。只做读数口径推算，不写任何状态、不改动量点。
 *
 * 关键结论：
 * - 左零线：两版共用，读数都是 0，物理位置差 0。
 * - 右标线：物理位置保持不动（叠图差 0），读数由 100 mm 改为 101 mm，读数 +1 mm。
 * - 顶口：实测 50 mm 的物理宽度不动，新标尺读作 50.5 mm，读数 +0.5 mm；
 *   卡尺对模时实物宽度仍是 50 mm（图形未缩放），保住实测宽度。
 */
export function previewScaleChange(): ScalePreview {
  const factor = SCALE_SPECS.v2.mmPerStoredUnit
  const newTopWidth = CALIPER_TOP_WIDTH_MM * factor
  return {
    factor,
    verticalFactor: 1,
    zeroLine: { stored: ZERO_LINE_MM, oldMm: ZERO_LINE_MM, newMm: ZERO_LINE_MM, labelDelta: 0, physicalOffset: 0 },
    rightLine: {
      stored: OLD_RIGHT_LINE_MM,
      oldMm: OLD_RIGHT_LINE_MM,
      newMm: NEW_RIGHT_LINE_MM,
      labelDelta: NEW_RIGHT_LINE_MM - OLD_RIGHT_LINE_MM,
      physicalOffset: 0,
    },
    topWidth: {
      physicalMm: CALIPER_TOP_WIDTH_MM,
      oldMm: CALIPER_TOP_WIDTH_MM,
      newMm: newTopWidth,
      labelDelta: newTopWidth - CALIPER_TOP_WIDTH_MM,
    },
  }
}
