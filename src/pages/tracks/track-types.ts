import type { LocationPoint } from "@/common/apis/location/type"

export type TrackPoint = LocationPoint

export type TrackRangeMode = "24h" | "7d" | "30d" | "custom"

export type TrackStatus = "loading" | "success" | "empty" | "error"

export interface TrackDevice {
  deviceCode: string
  serialNumber?: string
  displayName?: string
  deviceName?: string
}

export interface TrackDeviceState {
  device: TrackDevice
  status: TrackStatus
  points: TrackPoint[]
  distanceKm: number
  error?: string
}

/** 多设备叠加对比的循环色板 */
export const TRACK_COLORS = [
  "#2563eb",
  "#e11d48",
  "#059669",
  "#d97706",
  "#7c3aed",
  "#0891b2",
  "#dc2626",
  "#4f46e5",
  "#65a30d",
  "#ea580c",
  "#0d9488",
  "#9333ea"
]

export function getTrackDeviceName(device?: TrackDevice | null) {
  if (!device) return ""
  return device.displayName || device.deviceName || device.serialNumber || device.deviceCode
}
