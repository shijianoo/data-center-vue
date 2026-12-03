import type { StationStatus } from "../station/type"

export interface OverviewHealthCheck {
  name: string
  status: string
  description?: string | null
}

export interface OverviewTcpClient {
  clientId: string
  registeredClientId: string
  isRegistrationIdDuplicated: boolean
  remoteAddress: string
  remotePort: number
  connectedAt: string
  lastReceivedAt?: string | null
  receivedBytes: number | string
  sentBytes: number | string
}

export interface OverviewTcpServer {
  name: string
  port: number
  state: "Stopped" | "Starting" | "Running" | "Stopping" | "Faulted"
  lastError?: string | null
  clientCount: number
  clients: OverviewTcpClient[]
}

export interface OverviewPlatform {
  checkedAt: string
  ready: boolean
  checks: OverviewHealthCheck[]
  servers: OverviewTcpServer[]
}

export interface OverviewParameterGroup {
  parameterGroupId: number
  name: string
  reportIntervalMinutes: number
  lastReceivedAt?: string | null
  lastObservedAt?: string | null
  state: "NoData" | "Normal" | "Overdue"
}

export interface OverviewDevice {
  deviceId: number
  mn: string
  isEnabled: boolean
  lastSeenAt?: string | null
}

export interface OverviewStation {
  stationId: number
  code: string
  name: string
  configuredStatus: StationStatus
  lastSeenAt?: string | null
  groups: OverviewParameterGroup[]
  devices: OverviewDevice[]
}

export interface OverviewDataQuality {
  from: string
  to: string
  pointCount: number | string
  normalFlagCount: number | string
  autoPassedCount: number | string
  autoFailedCount: number | string
  autoErrorCount: number | string
  autoSkippedCount: number | string
  manuallyValidCount: number | string
  delayedCount: number | string
  delayThresholdMinutes: number
}
