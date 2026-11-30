<script setup lang="ts">
import { computed, ref } from "vue"
import TrackMap from "./components/TrackMap.vue"
import TrackPlaybackBar from "./components/TrackPlaybackBar.vue"
import TrackQueryPanel from "./components/TrackQueryPanel.vue"
import { getTrackDeviceName, TRACK_COLORS } from "./track-types"
import { useTrackPlayback } from "./useTrackPlayback"
import { useTrackQuery } from "./useTrackQuery"

const {
  devices,
  deviceColors,
  latestPositions,
  states,
  selectedCodes,
  activeCode,
  loadingDevices,
  queryLoading,
  notice,
  rangeMode,
  customRange,
  isDeviceMode,
  successfulStates,
  activeState,
  activePoints,
  toggleDevice,
  toggleSelectCodes,
  queryTracks,
  clearTracks
} = useTrackQuery()

const { playing, speed, follow, index, point, toggle, pause, seek, step } = useTrackPlayback(activePoints)

const mapRef = ref<InstanceType<typeof TrackMap> | null>(null)
const mobileExpanded = ref(false)
const panelCollapsed = ref(false)
const showPoints = ref(false)

const activeColor = computed(() => deviceColors.value[activeCode.value || ""] || TRACK_COLORS[0])
const activeDeviceName = computed(() =>
  activeState.value ? getTrackDeviceName(activeState.value.device) : "轨迹回放"
)
const activeDistanceKm = computed(() => activeState.value?.distanceKm || 0)

/** 点击设备行或地图上的定位点：选中并激活设备，同时在地图平滑聚焦该设备 */
function activateDevice(code: string) {
  const device = devices.value.find(item => item.deviceCode === code)
  if (!device) return
  if (!selectedCodes.value.includes(code)) {
    toggleDevice(device)
  } else {
    activeCode.value = code
  }
  mapRef.value?.focusDevice(code)
}

/** 移动端提交查询后自动收起抽屉让出地图；若校验或查询失败则重新展开便于调整条件 */
async function handleQuery() {
  const task = queryTracks()
  if (queryLoading.value) {
    mobileExpanded.value = false
  }
  await task
  if (notice.value || selectedCodes.value.some(code => states.value[code]?.status === "error")) {
    mobileExpanded.value = true
  }
}
</script>

<template>
  <div class="track-workspace">
    <div class="map-stage">
      <TrackMap
        ref="mapRef"
        :devices="devices"
        :latest-positions="latestPositions"
        :tracks="successfulStates"
        :selected-codes="selectedCodes"
        :colors="deviceColors"
        :active-code="activeCode"
        :point="point"
        :follow="follow"
        :show-points="showPoints"
        :panel-collapsed="panelCollapsed"
        @select-device="activateDevice"
      />

      <TrackQueryPanel
        v-model:range-mode="rangeMode"
        v-model:custom-range="customRange"
        v-model:mobile-expanded="mobileExpanded"
        v-model:collapsed="panelCollapsed"
        :devices="devices"
        :latest-positions="latestPositions"
        :states="states"
        :selected-codes="selectedCodes"
        :active-code="activeCode"
        :colors="deviceColors"
        :is-device-mode="isDeviceMode"
        :loading-devices="loadingDevices"
        :query-loading="queryLoading"
        :notice="notice"
        @toggle-device="toggleDevice"
        @toggle-select-codes="toggleSelectCodes"
        @activate-device="activateDevice"
        @query="handleQuery"
        @clear="clearTracks"
      />
    </div>

    <TrackPlaybackBar
      v-if="activePoints.length"
      v-model:speed="speed"
      v-model:follow="follow"
      v-model:show-points="showPoints"
      :device-name="activeDeviceName"
      :color="activeColor"
      :points="activePoints"
      :distance-km="activeDistanceKm"
      :playing="playing"
      :index="index"
      :panel-collapsed="panelCollapsed"
      @toggle="toggle"
      @pause="pause"
      @seek="seek"
      @step="step"
    />
  </div>
</template>

<style scoped lang="scss">
.track-workspace {
  display: flex;
  flex-direction: column;
  position: relative;
  height: calc(100dvh - var(--header-h, 60px));
  min-height: 420px;
  color: #334155;
  font-size: 13px;

  :deep(button),
  :deep(input),
  :deep(select) {
    font: inherit;
  }
}

.map-stage {
  position: relative;
  flex: 1;
  min-height: 0;
}
</style>
