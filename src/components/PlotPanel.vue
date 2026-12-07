<script setup lang="ts">
import { computed } from 'vue'
import type { Plot } from '../core/types'
import { numberLabel } from '../core/workspace'

function chartScale(plot: Plot) {
  const values = plot.marks.flatMap(mark => [mark.value, mark.limit ?? mark.value])
  const lo = Math.min(0, ...values)
  const hi = Math.max(0, ...values)
  const size = hi - lo || 1
  return (value: number) => (value - lo) / size
}

const props = defineProps<{ plot: Plot }>()
const rows = computed(() => {
  const scale = chartScale(props.plot)
  const start = scale(0) * 100
  return props.plot.marks.slice(0, 12).map(mark => {
    const position = scale(mark.value) * 100
    return {
      ...mark,
      title: [mark.label, mark.group].filter(Boolean).join(' · '),
      fill: { left: Math.min(start, position) + '%', width: Math.abs(position - start) + '%' },
      limitStyle: mark.limit === undefined ? undefined : { left: 'min(calc(100% - 2px), ' + (scale(mark.limit) * 100) + '%)' },
    }
  })
})

// 横向标尺在图形下方占一条带，图形本体尺寸与坐标完全保持原样。
const RULER_BAND = 16
const diagram = computed(() => {
  const layout = props.plot.layout
  if (!layout?.ruler) return layout ? { layout, viewHeight: layout.height } : undefined
  const ruler = layout.ruler
  return {
    layout,
    ruler,
    viewHeight: layout.height + RULER_BAND,
    rightLabel: ruler.scaleVersion === 'v2'
      ? `右标线读数 ${numberLabel(ruler.rightLine.newMm)} mm（原尺同位置 ${numberLabel(ruler.rightLine.oldMm)} mm）`
      : `右标线读数 ${numberLabel(ruler.rightLine.oldMm)} mm`,
  }
})
</script>

<template>
  <figure class="plot" :data-variant="plot.variant">
    <figcaption>{{ plot.title }}<span class="chart-unit">{{ plot.unit }}</span></figcaption>
    <svg v-if="diagram" class="plot-diagram" :viewBox="'0 0 ' + diagram.layout.width + ' ' + diagram.viewHeight" role="img" :aria-label="plot.title">
      <g v-for="(block, index) in diagram.layout.blocks" :key="'block-' + index" :data-tone="block.tone">
        <title v-if="block.label">{{ block.label }}</title>
        <rect :x="block.x" :y="block.y" :width="block.width" :height="block.height" />
        <text v-if="block.label && block.width >= diagram.layout.width / 12" :x="block.x + block.width / 2" :y="block.y + block.height / 2"
          :font-size="diagram.layout.width / 43" text-anchor="middle" dominant-baseline="central">{{ block.label }}</text>
      </g>
      <polyline v-for="(path, index) in diagram.layout.paths" :key="'path-' + index" :data-tone="path.tone"
        :points="path.points.map(point => point.join(',')).join(' ')" />
      <g v-if="diagram.ruler" class="plot-ruler" :data-version="diagram.ruler.scaleVersion">
        <!-- 共用左零线：新旧标尺同一条物理线，读数恒为 0。 -->
        <line class="ruler-zero" :x1="diagram.ruler.zeroX" :y1="0" :x2="diagram.ruler.zeroX" :y2="diagram.layout.height + 2" />
        <text class="ruler-zero-label" :x="diagram.ruler.zeroX" :y="diagram.layout.height + 5" text-anchor="middle">零线 {{ numberLabel(diagram.ruler.zeroLabelMm) }}</text>
        <!-- 刻度位置沿用原几何，标签读数按当前标尺版本换算（高度不参与）。 -->
        <g v-for="(tick, index) in diagram.ruler.ticks" :key="'tick-' + index">
          <line class="ruler-tick" :x1="tick.x" :y1="diagram.layout.height" :x2="tick.x" :y2="diagram.layout.height + 3" />
          <text class="ruler-tick-label" :x="tick.x" :y="diagram.layout.height + 13" text-anchor="middle">{{ numberLabel(tick.labelMm) }}</text>
        </g>
        <text class="ruler-note" x="0" :y="diagram.viewHeight - 1.5">{{ diagram.rightLabel }}</text>
      </g>
    </svg>
    <p v-if="!plot.marks.length && !plot.layout">当前输入没有可绘制的数据。</p>
    <ol class="plot-list"><li v-for="(mark, index) in rows" :key="index" class="plot-row">
      <span :title="mark.title">{{ mark.label }}</span>
      <span class="track" aria-hidden="true"><span class="track-fill" :style="mark.fill" /><span v-if="mark.limitStyle" class="track-limit" :style="mark.limitStyle" /></span>
      <output>{{ numberLabel(mark.value) }}</output>
    </li></ol>
    <small v-if="plot.marks.length > 12">展示前 12 项，完整发现见下方和导出文件。</small>
  </figure>
</template>
