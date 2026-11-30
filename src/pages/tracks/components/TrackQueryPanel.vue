<script setup lang="ts">
import type { TrackDevice, TrackDeviceState, TrackPoint, TrackRangeMode } from "../track-types"
import { ArrowLeft, ArrowRight, Search } from "@element-plus/icons-vue"
import { computed, ref } from "vue"
import { formatHybridAgo } from "@/common/utils/datetime"
import { getTrackDeviceName } from "../track-types"

const props = defineProps<{
  devices: TrackDevice[]
  latestPositions: Record<string, TrackPoint>
  states: Record<string, TrackDeviceState>
  selectedCodes: string[]
  activeCode: string | null
  colors: Record<string, string>
  isDeviceMode: boolean
  loadingDevices: boolean
  queryLoading: boolean
  notice: string
}>()

const emit = defineEmits<{
  toggleDevice: [device: TrackDevice]
  toggleSelectCodes: [codes: string[]]
  activateDevice: [code: string]
  query: []
  clear: []
}>()

const rangeMode = defineModel<TrackRangeMode>("rangeMode", { required: true })
const customRange = defineModel<[string, string]>("customRange", { required: true })
const mobileExpanded = defineModel<boolean>("mobileExpanded", { required: true })
const collapsed = defineModel<boolean>("collapsed", { required: true })

const search = ref("")

const rangeOptions: { label: string, value: TrackRangeMode }[] = [
  { label: "24 小时", value: "24h" },
  { label: "7 天", value: "7d" },
  { label: "30 天", value: "30d" },
  { label: "自定义", value: "custom" }
]

const filteredDevices = computed(() => {
  const keyword = search.value.trim().toLowerCase()
  if (!keyword) return props.devices
  return props.devices.filter(d =>
    [d.deviceCode, d.serialNumber, d.displayName, d.deviceName]
      .some(val => val && val.toLowerCase().includes(keyword))
  )
})

const isAllVisibleSelected = computed(() =>
  filteredDevices.value.length > 0 && filteredDevices.value.every(d => props.selectedCodes.includes(d.deviceCode))
)

/** 主状态文案：已查轨迹显示点数，未查时显示最新定位相对时效 */
function getPrimaryStatus(code: string) {
  const state = props.states[code]
  if (state?.status === "success") return `${state.points.length} 点`
  if (state?.status === "loading") return "加载中…"
  if (state?.status === "empty") return "无轨迹"
  if (state?.status === "error") return "查询失败"
  const latest = props.latestPositions[code]
  if (latest) return formatHybridAgo(latest.time) || "已定位"
  return props.selectedCodes.includes(code) ? "待查询" : ""
}

function getSecondaryStatus(code: string) {
  const state = props.states[code]
  return state?.status === "success" && state.distanceKm > 0 ? `${state.distanceKm} km` : ""
}
</script>

<template>
  <button type="button" class="mobile-toggle" :aria-expanded="mobileExpanded" @click="mobileExpanded = !mobileExpanded">
    {{ mobileExpanded ? "收起查询" : "轨迹查询" }} · 已选 {{ selectedCodes.length }} 台
  </button>

  <button
    v-if="collapsed"
    type="button"
    class="desktop-expand-btn"
    title="展开轨迹查询面板"
    @click="collapsed = false"
  >
    <ArrowRight />
    <span>轨迹查询</span>
  </button>

  <aside class="query-panel" :class="{ expanded: mobileExpanded, collapsed }">
    <div class="panel-title">
      <h1>轨迹查询</h1>
      <button type="button" class="collapse-btn" title="收起面板以扩大视野" @click="collapsed = true">
        <ArrowLeft />
      </button>
    </div>

    <div class="range-section">
      <div class="range-tabs" role="group" aria-label="查询时间范围">
        <button
          v-for="opt in rangeOptions"
          :key="opt.value"
          type="button"
          :class="{ selected: rangeMode === opt.value }"
          @click="rangeMode = opt.value"
        >
          {{ opt.label }}
        </button>
      </div>

      <div v-if="rangeMode === 'custom'" class="custom-dates">
        <label>
          开始日期
          <input v-model="customRange[0]" type="date" :max="customRange[1]">
        </label>
        <label>
          结束日期
          <input v-model="customRange[1]" type="date" :min="customRange[0]">
        </label>
      </div>
    </div>

    <label class="search-box">
      <Search />
      <input v-model="search" placeholder="搜索名称 / 编号" aria-label="搜索设备">
    </label>

    <div v-if="notice" class="notice-banner" role="alert">
      {{ notice }}
    </div>

    <div class="list-header">
      <strong>设备列表</strong>
      <div class="list-header-right">
        <span>已选 {{ selectedCodes.length }} / {{ devices.length }}</span>
        <button
          v-if="!isDeviceMode && filteredDevices.length > 1"
          type="button"
          class="btn-link"
          @click="emit('toggleSelectCodes', filteredDevices.map(d => d.deviceCode))"
        >
          {{ isAllVisibleSelected ? "取消全选" : "全选" }}
        </button>
      </div>
    </div>

    <div v-loading="loadingDevices" class="devices-list">
      <div
        v-for="device in filteredDevices"
        :key="device.deviceCode"
        class="device-row"
        :class="{ active: activeCode === device.deviceCode }"
      >
        <input
          type="checkbox"
          :checked="selectedCodes.includes(device.deviceCode)"
          :disabled="isDeviceMode"
          :style="{ accentColor: colors[device.deviceCode] || '#2563eb' }"
          @change="emit('toggleDevice', device)"
        >
        <button type="button" class="device-main" @click="emit('activateDevice', device.deviceCode)">
          <span class="device-identity">
            <strong :title="getTrackDeviceName(device)">{{ getTrackDeviceName(device) }}</strong>
            <span>{{ device.deviceCode }}</span>
          </span>
          <span class="device-status" :class="states[device.deviceCode]?.status">
            <span>{{ getPrimaryStatus(device.deviceCode) }}</span>
            <small v-if="getSecondaryStatus(device.deviceCode)">{{ getSecondaryStatus(device.deviceCode) }}</small>
          </span>
        </button>
      </div>

      <div v-if="!loadingDevices && !filteredDevices.length" class="empty-tip">
        暂无匹配设备
      </div>
    </div>

    <div class="panel-footer">
      <button type="button" class="btn-clear" @click="emit('clear')">
        清空轨迹
      </button>
      <button
        type="button"
        class="btn-submit"
        :disabled="queryLoading || loadingDevices || !selectedCodes.length"
        @click="emit('query')"
      >
        <Search />
        {{ queryLoading ? "查询中…" : "查询轨迹" }}
      </button>
    </div>
  </aside>
</template>

<style scoped lang="scss">
.mobile-toggle {
  display: none;
}

.desktop-expand-btn,
.query-panel {
  position: absolute;
  top: 12px;
  left: 12px;
  z-index: 2;
  background: #fff;
  border: 1px solid #d1d5db;
  box-shadow: 0 2px 8px rgb(0 0 0 / 10%);
}

.desktop-expand-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 30px;
  padding: 0 10px;
  border-radius: 6px;
  color: #334155;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;

  :deep(svg) {
    width: 14px;
    height: 14px;
  }
  &:hover {
    background: #f8fafc;
  }
}

.query-panel {
  width: 264px;
  max-height: calc(100% - 24px);
  display: flex;
  flex-direction: column;
  border-radius: 8px;
  overflow: hidden;

  &.collapsed {
    display: none;
  }
  :deep(svg) {
    width: 15px;
    height: 15px;
    flex-shrink: 0;
  }
}

.panel-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px 8px;

  h1 {
    margin: 0;
    font-size: 15px;
    color: #1e293b;
  }
}

.collapse-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: #64748b;
  cursor: pointer;

  &:hover {
    background: #f1f5f9;
    color: #1e293b;
  }
}

.range-section {
  padding: 0 10px 10px;
  border-bottom: 1px solid #f1f5f9;
  margin-bottom: 8px;
}

.range-tabs {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 2px;
  padding: 3px;
  border-radius: 6px;
  background: #f1f5f9;

  button {
    border: 0;
    border-radius: 4px;
    background: transparent;
    color: #64748b;
    font-size: 12px;
    padding: 5px 0;
    cursor: pointer;

    &.selected {
      background: #2563eb;
      color: #fff;
      font-weight: 500;
    }
  }
}

.custom-dates {
  display: grid;
  gap: 6px;
  margin-top: 8px;

  label {
    display: flex;
    align-items: center;
    justify-content: space-between;
    color: #64748b;
    font-size: 12px;
  }
  input {
    width: 144px;
    padding: 4px 6px;
    border: 1px solid #e2e8f0;
    border-radius: 4px;
    color: #334155;
  }
}

.search-box {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0 10px 8px;
  padding: 6px 8px;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  color: #94a3b8;

  input {
    width: 100%;
    border: 0;
    outline: 0;
    color: #334155;
    background: transparent;
  }
}

.notice-banner {
  padding: 6px 12px;
  font-size: 12px;
  color: #b45309;
  background: #fffbeb;
}

.list-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 2px 12px 6px;
  font-size: 12px;

  .list-header-right {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  span {
    color: #64748b;
  }
}

.btn-link {
  border: 0;
  padding: 0;
  background: none;
  color: #2563eb;
  font-size: 12px;
  cursor: pointer;

  &:hover {
    text-decoration: underline;
  }
}

.devices-list {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 0 6px;
}

.device-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 8px;
  margin-bottom: 2px;
  border-radius: 6px;

  &.active {
    background: #eff6ff;
  }
}

.device-main {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  border: 0;
  padding: 0;
  background: none;
  text-align: left;
  color: #334155;
  cursor: pointer;
}

.device-identity {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;

  strong,
  span {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  strong {
    font-weight: 600;
  }
  span {
    font-size: 12px;
    color: #64748b;
  }
}

.device-status {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 1px;
  font-size: 12px;
  color: #64748b;

  small {
    font-size: 11px;
    color: #94a3b8;
    font-variant-numeric: tabular-nums;
  }
  &.success {
    color: #2563eb;
    font-weight: 500;
  }
  &.error {
    color: #dc2626;
  }
}

.empty-tip {
  padding: 16px;
  text-align: center;
  color: #94a3b8;
}

.panel-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  border-top: 1px solid #f1f5f9;
}

.btn-clear {
  border: 0;
  background: none;
  color: #64748b;
  padding: 4px 2px;
  cursor: pointer;

  &:hover {
    color: #334155;
  }
}

.btn-submit {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 30px;
  padding: 0 12px;
  border: 0;
  border-radius: 6px;
  background: #2563eb;
  color: #fff;
  cursor: pointer;

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
}

@media (max-width: 700px) {
  .desktop-expand-btn,
  .collapse-btn {
    display: none;
  }
  .mobile-toggle {
    display: block;
    position: absolute;
    z-index: 3;
    left: 8px;
    top: 10px;
    height: 34px;
    padding: 0 12px;
    background: #fff;
    border: 1px solid #d1d5db;
    border-radius: 6px;
    color: #334155;
    box-shadow: 0 2px 8px rgb(0 0 0 / 10%);
  }
  .query-panel,
  .query-panel.collapsed {
    display: none;
    z-index: 3;
    left: 8px;
    top: 50px;
    width: calc(100% - 16px);
    max-height: calc(100% - 62px);

    &.expanded {
      display: flex;
    }
  }
}
</style>
