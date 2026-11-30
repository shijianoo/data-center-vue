import type { TrackDevice, TrackDeviceState, TrackPoint, TrackRangeMode } from "./track-types"
import axios from "axios"
import dayjs from "dayjs"
import { computed, onUnmounted, ref, watch } from "vue"
import { useRoute } from "vue-router"
import { calcTrackDistanceKm, fetchLatestLocationsBatch, getLocationHistoryApi } from "@/common/apis/location"
import { getProjectByKeyApi } from "@/common/apis/projects"
import { getDeviceModelStatisticsApi } from "@/common/apis/statistics/projects"
import { getTenantDeviceByCodeApi } from "@/common/apis/statistics/tenants"
import { TRACK_COLORS } from "./track-types"

/**
 * 轨迹查询状态管理：
 * 1. 加载设备列表并获取各设备当前最新经纬度
 * 2. 单设备入口自动查询近 7 天轨迹；切换预设周期自动刷新
 * 3. 使用标准 AbortController 取消未完成的旧请求，代码直观且便于后续无缝切换批量接口
 */
export function useTrackQuery() {
  const route = useRoute()
  const devices = ref<TrackDevice[]>([])
  const latestPositions = ref<Record<string, TrackPoint>>({})
  const states = ref<Record<string, TrackDeviceState>>({})
  const selectedCodes = ref<string[]>([])
  const activeCode = ref<string | null>(null)

  const loadingDevices = ref(false)
  const queryLoading = ref(false)
  const notice = ref("")
  const rangeMode = ref<TrackRangeMode>("7d")
  const customRange = ref<[string, string]>([
    dayjs().subtract(7, "day").format("YYYY-MM-DD"),
    dayjs().format("YYYY-MM-DD")
  ])

  let latestAbort: AbortController | null = null
  let queryAbort: AbortController | null = null

  const isDeviceMode = computed(() => Boolean(route.params.deviceCode))
  const projectKey = computed(() => String(route.params.projectKey || ""))

  const deviceColors = computed(() =>
    Object.fromEntries(devices.value.map((d, idx) => [d.deviceCode, TRACK_COLORS[idx % TRACK_COLORS.length]]))
  )

  const successfulStates = computed(() =>
    selectedCodes.value
      .map(code => states.value[code])
      .filter((state): state is TrackDeviceState => state?.status === "success")
  )
  const activeState = computed(() => (activeCode.value ? states.value[activeCode.value] : undefined))
  const activePoints = computed(() => activeState.value?.points || [])

  /** 将当前时间范围配置转换为 UTC ISO 起止时间 */
  function resolveQueryRange() {
    if (rangeMode.value === "custom") {
      return {
        start: new Date(`${customRange.value[0]}T00:00:00`).toISOString(),
        end: new Date(`${customRange.value[1]}T23:59:59.999`).toISOString()
      }
    }
    const end = dayjs()
    const start = rangeMode.value === "24h"
      ? end.subtract(24, "hour")
      : rangeMode.value === "7d"
        ? end.subtract(7, "day")
        : end.subtract(30, "day")
    return { start: start.toISOString(), end: end.toISOString() }
  }

  /** 根据路由上下文加载设备列表，并拉取最新定位；单设备入口自动查询默认轨迹 */
  async function loadDevices() {
    latestAbort?.abort()
    clearTracks()
    devices.value = []
    latestPositions.value = {}
    selectedCodes.value = []
    activeCode.value = null
    loadingDevices.value = true

    try {
      if (isDeviceMode.value) {
        const { data } = await getTenantDeviceByCodeApi(String(route.params.deviceCode))
        devices.value = data ? [data] : []
      } else if (projectKey.value) {
        const { data: project } = await getProjectByKeyApi(projectKey.value)
        const { data: groups } = await getDeviceModelStatisticsApi(project.id)
        devices.value = groups.flatMap(group => group.devices)
      } else {
        notice.value = "请从项目或设备页面进入轨迹工作台"
      }

      const routeDevice = String(route.params.deviceCode || "")
      if (routeDevice && devices.value.some(d => d.deviceCode === routeDevice)) {
        selectedCodes.value = [routeDevice]
        activeCode.value = routeDevice
      }

      if (devices.value.length) {
        const controller = new AbortController()
        latestAbort = controller
        fetchLatestLocationsBatch(devices.value.map(d => d.deviceCode), controller.signal).then((map) => {
          if (!controller.signal.aborted) latestPositions.value = map
        })
      }

      if (isDeviceMode.value && selectedCodes.value.length) {
        void queryTracks()
      }
    } catch (error) {
      if (!axios.isCancel(error)) {
        notice.value = error instanceof Error ? error.message : "设备列表加载失败"
      }
    } finally {
      loadingDevices.value = false
    }
  }

  function toggleDevice(device: TrackDevice) {
    if (isDeviceMode.value) {
      activeCode.value = device.deviceCode
      return
    }
    const code = device.deviceCode
    if (selectedCodes.value.includes(code)) {
      selectedCodes.value = selectedCodes.value.filter(item => item !== code)
      if (activeCode.value === code) {
        activeCode.value = selectedCodes.value[0] || null
      }
    } else {
      selectedCodes.value = [...selectedCodes.value, code]
      activeCode.value = code
    }
  }

  /** 对指定设备编码集合执行全选或取消全选 */
  function toggleSelectCodes(codes: string[]) {
    if (isDeviceMode.value || !codes.length) return
    const allSelected = codes.every(code => selectedCodes.value.includes(code))
    if (allSelected) {
      selectedCodes.value = selectedCodes.value.filter(code => !codes.includes(code))
      if (activeCode.value && !selectedCodes.value.includes(activeCode.value)) {
        activeCode.value = selectedCodes.value[0] || null
      }
    } else {
      selectedCodes.value = [...new Set([...selectedCodes.value, ...codes])]
      activeCode.value ||= codes[0] || null
    }
  }

  /** 并行查询已选设备的历史轨迹（后续后端提供批量历史接口时可在此处替换为单次请求） */
  async function queryTracks() {
    if (!selectedCodes.value.length) {
      notice.value = "请先选择要查看的设备"
      return
    }
    const { start, end } = resolveQueryRange()
    if (!Number.isFinite(Date.parse(start)) || !Number.isFinite(Date.parse(end)) || Date.parse(start) > Date.parse(end)) {
      notice.value = "请选择有效的起止时间"
      return
    }

    queryAbort?.abort()
    const controller = new AbortController()
    queryAbort = controller
    queryLoading.value = true
    notice.value = ""

    const targetDevices = selectedCodes.value
      .map(code => devices.value.find(item => item.deviceCode === code))
      .filter((d): d is TrackDevice => Boolean(d))

    for (const device of targetDevices) {
      states.value[device.deviceCode] = { device, status: "loading", points: [], distanceKm: 0 }
    }

    await Promise.all(targetDevices.map(async (device) => {
      const code = device.deviceCode
      try {
        const { data: points } = await getLocationHistoryApi({ deviceCode: code, start, end }, controller.signal)
        if (controller.signal.aborted) return
        states.value[code] = {
          device,
          status: points.length ? "success" : "empty",
          points,
          distanceKm: calcTrackDistanceKm(points)
        }
      } catch (error) {
        if (controller.signal.aborted || axios.isCancel(error)) return
        states.value[code] = {
          device,
          status: "error",
          points: [],
          distanceKm: 0,
          error: error instanceof Error ? error.message : "查询失败"
        }
      }
    }))

    if (controller.signal.aborted) return
    queryLoading.value = false

    if (!states.value[activeCode.value || ""]?.points.length) {
      activeCode.value = selectedCodes.value.find(code => states.value[code]?.points.length) || selectedCodes.value[0] || null
    }
  }

  /** 清空历史轨迹结果并直接中断未完成的旧请求，保留各设备当前最新位置标记 */
  function clearTracks() {
    queryAbort?.abort()
    queryAbort = null
    queryLoading.value = false
    states.value = {}
    notice.value = ""
  }

  watch(() => route.path, loadDevices, { immediate: true })

  watch(rangeMode, (mode) => {
    const hasQueried = Object.keys(states.value).length > 0
    if (mode !== "custom" && selectedCodes.value.length && (hasQueried || isDeviceMode.value)) {
      void queryTracks()
    } else {
      clearTracks()
    }
  })

  watch(customRange, () => {
    if (rangeMode.value === "custom") clearTracks()
  }, { deep: true })

  onUnmounted(() => {
    latestAbort?.abort()
    queryAbort?.abort()
  })

  return {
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
  }
}
