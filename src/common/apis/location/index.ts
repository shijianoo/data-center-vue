import type {
  BatchLocationHistoryQuery,
  LatestLocation,
  LocationHistoryQuery,
  LocationPoint,
  RawBatchHistoryLocationMap,
  RawBatchLatestLocationMap,
  RawHistoryLocation,
  RawLatestLocation
} from "./type"
import { dataCenterRequest } from "@/http/axios"

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * 根据查询时间跨度自动计算服务端降采样窗口（支持 *h / *d），
 * 避免长周期查询返回过于密集的经纬度点。
 */
export function resolveTrackWindow(start: string, end: string): string | undefined {
  const spanMs = Date.parse(end) - Date.parse(start)
  if (!Number.isFinite(spanMs) || spanMs <= 2 * DAY_MS) return undefined
  if (spanMs <= 7 * DAY_MS) return "1h"
  if (spanMs <= 15 * DAY_MS) return "2h"
  if (spanMs <= 31 * DAY_MS) return "4h"
  if (spanMs <= 90 * DAY_MS) return "12h"
  if (spanMs <= 365 * DAY_MS) return "1d"
  return "2d"
}

/** 校验并转换单条经纬度记录，过滤非数字、越界坐标与非法时间 */
export function normalizeLocationPoint(row: unknown): LocationPoint | null {
  if (!row || typeof row !== "object") return null
  const item = row as Partial<RawHistoryLocation>
  if (typeof item.time !== "string" || typeof item.lon !== "number" || typeof item.lat !== "number") {
    return null
  }
  const parsedTime = Date.parse(item.time)
  if (!Number.isFinite(parsedTime) || !Number.isFinite(item.lon) || !Number.isFinite(item.lat)) {
    return null
  }
  if (item.lon < -180 || item.lon > 180 || item.lat < -90 || item.lat > 90) {
    return null
  }
  return {
    time: new Date(parsedTime).toISOString(),
    longitude: item.lon,
    latitude: item.lat
  }
}

/** 规范化最新位置响应对象；忽略空响应及未定位的 (0, 0) 坐标 */
export function normalizeLatestLocation(payload: unknown, fallbackDeviceCode = ""): LatestLocation | null {
  const point = normalizeLocationPoint(payload)
  if (!point || (point.longitude === 0 && point.latitude === 0)) {
    return null
  }
  const raw = payload as Partial<RawLatestLocation>
  return {
    ...point,
    deviceCode: typeof raw.id === "string" && raw.id ? raw.id : fallbackDeviceCode
  }
}

/** 规范化历史轨迹数组并按采样时间升序排列 */
export function normalizeTrackPoints(payload: unknown): LocationPoint[] {
  if (!Array.isArray(payload)) return []
  return payload
    .map(normalizeLocationPoint)
    .filter((point): point is LocationPoint => point !== null)
    .sort((a, b) => Date.parse(a.time) - Date.parse(b.time))
}

/** 规范化批量最新位置字典 */
export function normalizeBatchLatestLocations(payload: unknown): Record<string, LatestLocation> {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return {}
  const result: Record<string, LatestLocation> = {}
  for (const [code, item] of Object.entries(payload as RawBatchLatestLocationMap)) {
    const normalized = normalizeLatestLocation(item, code)
    if (normalized) result[code] = normalized
  }
  return result
}

/** 规范化批量历史轨迹字典 */
export function normalizeBatchHistoryLocations(payload: unknown): Record<string, LocationPoint[]> {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return {}
  const result: Record<string, LocationPoint[]> = {}
  for (const [code, rows] of Object.entries(payload as RawBatchHistoryLocationMap)) {
    result[code] = normalizeTrackPoints(rows)
  }
  return result
}

/** 使用 Haversine 公式计算轨迹相邻采样点的累计球面漂移距离（单位：km） */
export function calcTrackDistanceKm(points: LocationPoint[]): number {
  if (points.length < 2) return 0
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const R = 6371
  let totalKm = 0

  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1]
    const curr = points[i]
    const dLat = toRad(curr.latitude - prev.latitude)
    const dLon = toRad(curr.longitude - prev.longitude)
    const a = Math.sin(dLat / 2) ** 2
      + Math.cos(toRad(prev.latitude)) * Math.cos(toRad(curr.latitude)) * Math.sin(dLon / 2) ** 2
    totalKm += 2 * R * Math.asin(Math.min(1, Math.sqrt(a)))
  }
  return Number(totalKm.toFixed(1))
}

/** 获取单台设备当前最新的经纬度位置 */
export function getLatestLocationApi(deviceCode: string, signal?: AbortSignal) {
  return dataCenterRequest<ApiResponseData<RawLatestLocation | null>>({
    url: "/location/latest",
    method: "get",
    params: { deviceCode },
    ...(signal ? { signal } : {})
  }).then(response => ({
    ...response,
    data: normalizeLatestLocation(response.data, deviceCode)
  }))
}

/** 批量获取多台设备当前最新的经纬度位置（返回以 deviceCode 为 key 的字典） */
export function getBatchLatestLocationsApi(deviceCodes: string[], signal?: AbortSignal) {
  return dataCenterRequest<ApiResponseData<RawBatchLatestLocationMap>>({
    url: "/location/batch-latest",
    method: "post",
    data: deviceCodes,
    ...(signal ? { signal } : {})
  }).then(response => ({
    ...response,
    data: normalizeBatchLatestLocations(response.data)
  }))
}

/** 获取单台设备在时间区间内的历史轨迹点 */
export function getLocationHistoryApi(query: LocationHistoryQuery, signal?: AbortSignal) {
  const window = query.window ?? resolveTrackWindow(query.start, query.end)
  return dataCenterRequest<ApiResponseData<RawHistoryLocation[]>>({
    url: "/location/history",
    method: "get",
    params: {
      deviceCode: query.deviceCode,
      start: query.start,
      end: query.end,
      ...(window ? { window } : {})
    },
    ...(signal ? { signal } : {})
  }).then(response => ({
    ...response,
    data: normalizeTrackPoints(response.data)
  }))
}

/** 批量获取多台设备在时间区间内的历史轨迹点（返回以 deviceCode 为 key 的字典） */
export function getBatchLocationHistoryApi(query: BatchLocationHistoryQuery, signal?: AbortSignal) {
  const window = query.window ?? resolveTrackWindow(query.start, query.end)
  return dataCenterRequest<ApiResponseData<RawBatchHistoryLocationMap>>({
    url: "/location/batch-history",
    method: "post",
    data: {
      deviceCodes: query.deviceCodes,
      start: query.start,
      end: query.end,
      ...(window ? { window } : {})
    },
    ...(signal ? { signal } : {})
  }).then(response => ({
    ...response,
    data: normalizeBatchHistoryLocations(response.data)
  }))
}
