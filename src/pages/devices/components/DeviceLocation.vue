<script lang="ts" setup>
import type { LatestLocation } from "@/common/apis/location/type"
import dayjs from "dayjs"
import { getLatestLocationApi } from "@/common/apis/location"
import { formatHybridAgo } from "@/common/utils/datetime"

const props = defineProps<{
  deviceCode: string
  trackPath?: string
}>()

/** 海上浮标默认采用省级/海区级宏观缩放级别，保留周边陆地与海区参照 */
const OCEAN_OVERVIEW_ZOOM = 4

const mapContainer = ref<HTMLElement | null>(null)
const loading = ref(false)
const location = ref<LatestLocation | null>(null)

let map: any = null
let marker: any = null

const formattedTime = computed(() =>
  location.value ? dayjs(location.value.time).format("YYYY-MM-DD HH:mm:ss") : ""
)
const relativeTime = computed(() =>
  location.value ? formatHybridAgo(location.value.time) : ""
)

/** 根据最新定位坐标初始化天地图（含比例尺与缩放控件）并更新标记 */
function renderMapMarker(loc: LatestLocation | null) {
  const T = window.T
  if (!loc || !mapContainer.value || !T) return

  if (!map) {
    map = new T.Map(mapContainer.value)
    if (T.Control?.Scale) map.addControl(new T.Control.Scale())
    if (T.Control?.Zoom) map.addControl(new T.Control.Zoom())
  }
  const lngLat = new T.LngLat(loc.longitude, loc.latitude)
  if (!marker) {
    marker = new T.Marker(lngLat)
    map.addOverLay(marker)
  } else {
    marker.setLngLat(lngLat)
  }
  map.centerAndZoom(lngLat, OCEAN_OVERVIEW_ZOOM)
}

/** 请求设备最新经纬度并渲染到地图 */
async function loadLatestLocation(code: string) {
  if (!code) {
    location.value = null
    return
  }
  loading.value = true
  try {
    const { data } = await getLatestLocationApi(code)
    location.value = data
    await nextTick()
    renderMapMarker(data)
  } catch {
    location.value = null
  } finally {
    loading.value = false
  }
}

onMounted(() => loadLatestLocation(props.deviceCode))
watch(() => props.deviceCode, code => loadLatestLocation(code))
</script>

<template>
  <div class="card device-location-card">
    <div class="card-header">
      <span>设备位置</span>
      <router-link v-if="trackPath" :to="trackPath" class="track-entry">
        查看轨迹
      </router-link>
    </div>
    <div v-loading="loading" class="card-body">
      <div ref="mapContainer" class="map-container" />
      <div v-if="!loading && !location" class="no-data">
        暂无设备位置信息
      </div>
    </div>
    <div class="map-footer">
      <span>
        <i class="fas fa-map-pin" />
        {{ location ? `${location.longitude.toFixed(4)}°E, ${location.latitude.toFixed(4)}°N` : "暂无定位坐标" }}
      </span>
      <time v-if="formattedTime" class="location-time" :title="formattedTime">
        {{ relativeTime || formattedTime }}
      </time>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.device-location-card {
  background: white;
  border: 1px solid var(--border);
  border-radius: 10px;
  overflow: hidden;
  margin-bottom: 24px;
  display: flex;
  flex-direction: column;
  height: 100%;

  .card-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-shrink: 0;
    height: 50px;
    padding: 16px 20px;
    border-bottom: 1px solid var(--border);
    font-size: 14px;
    font-weight: 700;
    background: #fcfcfc;
  }

  .card-body {
    padding: 0;
    flex: 1;
    min-height: 300px;
    position: relative;

    .no-data {
      position: absolute;
      inset: 0;
      color: var(--text-sub);
      font-size: 14px;
      background: white;
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 10;
    }
  }
}

.map-container {
  width: 100%;
  height: 100%;

  :deep(.tdt-control-copyright) {
    display: none !important;
    opacity: 0 !important;
  }
}

.map-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 12px 16px;
  font-size: 13px;
  color: var(--text-sub);
  border-top: 1px solid var(--border);
  background: white;

  i {
    color: var(--primary);
    margin-right: 4px;
  }

  .location-time {
    font-size: 12px;
    color: #94a3b8;
    cursor: default;
  }
}

.track-entry {
  color: #2563eb;
  font-size: 14px;
  font-weight: 500;
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }
}
</style>
