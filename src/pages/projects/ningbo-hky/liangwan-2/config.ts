import type { EcoProjectConfig } from "../../eco-center"

const HM_CESHI_MIN_DATE = new Date(2026, 8, 1)

/**
 * 两湾二期（QHH0148-2026184-2）项目声明式配置。
 * 所有原两湾专属业务特判均收敛在此文件中，与 eco-center 共享内核解耦。
 */
export const liangwan2Config: EcoProjectConfig = {
  projectCode: "QHH0148-2026184-2",
  routeNamePrefix: "NingboHKY2",
  logoTitle: project => ({
    primary: project.name || "两湾一港数据平台",
    sub: "海洋生态环境监测"
  }),
  api: {
    baseUrl: {
      dev: "http://121.40.241.229:9000/api/v1",
      prod: "http://121.40.241.229:9000/api/v1"
    }
  },
  modules: [
    {
      key: "overview",
      visible: userStore => userStore.user?.userName !== "hm-ceshi"
    },
    {
      key: "siteMap",
      visible: userStore => userStore.user?.userName !== "hm-ceshi"
    },
    "dataQuery",
    "dataReview",
    "statistics",
    "operations"
  ],
  dataQuery: {
    tabs: ["list", "chart", "qc"],
    showGranularity: true,
    enableWaterQualityGrade: (station, group) => {
      const stationCode = String(station?.code || (station as any)?.mn || "")
      return (group?.name?.includes("水质") ?? false) && stationCode.startsWith("26")
    },
    qcStationFilter: (station) => {
      const mn = String(station.code || (station as any).mn || "")
      return mn.toUpperCase().startsWith("NBA")
    },
    qcStationPlaceholder: "请选择NBA站点"
  },
  dataReview: {
    tabs: ["level1", "progress"]
  },
  operations: {
    allowTenantAccess: true
  },
  siteMap: {
    defaultCenter: [121.9, 29.5],
    defaultZoom: 9,
    showGeofence: true,
    showTrajectory: true,
    showWaterQualityGrade: true,
    getMarkerColor: station => (station.name.includes("岸基站") ? "#10b981" : "#3b82f6")
  },
  overview: {
    // 初始化数据中的测试站点不参与运行总览展示及上报统计。
    filterStations: stations => stations.filter(station => station.code !== "26300")
  },
  filters: {
    filterStations(stations, userStore) {
      let filtered = stations
      if (!userStore.isPlatformUser) {
        filtered = filtered.filter(station => station.code !== "26300")
      }
      if (userStore.user?.userName === "hm-ceshi") {
        filtered = filtered.filter(station => station.code.startsWith("NBA") || station.code.startsWith("LQ"))
      }
      return filtered
    },
    filterMapStations(items, userStore) {
      if (!userStore.isPlatformUser) {
        return items.filter(item => item.station.code !== "26300")
      }
      return items
    },
    internalGroupKeywords: ["系统", "GPS", "太阳能", "营养盐-原始"],
    disabledDate(time, userStore) {
      if (userStore.user?.userName === "hm-ceshi") {
        return time.getTime() < HM_CESHI_MIN_DATE.getTime()
      }
      return false
    }
  },
  formatting: {
    customFormatValue(cell, column) {
      if (column.code === "HY0206" && cell.numericValue != null) {
        return (cell.numericValue / 1000).toFixed(3)
      }
      return undefined
    }
  }
}
