import type { RouteRecordRaw } from "vue-router"
import type { Project } from "@/common/apis/projects/type"
import { createEcoCenterRoutes } from "../../eco-center"
import { liangwan2Config } from "./config"

/**
 * 两湾二期默认展示运行总览；指定用户以数据查询为首页。
 */
export function getLiangWanRoute(project: Project): RouteRecordRaw[] {
  return createEcoCenterRoutes(project, liangwan2Config)
}
