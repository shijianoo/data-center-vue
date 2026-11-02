import type { OverviewDataQuality, OverviewPlatform, OverviewStation } from "./type"
import { ecoClient } from "../client"

export function getOverviewPlatform() {
  return ecoClient.get<OverviewPlatform>("/overview/platform")
}

export function getOverviewStations() {
  return ecoClient.get<OverviewStation[]>("/overview/stations")
}

export function getOverviewDataQuality() {
  return ecoClient.get<OverviewDataQuality>("/overview/data-quality")
}
