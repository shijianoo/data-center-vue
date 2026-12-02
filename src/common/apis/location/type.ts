export interface RawLatestLocation {
  id: string
  time: string
  lon: number
  lat: number
}

export interface RawHistoryLocation {
  time: string
  lon: number
  lat: number
}

export interface LocationPoint {
  time: string
  longitude: number
  latitude: number
}

export interface LatestLocation extends LocationPoint {
  deviceCode: string
}

export interface LocationHistoryQuery {
  deviceCode: string
  start: string
  end: string
  window?: string
}

export interface BatchLocationHistoryQuery {
  deviceCodes: string[]
  start: string
  end: string
  window?: string
}

/** 批量最新位置接口返回的原始字典（key 为设备编码） */
export type RawBatchLatestLocationMap = Record<string, RawHistoryLocation | null | undefined>

/** 批量历史轨迹接口返回的原始字典（key 为设备编码） */
export type RawBatchHistoryLocationMap = Record<string, RawHistoryLocation[] | null | undefined>
