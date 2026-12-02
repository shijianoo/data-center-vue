import type { TrackDevice, TrackDeviceState, TrackPoint, TrackRangeMode } from "./track-types"
import axios from "axios"
import dayjs from "dayjs"
import { computed, onUnmounted, ref, watch } from "vue"
import { useRoute } from "vue-router"
import {
  calcTrackDistanceKm,
  getBatchLatestLocationsApi,
  getBatchLocationHistoryApi,
  getLatestLocationApi,
  getLocationHistoryApi
} from "@/common/apis/location"
import { getProjectByKeyApi } from "@/common/apis/projects"
import { getDeviceModelStatisticsApi } from "@/common/apis/statistics/projects"
import { getTenantDeviceByCodeApi } from "@/common/apis/statistics/tenants"
import { TRACK_COLORS } from "./track-types"

/**
 * 轨迹查询状态管理：
 * 1. 单设备查询调用单设备 GET 接口（/location/latest、/location/history）
 * 2. 多设备场景自动调用批量 POST 接口（/location/batch-latest、/location/batch-history）
 * 3. 使用标准 AbortController 在切换或清空时中断未完成的旧请求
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

  /** 获取最新定位：单台设备走单查询接口，多台设备走批量接口 */
  async function loadLatestLocations(codes: string[]) {
    if (!codes.length) return
    const controller = new AbortController()
    latestAbort = controller

    try {
      if (codes.length === 1) {
        const { data } = await getLatestLocationApi(codes[0], controller.signal)
        if (!controller.signal.aborted) {
          latestPositions.value = data ? { [codes[0]]: data } : {}
        }
      } else {
        const { data } = await getBatchLatestLocationsApi(codes, controller.signal)
        if (!controller.signal.aborted) {
          latestPositions.value = data
        }
      }
    } catch {
      // 最新位置获取失败或取消时不阻断历史轨迹查询交互
    }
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

      void loadLatestLocations(devices.value.map(d => d.deviceCode))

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

  /** 查询历史轨迹：仅选单台设备时使用单查询接口，多台设备时使用批量接口 */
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

    const targetDevices = selectedCodes.value
      .map(code => devices.value.find(item => item.deviceCode === code))
      .filter((d): d is TrackDevice => Boolean(d))
    if (!targetDevices.length) return

    queryAbort?.abort()
    const controller = new AbortController()
    queryAbort = controller
    queryLoading.value = true
    notice.value = ""

    for (const device of targetDevices) {
      states.value[device.deviceCode] = { device, status: "loading", points: [], distanceKm: 0 }
    }

    try {
      if (targetDevices.length === 1) {
        const single = targetDevices[0]
        const { data: points } = await getLocationHistoryApi(
          { deviceCode: single.deviceCode, start, end },
          controller.signal
        )
        if (controller.signal.aborted) return
        states.value[single.deviceCode] = {
          device: single,
          status: points.length ? "success" : "empty",
          points,
          distanceKm: calcTrackDistanceKm(points)
        }
      } else {
        const { data: historyMap } = await getBatchLocationHistoryApi(
          { deviceCodes: targetDevices.map(d => d.deviceCode), start, end },
          controller.signal
        )
        if (controller.signal.aborted) return
        for (const device of targetDevices) {
          const points = historyMap[device.deviceCode] || []
          states.value[device.deviceCode] = {
            device,
            status: points.length ? "success" : "empty",
            points,
            distanceKm: calcTrackDistanceKm(points)
          }
        }
      }
    } catch (error) {
      if (controller.signal.aborted || axios.isCancel(error)) return
      const errMsg = error instanceof Error ? error.message : "查询失败"
      for (const device of targetDevices) {
        states.value[device.deviceCode] = {
          device,
          status: "error",
          points: [],
          distanceKm: 0,
          error: errMsg
        }
      }
    } finally {
      if (!controller.signal.aborted) {
        queryLoading.value = false
      }
    }

    if (controller.signal.aborted) return
    if (!states.value[activeCode.value || ""]?.points.length) {
      activeCode.value = selectedCodes.value.find(code => states.value[code]?.points.length) || selectedCodes.value[0] || null
    }
  }

  /** 清空历史轨迹结果并中断未完成的旧请求，保留各设备当前最新位置标记 */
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
