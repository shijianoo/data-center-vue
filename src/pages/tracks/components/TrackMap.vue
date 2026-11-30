<script setup lang="ts">
import type maplibregl from "maplibre-gl"
import type { TrackDevice, TrackDeviceState, TrackPoint } from "../track-types"
import dayjs from "dayjs"
import maplibre from "maplibre-gl"
import { onMounted, onUnmounted, ref, shallowRef, watch } from "vue"
import MapStyleSwitcher from "@/common/components/MapStyleSwitcher/index.vue"
import { formatHybridAgo } from "@/common/utils/datetime"
import { maplibreStyle } from "@/common/utils/tianditu-constants"
import { getTrackDeviceName, TRACK_COLORS } from "../track-types"
import "maplibre-gl/dist/maplibre-gl.css"

const props = defineProps<{
  devices: TrackDevice[]
  latestPositions: Record<string, TrackPoint>
  tracks: TrackDeviceState[]
  selectedCodes: string[]
  colors: Record<string, string>
  activeCode: string | null
  point?: TrackPoint
  follow: boolean
  showPoints: boolean
  panelCollapsed: boolean
}>()

const emit = defineEmits<{
  selectDevice: [deviceCode: string]
}>()

const LATEST_MAX_ZOOM = 5
const TRACK_MAX_ZOOM = 7

const mapContainer = ref<HTMLElement | null>(null)
const map = shallowRef<maplibregl.Map | null>(null)

const lineSourceId = "track-lines"
const pointSourceId = "track-points"
const latestSourceId = "latest-points"
const arrowImageId = "track-dir-arrow"

const lineLayerId = `${lineSourceId}-line`
const arrowLayerId = `${lineSourceId}-arrow`
const pointHitLayerId = `${pointSourceId}-hit`
const pointCircleLayerId = `${pointSourceId}-circle`
const startLayerId = `${pointSourceId}-start`
const pointHoverLayerId = `${pointSourceId}-hover`
const latestLayerId = `${latestSourceId}-circle`

let playbackMarker: maplibregl.Marker | undefined
let playbackColor = ""
let popup: maplibregl.Popup | undefined
let coordEl: HTMLDivElement | undefined
let resizeObserver: ResizeObserver | undefined

function getDeviceColor(code?: string | null) {
  return (code && props.colors[code]) || TRACK_COLORS[0]
}

function emptyGeoJson() {
  return { type: "FeatureCollection", features: [] } as any
}

function formatCoordPair(lon: number, lat: number, digits = 4) {
  return `${Math.abs(lon).toFixed(digits)}°${lon >= 0 ? "E" : "W"}, ${Math.abs(lat).toFixed(digits)}°${lat >= 0 ? "N" : "S"}`
}

/** 构造轨迹线几何；跨越 180° 国际日期变更线时自动断开分段，防止折线横穿全球 */
function buildTrackLineGeometry(pts: TrackPoint[]) {
  const segments: [number, number][][] = [[[pts[0].longitude, pts[0].latitude]]]
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1]
    const curr = pts[i]
    if (Math.abs(curr.longitude - prev.longitude) > 180) {
      segments.push([[curr.longitude, curr.latitude]])
    } else {
      segments.at(-1)!.push([curr.longitude, curr.latitude])
    }
  }
  const validSegments = segments.filter(seg => seg.length > 1)
  if (!validSegments.length) return null
  return validSegments.length === 1
    ? { type: "LineString", coordinates: validSegments[0] }
    : { type: "MultiLineString", coordinates: validSegments }
}

/** 使用离屏 Canvas 同步生成带深色描边的白色航向箭头图标 */
function createArrowImage() {
  const size = 24
  const canvas = document.createElement("canvas")
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext("2d")
  if (!ctx) return null

  ctx.lineCap = "round"
  ctx.lineJoin = "round"
  ctx.beginPath()
  ctx.moveTo(7, 5)
  ctx.lineTo(17, 12)
  ctx.lineTo(7, 19)
  ctx.strokeStyle = "rgba(15, 23, 42, 0.75)"
  ctx.lineWidth = 4.5
  ctx.stroke()

  ctx.strokeStyle = "#ffffff"
  ctx.lineWidth = 2.2
  ctx.stroke()
  return ctx.getImageData(0, 0, size, size)
}

/** 初始化地图数据源与图层（仅创建一次，起点与采样点共用 pointSourceId） */
function ensureLayers() {
  const instance = map.value
  if (!instance || !instance.isStyleLoaded()) return

  if (!instance.hasImage(arrowImageId)) {
    const img = createArrowImage()
    if (img) instance.addImage(arrowImageId, img)
  }

  if (!instance.getSource(lineSourceId)) {
    instance.addSource(lineSourceId, { type: "geojson", data: emptyGeoJson() })
    instance.addLayer({
      id: lineLayerId,
      type: "line",
      source: lineSourceId,
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": ["get", "color"], "line-width": 2.8, "line-opacity": 0.92 }
    })
    instance.addLayer({
      id: arrowLayerId,
      type: "symbol",
      source: lineSourceId,
      layout: {
        "symbol-placement": "line",
        "symbol-spacing": 85,
        "icon-image": arrowImageId,
        "icon-size": 0.75,
        "icon-allow-overlap": true,
        "icon-rotation-alignment": "map"
      }
    })
  }

  if (!instance.getSource(pointSourceId)) {
    instance.addSource(pointSourceId, { type: "geojson", data: emptyGeoJson() })
    instance.addLayer({
      id: pointHitLayerId,
      type: "circle",
      source: pointSourceId,
      paint: { "circle-radius": 14, "circle-opacity": 0 }
    })
    instance.addLayer({
      id: pointCircleLayerId,
      type: "circle",
      source: pointSourceId,
      layout: { visibility: props.showPoints ? "visible" : "none" },
      paint: {
        "circle-color": ["get", "color"],
        "circle-radius": 3,
        "circle-stroke-color": "#fff",
        "circle-stroke-width": 1
      }
    })
    // 复用采样点数据源筛选轨迹起点，省去独立数据源维护
    instance.addLayer({
      id: startLayerId,
      type: "circle",
      source: pointSourceId,
      filter: ["==", ["get", "roleLabel"], "轨迹起点"],
      paint: {
        "circle-color": "#ffffff",
        "circle-radius": 4.5,
        "circle-stroke-color": ["get", "color"],
        "circle-stroke-width": 2.5
      }
    })
    instance.addLayer({
      id: pointHoverLayerId,
      type: "circle",
      source: pointSourceId,
      filter: ["==", ["get", "uid"], ""],
      paint: {
        "circle-color": ["get", "color"],
        "circle-radius": 5.5,
        "circle-stroke-color": "#fff",
        "circle-stroke-width": 2
      }
    })
  }

  if (!instance.getSource(latestSourceId)) {
    instance.addSource(latestSourceId, { type: "geojson", data: emptyGeoJson() })
    instance.addLayer({
      id: latestLayerId,
      type: "circle",
      source: latestSourceId,
      paint: {
        "circle-color": ["get", "color"],
        "circle-radius": ["case", ["boolean", ["get", "active"], false], 8, 6.5],
        "circle-stroke-color": "#ffffff",
        "circle-stroke-width": 2.5
      }
    })
  }
}

/** 更新各设备当前最新定位图层 */
function updateLatestLayer() {
  const instance = map.value
  if (!instance) return
  ensureLayers()

  const visibleDevices = props.tracks.length
    ? props.devices.filter(d => props.selectedCodes.includes(d.deviceCode))
    : props.devices

  const features = visibleDevices
    .filter(d => Boolean(props.latestPositions[d.deviceCode]))
    .map((device) => {
      const pos = props.latestPositions[device.deviceCode]
      return {
        type: "Feature",
        properties: {
          kind: "latest",
          roleLabel: "当前位置",
          deviceCode: device.deviceCode,
          deviceName: getTrackDeviceName(device),
          time: pos.time,
          lon: pos.longitude,
          lat: pos.latitude,
          color: getDeviceColor(device.deviceCode),
          active: device.deviceCode === props.activeCode
        },
        geometry: { type: "Point", coordinates: [pos.longitude, pos.latitude] }
      }
    })

  ;(instance.getSource(latestSourceId) as maplibregl.GeoJSONSource | undefined)?.setData({
    type: "FeatureCollection",
    features
  } as any)
}

/** 更新历史轨迹折线与采样点图层 */
function updateTrackLayers() {
  const instance = map.value
  if (!instance) return
  ensureLayers()

  const lineFeatures: any[] = []
  const pointFeatures: any[] = []

  for (const state of props.tracks) {
    const pts = state.points
    if (!pts.length) continue
    const code = state.device.deviceCode
    const name = getTrackDeviceName(state.device)
    const color = getDeviceColor(code)

    if (pts.length > 1) {
      const geometry = buildTrackLineGeometry(pts)
      if (geometry) {
        lineFeatures.push({ type: "Feature", properties: { color }, geometry })
      }
    }

    pts.forEach((pt, idx) => {
      const roleLabel = pts.length > 1 && idx === 0 ? "轨迹起点" : idx === pts.length - 1 ? "轨迹终点" : ""
      pointFeatures.push({
        type: "Feature",
        properties: {
          kind: "sample",
          roleLabel,
          uid: `${code}:${idx}`,
          deviceCode: code,
          deviceName: name,
          time: pt.time,
          lon: pt.longitude,
          lat: pt.latitude,
          color
        },
        geometry: { type: "Point", coordinates: [pt.longitude, pt.latitude] }
      })
    })
  }

  ;(instance.getSource(lineSourceId) as maplibregl.GeoJSONSource | undefined)?.setData({
    type: "FeatureCollection",
    features: lineFeatures
  } as any)
  ;(instance.getSource(pointSourceId) as maplibregl.GeoJSONSource | undefined)?.setData({
    type: "FeatureCollection",
    features: pointFeatures
  } as any)
}

/** 更新回放游标标记 */
function updatePlaybackMarker() {
  const instance = map.value
  if (!instance || !props.point) {
    playbackMarker?.remove()
    playbackMarker = undefined
    return
  }
  const color = getDeviceColor(props.activeCode)
  if (playbackMarker && color !== playbackColor) {
    playbackMarker.remove()
    playbackMarker = undefined
  }
  playbackColor = color
  playbackMarker ||= new maplibre.Marker({ color, scale: 0.85 })
    .setLngLat([props.point.longitude, props.point.latitude])
    .addTo(instance)
  playbackMarker.setLngLat([props.point.longitude, props.point.latitude])
  playbackMarker.getElement().style.pointerEvents = "none"

  if (props.follow) {
    instance.jumpTo({ center: [props.point.longitude, props.point.latitude] })
  }
}

function getMapPadding() {
  if (window.innerWidth < 700) return 44
  return {
    top: 76,
    bottom: props.point ? 104 : 48,
    left: props.panelCollapsed ? 56 : 296,
    right: 64
  }
}

function fitCoords(coords: [number, number][], maxZoom: number) {
  const instance = map.value
  if (!instance || !coords.length) return
  const bounds = new maplibre.LngLatBounds(coords[0], coords[0])
  coords.forEach(coord => bounds.extend(coord))
  instance.fitBounds(bounds, { padding: getMapPadding(), maxZoom, duration: 450 })
}

/** 自适应目标视野：有轨迹聚焦轨迹（上限 zoom 7），无轨迹聚焦最新位置（上限 zoom 5） */
function fitView() {
  if (props.tracks.length) {
    fitCoords(props.tracks.flatMap(t => t.points.map(p => [p.longitude, p.latitude] as [number, number])), TRACK_MAX_ZOOM)
    return
  }
  fitCoords(Object.values(props.latestPositions).map(p => [p.longitude, p.latitude] as [number, number]), LATEST_MAX_ZOOM)
}

function resetGlobalView() {
  const instance = map.value
  if (!instance) return
  const activePos = (props.activeCode && props.latestPositions[props.activeCode])
    || Object.values(props.latestPositions)[0]
  instance.easeTo({
    center: activePos ? [activePos.longitude, activePos.latitude] : [115, 18],
    zoom: 2.5,
    duration: 450
  })
}

function focusDevice(code: string) {
  const instance = map.value
  if (!instance) return
  const track = props.tracks.find(t => t.device.deviceCode === code)
  if (track?.points.length) {
    fitCoords(track.points.map(p => [p.longitude, p.latitude]), TRACK_MAX_ZOOM)
    return
  }
  const pos = props.latestPositions[code]
  if (pos) {
    const currentZoom = instance.getZoom()
    const nextZoom = currentZoom < 4 ? LATEST_MAX_ZOOM : Math.min(currentZoom, 6)
    instance.easeTo({ center: [pos.longitude, pos.latitude], zoom: nextZoom, duration: 400 })
  }
}

defineExpose({ focusDevice })

function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[ch]!))
}

function buildPopupHtml(info: Record<string, any>) {
  const title = escapeHtml(`${info.deviceName || info.deviceCode || ""}${info.roleLabel ? ` · ${info.roleLabel}` : ""}`)
  const exactTime = dayjs(info.time).format("YYYY-MM-DD HH:mm:ss")
  const ago = info.kind === "latest" ? formatHybridAgo(info.time) : ""
  const timeText = escapeHtml(ago && ago !== exactTime ? `${exactTime}（${ago}）` : exactTime)
  const coordText = formatCoordPair(Number(info.lon), Number(info.lat), 6)

  return `<div class="popup-title">${title}</div><div class="popup-time">${timeText}</div><div class="popup-coord">${coordText}</div>`
}

function clearPointPopup() {
  const instance = map.value
  if (instance) {
    instance.getCanvas().style.cursor = ""
    if (instance.getLayer(pointHoverLayerId)) {
      instance.setFilter(pointHoverLayerId, ["==", ["get", "uid"], ""])
    }
  }
  popup?.remove()
}

function showPointPopup(hit?: maplibregl.MapGeoJSONFeature) {
  const instance = map.value
  if (!instance || !hit) {
    clearPointPopup()
    return
  }
  const info = hit.properties || {}
  instance.getCanvas().style.cursor = "pointer"
  if (instance.getLayer(pointHoverLayerId)) {
    const uid = info.kind === "sample" ? String(info.uid) : ""
    instance.setFilter(pointHoverLayerId, ["==", ["get", "uid"], uid])
  }
  popup
    ?.setLngLat([Number(info.lon), Number(info.lat)])
    .setHTML(buildPopupHtml(info))
    .addTo(instance)
}

watch(() => props.latestPositions, () => {
  updateLatestLayer()
  if (!props.tracks.length) fitView()
})

// 仅在历史轨迹数据变更时重绘轨迹并缩放视野
watch(() => props.tracks, () => {
  clearPointPopup()
  updateTrackLayers()
  updateLatestLayer()
  fitView()
})

// 勾选或切换激活设备仅刷新最新点高亮与回放游标，不重复序列化历史轨迹
watch(() => [props.selectedCodes, props.activeCode, props.colors], () => {
  updateLatestLayer()
  updatePlaybackMarker()
})

watch(() => props.showPoints, (visible) => {
  if (map.value?.getLayer(pointCircleLayerId)) {
    map.value.setLayoutProperty(pointCircleLayerId, "visibility", visible ? "visible" : "none")
  }
})

watch(() => [props.point, props.follow], updatePlaybackMarker)

onMounted(() => {
  if (!mapContainer.value) return
  const instance = new maplibre.Map({
    container: mapContainer.value,
    style: maplibreStyle as any,
    center: [114.0, 18.0],
    zoom: 3.8,
    attributionControl: false
  })
  map.value = instance

  instance.addControl(new maplibre.NavigationControl({ showCompass: false }), "bottom-right")
  instance.addControl(new maplibre.ScaleControl({ maxWidth: 110, unit: "metric" }), "bottom-right")
  instance.addControl({
    onAdd() {
      coordEl = document.createElement("div")
      coordEl.className = "maplibregl-ctrl coord-ctrl"
      coordEl.style.display = "none"
      return coordEl
    },
    onRemove() {
      coordEl?.remove()
      coordEl = undefined
    }
  }, "bottom-right")

  popup = new maplibre.Popup({
    closeButton: false,
    closeOnClick: false,
    offset: 12,
    maxWidth: "280px",
    className: "track-map-popup"
  })

  instance.on("mousemove", (e) => {
    if (coordEl) {
      coordEl.textContent = formatCoordPair(e.lngLat.lng, e.lngLat.lat, 4)
      coordEl.style.display = "block"
    }
  })
  instance.on("mouseout", () => {
    if (coordEl) coordEl.style.display = "none"
    clearPointPopup()
  })
  instance.on("movestart", clearPointPopup)

  resizeObserver = new ResizeObserver(() => instance.resize())
  resizeObserver.observe(mapContainer.value)

  instance.on("load", () => {
    ensureLayers()

    const interactiveLayers = [latestLayerId, pointHitLayerId]
    instance.on("mousemove", interactiveLayers, (e) => {
      if (!instance.isMoving()) showPointPopup(e.features?.[0])
    })
    instance.on("mouseleave", interactiveLayers, clearPointPopup)
    instance.on("click", interactiveLayers, (e) => {
      e.preventDefault()
      const hit = e.features?.[0]
      if (hit?.properties?.deviceCode) {
        emit("selectDevice", String(hit.properties.deviceCode))
      }
      showPointPopup(hit)
    })
    instance.on("click", (e) => {
      if (!e.defaultPrevented) clearPointPopup()
    })

    updateLatestLayer()
    updateTrackLayers()
    updatePlaybackMarker()
    fitView()
  })
})

onUnmounted(() => {
  resizeObserver?.disconnect()
  playbackMarker?.remove()
  popup?.remove()
  map.value?.remove()
})
</script>

<template>
  <div class="map-surface" :class="{ 'has-playback': Boolean(point) }">
    <div ref="mapContainer" class="map-canvas" />
    <MapStyleSwitcher :map="map" default-style="terrain" />

    <div class="view-toolbar" role="group" aria-label="视野控制">
      <button type="button" class="tool-btn" title="缩放至当前轨迹或已定位设备" @click="fitView">
        适配目标
      </button>
      <button type="button" class="tool-btn" title="缩小至跨洋宏观视野" @click="resetGlobalView">
        全球视野
      </button>
    </div>
  </div>
</template>

<style scoped lang="scss">
.map-surface,
.map-canvas {
  position: absolute;
  inset: 0;
}

.map-surface :deep(.maplibregl-ctrl-logo),
.map-surface :deep(.maplibregl-ctrl-attrib) {
  display: none !important;
}

.map-surface :deep(.map-style-switcher) {
  top: 12px;
  right: 12px;
}

.map-surface.has-playback :deep(.maplibregl-ctrl-bottom-right) {
  bottom: 62px;
}

.view-toolbar {
  position: absolute;
  right: 12px;
  top: 48px;
  z-index: 2;
  display: inline-flex;
  background: #fff;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  overflow: hidden;
  box-shadow: 0 1px 4px rgb(0 0 0 / 10%);
}

.tool-btn {
  border: 0;
  border-right: 1px solid #e5e7eb;
  background: #fff;
  height: 30px;
  padding: 0 10px;
  color: #334155;
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;

  &:last-child {
    border-right: 0;
  }
  &:hover {
    background: #f8fafc;
    color: #2563eb;
  }
}

.map-surface :deep(.coord-ctrl) {
  padding: 3px 8px;
  border-radius: 4px;
  background: #fff;
  border: 1px solid #d1d5db;
  color: #334155;
  font-size: 12px;
  line-height: 18px;
  font-variant-numeric: tabular-nums;
  pointer-events: none;
}

.map-surface :deep(.track-map-popup) {
  pointer-events: none;

  .maplibregl-popup-content {
    padding: 8px 11px;
    border-radius: 8px;
    box-shadow: 0 4px 16px rgb(15 23 42 / 18%);
  }
  .popup-title {
    font-size: 12px;
    font-weight: 600;
    color: #2563eb;
    margin-bottom: 2px;
  }
  .popup-time {
    font-size: 12px;
    font-weight: 600;
    color: #1e293b;
    font-variant-numeric: tabular-nums;
  }
  .popup-coord {
    margin-top: 2px;
    font-size: 12px;
    color: #64748b;
    font-variant-numeric: tabular-nums;
  }
}

@media (max-width: 700px) {
  .map-surface :deep(.coord-ctrl) {
    display: none !important;
  }
  .map-surface.has-playback :deep(.maplibregl-ctrl-bottom-right) {
    bottom: 8px;
  }
}
</style>
