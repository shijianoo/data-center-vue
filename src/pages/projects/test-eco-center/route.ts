import type { RouteRecordRaw } from "vue-router"
import type { Project } from "@/common/apis/projects/type"
import { createEcoCenterRoutes } from "../eco-center"
import { testEcoCenterConfig } from "./config"

/**
 * 海洋生态环境监测-测试环境项目路由。
 */
export function getTestEcoCenterRoute(project: Project): RouteRecordRaw[] {
  return createEcoCenterRoutes(project, testEcoCenterConfig)
}
