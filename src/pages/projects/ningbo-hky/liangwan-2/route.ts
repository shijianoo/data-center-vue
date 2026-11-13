import type { RouteRecordRaw } from "vue-router"
import type { Project } from "@/common/apis/projects/type"
import { useUserStore } from "@/pinia/stores/user"

/**
 * 两湾二期默认展示运行总览；指定用户以数据查询为首页。
 * 每个业务页面内部的二级菜单由 el-menu + 异步 component 承载，不再创建子路由。
 */
export function getLiangWanRoute(project: Project): RouteRecordRaw[] {
  const logoTitle = { primary: project.name || "两湾一港数据平台", sub: "海洋生态环境监测" }
  const isHmCeshi = useUserStore().user?.userName === "hm-ceshi"
  return [
    ...(!isHmCeshi
      ? [{
          path: "",
          name: "NingboHKY2Overview",
          component: () => import("./overview/Overview.vue"),
          meta: { title: "运行总览", logoTitle }
        }, {
          path: "site-map",
          name: "NingboHKY2SiteMap",
          component: () => import("./site-map/SiteMap.vue"),
          meta: { title: "站点地图", logoTitle }
        }]
      : []),
    {
      path: isHmCeshi ? "" : "data-query",
      name: "NingboHKY2DataQuery",
      component: () => import("./data-query/DataQuery.vue"),
      meta: { title: "数据查询", logoTitle }
    },
    {
      path: "data-review",
      name: "NingboHKY2DataReview",
      component: () => import("./data-review/DataReview.vue"),
      meta: { title: "数据审核", logoTitle }
    },
    {
      path: "statistics",
      name: "NingboHKY2Statistics",
      component: () => import("./statistics/StatisticsAnalysis.vue"),
      meta: { title: "统计分析", logoTitle }
    },
    {
      path: "operations",
      name: "NingboHKY2Operations",
      component: () => import("./operations/OperationsManagement.vue"),
      meta: { title: "运维管理", logoTitle }
    }
  ]
}
