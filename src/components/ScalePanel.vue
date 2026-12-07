<script setup lang="ts">
import { computed, ref } from 'vue'
import { useWorkspace, workspace } from '../store'
import { previewScaleChange, SCALE_SPECS, TARGET_SCALE_VERSION } from '../domain/scale'
import { numberLabel } from '../core/workspace'

const app = useWorkspace()
const preview = previewScaleChange()
const confirmed = ref(false)
const feedback = ref('')

const activeVersion = computed(() => app.state.scaleVersion ?? 'v1')
const applied = computed(() => activeVersion.value === TARGET_SCALE_VERSION)
const readOnly = computed(() => app.state.role === 'reader')
const factorText = computed(() => numberLabel(preview.factor))

function enable() {
  if (!confirmed.value) {
    feedback.value = '请先勾选确认预演读数，再启用新横向标尺。'
    return
  }
  // 幂等：已是新版直接返回；恢复后若落盘仍是旧版，再次确认即可，整副模只认同一版。
  const error = workspace.applyScale(TARGET_SCALE_VERSION)
  feedback.value = error
  if (!error) {
    confirmed.value = false
    feedback.value = applied.value ? '新横向标尺已在整副模统一启用，量点与图形未缩放。' : '已提交，请刷新后核对落盘版本。'
  }
}

function rollback() {
  confirmed.value = false
  feedback.value = workspace.applyScale('v1') || '已回到原尺（右标线 100 mm）。'
}
</script>

<template>
  <section class="panel scale-panel" data-testid="scale-panel">
    <div class="actions">
      <h2>整副模横向标尺</h2>
      <StatusPill :tone="applied ? 'good' : 'neutral'">{{ applied ? '已换新尺 v2' : '当前原尺 v1' }}</StatusPill>
    </div>
    <p>换尺只改横向读数口径，<strong>不缩放任何量点与图形</strong>：新旧图共用左零线、右标线物理位置重合，叠图找倒扣时两根标线都贴合；卡尺对模时实物宽度不变。高度方向始终沿用原尺。</p>

    <dl class="scale-preview">
      <div>
        <dt>右标线（叠图贴合）</dt>
        <dd>
          <strong>{{ numberLabel(preview.rightLine.oldMm) }} → {{ numberLabel(preview.rightLine.newMm) }} mm</strong>
          <small>读数差 +{{ numberLabel(preview.rightLine.labelDelta) }} mm；物理位置差 {{ numberLabel(preview.rightLine.physicalOffset) }} mm，新旧标线重合。</small>
        </dd>
      </div>
      <div>
        <dt>顶口宽度（卡尺实测）</dt>
        <dd>
          <strong>{{ numberLabel(preview.topWidth.oldMm) }} → {{ numberLabel(preview.topWidth.newMm) }} mm（图上读数）</strong>
          <small>图上读数变宽 +{{ numberLabel(preview.topWidth.labelDelta) }} mm；实物仍为 {{ numberLabel(preview.topWidth.physicalMm) }} mm，与卡尺实测一致，未做几何缩放。</small>
        </dd>
      </div>
      <div>
        <dt>左零线 / 横向比例</dt>
        <dd>
          <strong>共用零线 {{ numberLabel(preview.zeroLine.newMm) }} mm · 横向系数 ×{{ factorText }}</strong>
          <small>全模横向同一比例 ×{{ factorText }}；高度系数 ×{{ numberLabel(preview.verticalFactor) }}，照旧。</small>
        </dd>
      </div>
    </dl>

    <table class="scale-table">
      <thead><tr><th>版本</th><th>左零线</th><th>右标线读数</th><th>顶口 50 mm 实宽读作</th><th>状态</th></tr></thead>
      <tbody>
        <tr :data-active="activeVersion === 'v1'">
          <td>v1 原尺</td><td>0 mm</td><td>{{ numberLabel(SCALE_SPECS.v1.rightLineMm) }} mm</td>
          <td>{{ numberLabel(preview.topWidth.oldMm) }} mm</td><td>{{ activeVersion === 'v1' ? '启用中' : '历史' }}</td>
        </tr>
        <tr :data-active="activeVersion === 'v2'">
          <td>v2 新横向标尺</td><td>0 mm</td><td>{{ numberLabel(SCALE_SPECS.v2.rightLineMm) }} mm</td>
          <td>{{ numberLabel(preview.topWidth.newMm) }} mm</td><td>{{ activeVersion === 'v2' ? '启用中' : '待确认' }}</td>
        </tr>
      </tbody>
    </table>

    <label v-if="!applied" class="scale-confirm">
      <input type="checkbox" v-model="confirmed" :disabled="readOnly" />
      已核对预演：右标线读数差 +{{ numberLabel(preview.rightLine.labelDelta) }} mm、顶口图上读作 {{ numberLabel(preview.topWidth.newMm) }} mm，确认启用新尺。
    </label>

    <div class="actions action-row">
      <AppButton v-if="!applied" primary :disabled="readOnly || !confirmed" @click="enable">确认启用新横向标尺</AppButton>
      <AppButton v-else secondary @click="rollback">回到原尺 v1</AppButton>
      <span class="muted" v-if="readOnly">访客仅可查看，不能换尺。</span>
    </div>
    <p v-if="feedback" class="feedback" role="alert">{{ feedback }}</p>
    <p class="scale-recovery">中断恢复说明：换尺与工作区状态在同一次写入整体落盘。半途中断后，整副模只认已落盘的同一版——落盘仍是原尺可重新确认启用，已是新尺则重试不会二次缩放；以前签发的剖面随各自演算快照仍按原尺复现。</p>
  </section>
</template>
