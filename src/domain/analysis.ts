import type { Finding, HorizontalScaleVersion, Item, Parameters, PlotPath, PlotRuler, Result, Tone } from '../core/types'
import { LEGACY_SCALE_VERSION, NEW_RIGHT_LINE_MM, OLD_RIGHT_LINE_MM, toScaleMm } from './scale'

type Section = { item: Item; z: number; left: number; right: number }
type Span = { start: Section; end: Section; worst: number; tone: Tone }
const mm = (value: number) => `${Number(value.toFixed(2))} mm`
const degree = (value: number) => `${Number(value.toFixed(2))}°`
/** 左零线在原始量点坐标中的位置（新旧标尺共用同一条物理零线）。 */
const ZERO_X = 0

/** 在原始量点单位下选一个合适的整刻度步长，使横向标尺约有 5–9 格。几何步长与标尺版本无关。 */
function rulerStep(span: number) {
  const target = span / 7 || 1
  const base = 10 ** Math.floor(Math.log10(target))
  for (const candidate of [1, 2, 5, 10]) {
    if (candidate * base >= target) return candidate * base
  }
  return 10 * base
}

function outline(sections: Section[], spans: Span[], scaleVersion: HorizontalScaleVersion): Result['plot']['layout'] {
  if (!sections.length) return undefined
  const minimumX = Math.min(...sections.map(section => section.left))
  const maximumX = Math.max(...sections.map(section => section.right))
  const width = maximumX - minimumX
  const base = Math.min(...sections.map(section => section.z))
  const top = Math.max(...sections.map(section => section.z))
  const y = (z: number) => top - z + 3
  const paths: PlotPath[] = sections.map(section => ({
    points: [[section.left - minimumX + 3, y(section.z)], [section.right - minimumX + 3, y(section.z)]],
    tone: 'neutral',
  }))
  for (const span of spans) {
    for (const side of ['left', 'right'] as const) {
      paths.push({ points: [[span.start[side] - minimumX + 3, y(span.start.z)], [span.end[side] - minimumX + 3, y(span.end.z)]], tone: span.tone })
    }
  }
  // 横向标尺只换读数、不换几何：刻度位置仍是原始量点坐标，标签按当前标尺版本换算。
  const step = rulerStep(width)
  const ticks = []
  for (let stored = Math.ceil(minimumX / step) * step; stored <= maximumX + 1e-9; stored += step) {
    ticks.push({ x: stored - minimumX + 3, stored, labelMm: toScaleMm(stored, scaleVersion) })
  }
  const ruler: PlotRuler = {
    scaleVersion,
    factor: toScaleMm(1, scaleVersion),
    zeroX: ZERO_X - minimumX + 3,
    zeroLabelMm: toScaleMm(ZERO_X, scaleVersion),
    ticks,
    rightLine: { oldMm: OLD_RIGHT_LINE_MM, newMm: NEW_RIGHT_LINE_MM },
  }
  return { width: width + 6, height: top - base + 6, paths, ruler }
}

export function evaluate(items: Item[], p: Parameters, scaleVersion: HorizontalScaleVersion = LEGACY_SCALE_VERSION): Result {
  const towardsTop = p.direction === '向顶口'
  const tolerance = Number(p.tolerance)
  const minimumAngle = Number(p.minAngle)
  const plot: Result['plot'] = { title: '量点平面轮廓和侧壁角', unit: '°', variant: 'line', marks: [], scaleVersion }
  if (!(Number.isFinite(tolerance + minimumAngle) && tolerance >= 0 && minimumAngle >= 0 && minimumAngle < 90)) {
    return { headline: '请复核脱模参数', summary: '允许偏差不得为负，侧壁角目标须介于 0 和 90° 之间，且不能等于 90°。', metrics: [], findings: [], plot }
  }

  const sections: Section[] = items.map(item => ({
    item, z: Number(item.values.z), left: Number(item.values.left), right: Number(item.values.right),
  })).sort((a, b) => towardsTop ? a.z - b.z : b.z - a.z)
  const malformed: Finding[] = []
  for (const [index, section] of sections.entries()) {
    if (!(Number.isFinite(section.z + section.left + section.right) && section.z >= 0 && section.right > section.left)) {
      malformed.push({ id: section.item.id, title: section.item.name, value: '量点无效', detail: '需有非负轴向位置，右缘应在左缘右侧。', tone: 'warn' })
    } else if (index && section.z === sections[index - 1]?.z) {
      malformed.push({ id: section.item.id, title: section.item.name, value: '同高量点重复', detail: '同一轴向位置只能保留一条截面。', tone: 'warn' })
    }
  }
  if (malformed.length || sections.length < 2) {
    return {
      headline: malformed.length ? '请先修正截面量点' : '至少需要两道有效截面',
      summary: '以同一参考轴录入不同高度的轮廓左右缘，再选择拔模方向。',
      metrics: [], findings: malformed, plot: malformed.length ? plot : { ...plot, layout: outline(sections, [], scaleVersion) },
    }
  }

  const spanRows: Span[] = []
  const findings: Finding[] = []
  let undercuts = 0
  let shallow = 0
  let smallest = 90
  const epsilon = 1e-9
  for (let index = 1; index < sections.length; index++) {
    const start = sections[index - 1]
    const end = sections[index]
    if (!start || !end) continue
    const distance = Math.abs(end.z - start.z)
    const leftExpansion = start.left - end.left
    const rightExpansion = end.right - start.right
    const leftAng = Math.atan2(leftExpansion, distance) * 180 / Math.PI
    const rightAng = Math.atan2(rightExpansion, distance) * 180 / Math.PI
    const worst = Math.min(leftAng, rightAng)
    const leftCatches = leftExpansion < -tolerance - epsilon
    const rightCatches = rightExpansion < -tolerance - epsilon
    const catches = leftCatches || rightCatches
    const weak = !catches && worst < minimumAngle - epsilon
    if (catches) undercuts++
    if (weak) shallow++
    smallest = Math.min(smallest, worst)
    const sides = leftCatches && rightCatches ? '双侧倒扣' : leftCatches ? '左侧倒扣' : '右侧倒扣'
    spanRows.push({ start, end, worst, tone: catches ? 'warn' : weak ? 'neutral' : 'good' })
    findings.push({
      id: end.item.id, title: `${start.item.name} → ${end.item.name}`, value: catches ? sides : weak ? '斜度偏小' : '双侧可通过',
      detail: `轴距 ${mm(distance)}，左右缘相对外扩量 ${mm(leftExpansion)} / ${mm(rightExpansion)}，侧壁角 ${degree(leftAng)} / ${degree(rightAng)}。`,
      tone: catches || weak ? 'warn' : 'good',
    })
  }
  return {
    headline: undercuts ? `发现 ${undercuts} 段倒扣` : shallow ? `无倒扣，${shallow} 段斜度偏小` : '剖面满足拔模条件',
    summary: `按${towardsTop ? '向顶口' : '向模底'}的拔模方向校核相邻量点。剖面图上的警示线段为倒扣；角度以轴线为零度，负值表示侧壁回收。`,
    metrics: [
      { label: '倒扣段', value: `${undercuts} / ${spanRows.length}`, detail: `允许测量偏差 ${mm(tolerance)}` },
      { label: '角度偏小段', value: `${shallow} 段`, detail: `侧壁目标不小于 ${degree(minimumAngle)}` },
      { label: '最小侧壁角', value: degree(smallest), detail: '相邻截面中左右侧角度的最小值' },
    ],
    findings,
    plot: {
      ...plot,
      marks: spanRows.map(span => ({ label: span.end.item.name, value: span.worst, limit: minimumAngle })),
      layout: outline(sections, spanRows, scaleVersion),
    },
  }
}
