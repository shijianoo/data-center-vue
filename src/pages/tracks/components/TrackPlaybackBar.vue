<script setup lang="ts">
import type { TrackPoint } from "../track-types"
import { ArrowLeft, ArrowRight, VideoPause, VideoPlay } from "@element-plus/icons-vue"
import dayjs from "dayjs"
import { computed, onMounted, onUnmounted } from "vue"

const props = defineProps<{
  deviceName: string
  color: string
  points: TrackPoint[]
  distanceKm: number
  playing: boolean
  index: number
  panelCollapsed: boolean
}>()

const emit = defineEmits<{
  toggle: []
  pause: []
  seek: [index: number]
  step: [delta: -1 | 1]
}>()

const speed = defineModel<number>("speed", { required: true })
const follow = defineModel<boolean>("follow", { required: true })
const showPoints = defineModel<boolean>("showPoints", { required: true })

const timeLabel = computed(() => {
  const pt = props.points[props.index]
  return pt ? dayjs(pt.time).format("YYYY-MM-DD HH:mm:ss") : ""
})

const speedOptions = [0.5, 1, 2, 4, 8]

/** 支持键盘空格播放/暂停、左右方向键逐点微调（焦点在表单控件内时不抢占） */
function handleKeydown(e: KeyboardEvent) {
  const tag = (e.target as HTMLElement | null)?.tagName
  if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return
  if (e.code === "Space") {
    e.preventDefault()
    emit("toggle")
  } else if (e.code === "ArrowLeft") {
    e.preventDefault()
    emit("step", -1)
  } else if (e.code === "ArrowRight") {
    e.preventDefault()
    emit("step", 1)
  }
}

onMounted(() => window.addEventListener("keydown", handleKeydown))
onUnmounted(() => window.removeEventListener("keydown", handleKeydown))
</script>

<template>
  <footer
    class="playback-bar"
    :class="{ 'full-width': panelCollapsed }"
    :style="{ '--playback-color': color }"
  >
    <div class="transport-controls">
      <button type="button" class="step-btn" title="上一个采样点 (←)" :disabled="index <= 0" @click="emit('step', -1)">
        <ArrowLeft />
      </button>
      <button
        type="button"
        class="play-btn"
        :disabled="points.length < 2"
        :title="playing ? '暂停回放 (Space)' : '播放轨迹 (Space)'"
        @click="emit('toggle')"
      >
        <VideoPause v-if="playing" />
        <VideoPlay v-else />
      </button>
      <button type="button" class="step-btn" title="下一个采样点 (→)" :disabled="index >= points.length - 1" @click="emit('step', 1)">
        <ArrowRight />
      </button>
    </div>

    <div class="playback-info">
      <div class="info-top">
        <strong :title="deviceName">{{ deviceName }}</strong>
        <span v-if="distanceKm > 0" class="distance-tag">{{ distanceKm }} km</span>
      </div>
      <div class="info-sub">
        <time>{{ timeLabel }}</time>
        <span class="point-counter">{{ index + 1 }} / {{ points.length }}</span>
      </div>
    </div>

    <input
      class="timeline"
      type="range"
      aria-label="回放进度"
      min="0"
      :max="Math.max(0, points.length - 1)"
      step="1"
      :value="index"
      @pointerdown="emit('pause')"
      @input="emit('seek', Number(($event.target as HTMLInputElement).value))"
    >

    <div class="playback-options">
      <select v-model.number="speed" aria-label="播放速度" title="1×：每 500ms 前进一个采样点">
        <option v-for="val in speedOptions" :key="val" :value="val">
          {{ val }}×
        </option>
      </select>
      <label><input v-model="follow" type="checkbox">跟随位置</label>
      <label><input v-model="showPoints" type="checkbox">显示采样点</label>
    </div>
  </footer>
</template>

<style scoped lang="scss">
.playback-bar {
  position: absolute;
  left: 288px;
  right: 12px;
  bottom: 12px;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 12px;
  background: #fff;
  border: 1px solid #d1d5db;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgb(0 0 0 / 10%);

  &.full-width {
    left: 12px;
  }
}

.transport-controls {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;

  button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 6px;
    cursor: pointer;

    &:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
  }
}

.step-btn {
  width: 28px;
  height: 30px;
  border: 1px solid #e2e8f0;
  background: #fff;
  color: #475569;

  :deep(svg) {
    width: 14px;
    height: 14px;
  }
  &:hover:not(:disabled) {
    background: #f8fafc;
    color: #1e293b;
  }
}

.play-btn {
  height: 32px;
  min-width: 36px;
  border: 0;
  background: var(--playback-color, #2563eb);
  color: #fff;

  :deep(svg) {
    width: 20px;
    height: 20px;
  }
}

.playback-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  max-width: 240px;

  .info-top {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;

    strong {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .distance-tag {
      flex-shrink: 0;
      padding: 1px 5px;
      border-radius: 4px;
      background: #eff6ff;
      color: #2563eb;
      font-size: 11px;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }
  }

  .info-sub {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12px;
    color: #64748b;
    font-variant-numeric: tabular-nums;

    .point-counter {
      color: #94a3b8;
    }
  }
}

.timeline {
  flex: 1;
  min-width: 80px;
  accent-color: var(--playback-color, #2563eb);
  cursor: pointer;
}

.playback-options {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;

  select {
    padding: 4px 6px;
    border: 1px solid #e2e8f0;
    border-radius: 4px;
    background: #fff;
  }
  label {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    white-space: nowrap;
    cursor: pointer;
  }
}

@media (max-width: 960px) {
  .playback-bar {
    flex-wrap: wrap;
  }
}

@media (max-width: 700px) {
  .playback-bar,
  .playback-bar.full-width {
    position: relative;
    inset: auto;
    border-radius: 0;
    border-inline: 0;
    border-bottom: 0;
    padding: 8px 10px calc(8px + env(safe-area-inset-bottom));
  }
}
</style>
