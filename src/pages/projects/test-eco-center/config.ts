import type { EcoProjectConfig } from "../eco-center"

/**
 * 海洋生态环境监测-测试环境（test-eco-center）项目声明式配置。
 * 展示全部页面，不做特定账号过滤或页面隐藏，仅保留平台内置的平台用户角色权限控制。
 */
export const testEcoCenterConfig: EcoProjectConfig = {
  projectCode: "test-eco-center",
  routeNamePrefix: "TestEcoCenter",
  logoTitle: project => ({
    primary: project.name || "海洋生态环境监测-测试环境",
    sub: "海洋生态环境监测"
  }),
  api: {
    baseUrl: {
      dev: "http://121.40.241.229:9005/api/v1",
      prod: "http://121.40.241.229:9005/api/v1"
    }
  },
  modules: [
    // "overview",
    "siteMap",
    "dataQuery",
    // "dataReview",
    // "statistics",
    "operations"
  ],
  dataQuery: {
    tabs: ["list", "chart", "qc"],
    showGranularity: true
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
    showWaterQualityGrade: true
  }
}
