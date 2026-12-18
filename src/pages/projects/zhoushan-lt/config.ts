import type { EcoProjectConfig } from "../eco-center"

/**
 * 舟山市海洋蓝碳监测浮标（QHH0148-2026184-3）项目声明式配置。
 * 仅保留「站点地图」「数据查询（数据列表 + 历史曲线）」，「运维管理」仅平台运维/管理员可见。
 */
export const zhoushanLtConfig: EcoProjectConfig = {
  projectCode: "QHH0148-2026338",
  routeNamePrefix: "ZhoushanLt",
  logoTitle: project => ({
    primary: project.name || "舟山市海洋蓝碳监测浮标",
    sub: "舟山市生态环境局"
  }),
  api: {
    baseUrl: {
      dev: "http://121.40.241.229:9010/api/v1",
      prod: "http://121.40.241.229:9010/api/v1"
    }
  },
  modules: [
    "dataQuery",
    {
      key: "operations",
      platformOnly: true
    }
  ],
  dataQuery: {
    defaultDayRange: 1,
    tabs: ["list", "chart"],
    showGranularity: true
  },
  operations: {
    allowTenantAccess: false
  }
}
