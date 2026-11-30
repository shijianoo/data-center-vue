import type { Ref } from "vue"
import type { TrackPoint } from "./track-types"
import { computed, onUnmounted, ref, watch } from "vue"

/**
 * 固定步长逐点回放控制器：
 * 1× 倍速下每 500ms 前进一个真实采样点，支持任意拖拽与单步前后微调。
 */
export function useTrackPlayback(points: Ref<TrackPoint[]>) {
  const playing = ref(false)
  const speed = ref(1)
  const follow = ref(false)
  const index = ref(0)
  const point = computed(() => points.value[index.value])
  let timer: ReturnType<typeof setTimeout> | undefined

  function clearTimer() {
    if (timer !== undefined) {
      clearTimeout(timer)
      timer = undefined
    }
  }

  function pause() {
    playing.value = false
    clearTimer()
  }

  function scheduleNext() {
    clearTimer()
    timer = setTimeout(() => {
      index.value = Math.min(index.value + 1, points.value.length - 1)
      if (index.value >= points.value.length - 1) {
        pause()
      } else {
        scheduleNext()
      }
    }, 500 / speed.value)
  }

  function toggle() {
    if (playing.value) {
      pause()
      return
    }
    if (points.value.length < 2) return
    if (index.value >= points.value.length - 1) {
      index.value = 0
    }
    playing.value = true
    scheduleNext()
  }

  /** 手动拖动进度条时立即暂停，并定位到对应采样点 */
  function seek(value: number) {
    pause()
    if (!points.value.length) return
    index.value = Math.max(0, Math.min(Math.round(value), points.value.length - 1))
  }

  /** 前后单步微调一个采样点，便于核对转向或跳点时刻 */
  function step(delta: -1 | 1) {
    if (!points.value.length) return
    seek(index.value + delta)
  }

  watch(speed, () => {
    if (playing.value) scheduleNext()
  }, { flush: "sync" })

  // 切换激活设备、重新查询或清空轨迹时重置回放状态
  watch(points, () => {
    pause()
    index.value = 0
  }, { flush: "sync" })

  onUnmounted(pause)

  return { playing, speed, follow, index, point, toggle, pause, seek, step }
}
