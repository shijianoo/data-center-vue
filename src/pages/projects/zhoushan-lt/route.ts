import type { RouteRecordRaw } from "vue-router"
import type { Project } from "@/common/apis/projects/type"
import { createEcoCenterRoutes } from "../eco-center"
import { zhoushanLtConfig } from "./config"

/**
 * 舟山市海洋蓝碳监测浮标项目路由。
 */
export function getZhoushanLtRoute(project: Project): RouteRecordRaw[] {
  return createEcoCenterRoutes(project, zhoushanLtConfig)
}
