export type InputValue = string | number
export type Field = { key: string; label: string; type: 'number' | 'text' | 'select'; unit?: string; min?: number; max?: number; step?: number; options?: string[] }
export type Item = { id: string; name: string; group: string; values: Record<string, InputValue>; note: string }
export type Scenario = { name: string; description: string; values: Record<string, InputValue> }
export type Tone = 'good' | 'warn' | 'neutral'
export type Finding = { id: string; title: string; detail: string; value: string; tone: Tone }
export type Metric = { label: string; value: string; detail: string }
export type Mark = { label: string; value: number; limit?: number; group?: string }
export type PlotBlock = { x: number; y: number; width: number; height: number; label?: string; tone?: Tone }
export type PlotPath = { points: [number, number][]; tone?: Tone }
export type PlotRulerTick = { x: number; stored: number; labelMm: number }
/** 横向标尺：几何坐标一律沿用原始量点，标签读数按当前标尺版本换算；高度方向不出现标尺换算。 */
export type PlotRuler = {
  scaleVersion: HorizontalScaleVersion
  factor: number
  zeroX: number
  zeroLabelMm: number
  ticks: PlotRulerTick[]
  rightLine: { oldMm: number; newMm: number }
}
export type PlotLayout = { width: number; height: number; blocks?: PlotBlock[]; paths?: PlotPath[]; ruler?: PlotRuler }
export type Plot = { title: string; unit: string; marks: Mark[]; variant: 'bars' | 'line' | 'range' | 'matrix' | 'stack'; layout?: PlotLayout; scaleVersion?: HorizontalScaleVersion }
export type Result = { headline: string; summary: string; metrics: Metric[]; findings: Finding[]; plot: Plot }
export type Parameters = Record<string, InputValue>

export type Role = 'operator' | 'reviewer' | 'reader'
/** 横向标尺版本：v1 为原尺（右标线 100 mm），v2 为换尺后的整副模统一标尺（右标线 101 mm）。 */
export type HorizontalScaleVersion = 'v1' | 'v2'
export type ScaleLinePreview = { stored: number; oldMm: number; newMm: number; labelDelta: number; physicalOffset: number }
export type ScaleWidthPreview = { physicalMm: number; oldMm: number; newMm: number; labelDelta: number }
export type ScalePreview = {
  factor: number
  verticalFactor: number
  zeroLine: ScaleLinePreview
  rightLine: ScaleLinePreview
  topWidth: ScaleWidthPreview
}
export type Snapshot = {
  id: string
  at: string
  scenario: string
  parameters: Parameters
  inputs: string[]
  result: Result
  /** 该次演算出图时所用的横向标尺版本；旧记录缺省按原尺 v1 复现。 */
  scaleVersion?: HorizontalScaleVersion
}
export type Handoff = { runId: string; at: string; note: string }
export type State = {
  items: Item[]
  runs: Snapshot[]
  handoffs: Handoff[]
  role: Role
  /** 整副模当前统一启用的横向标尺版本；老工作区缺省为原尺 v1。 */
  scaleVersion?: HorizontalScaleVersion
}
