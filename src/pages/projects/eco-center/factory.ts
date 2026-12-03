import type { RouteRecordRaw } from "vue-router"
import type { EcoLogoTitle, EcoModuleEntry, EcoModuleKey, EcoModuleOption, EcoProjectConfig } from "./config/types"
import type { Project } from "@/common/apis/projects/type"
import { useUserStore } from "@/pinia/stores/user"
import { registerEcoProjectConfig } from "./config/context"

interface ModuleDefaultMeta {
  defaultPath: string
  defaultTitle: string
  nameSuffix: string
  defaultComponent: () => Promise<any>
}

const MODULE_DEFAULTS: Record<EcoModuleKey, ModuleDefaultMeta> = {
  overview: {
    defaultPath: "overview",
    defaultTitle: "运行总览",
    nameSuffix: "Overview",
    defaultComponent: () => import("./overview/Overview.vue")
  },
  siteMap: {
    defaultPath: "site-map",
    defaultTitle: "站点地图",
    nameSuffix: "SiteMap",
    defaultComponent: () => import("./site-map/SiteMap.vue")
  },
  dataQuery: {
    defaultPath: "data-query",
    defaultTitle: "数据查询",
    nameSuffix: "DataQuery",
    defaultComponent: () => import("./data-query/DataQuery.vue")
  },
  dataReview: {
    defaultPath: "data-review",
    defaultTitle: "数据审核",
    nameSuffix: "DataReview",
    defaultComponent: () => import("./data-review/DataReview.vue")
  },
  statistics: {
    defaultPath: "statistics",
    defaultTitle: "统计分析",
    nameSuffix: "Statistics",
    defaultComponent: () => import("./statistics/StatisticsAnalysis.vue")
  },
  operations: {
    defaultPath: "operations",
    defaultTitle: "运维管理",
    nameSuffix: "Operations",
    defaultComponent: () => import("./operations/OperationsManagement.vue")
  }
}

function normalizeModuleEntry(entry: EcoModuleEntry): EcoModuleOption {
  return typeof entry === "string" ? { key: entry } : entry
}

function resolveLogoTitle(project: Project, config: EcoProjectConfig): EcoLogoTitle {
  if (typeof config.logoTitle === "function") {
    return config.logoTitle(project)
  }
  return {
    primary: config.logoTitle?.primary || project.name || "海洋监测数据平台",
    sub: config.logoTitle?.sub || "海洋生态环境监测"
  }
}

function sanitizeRoutePrefix(projectCode: string): string {
  return `Eco_${projectCode.replace(/[^a-z0-9]/gi, "_")}_`
}

/**
 * 统一 EcoCenter 路由工厂：
 * 1. 注册当前项目配置到上下文中心；
 * 2. 按 modules 配置与当前用户权限裁剪一级路由；
 * 3. 若未显式指定首页（path === ""），自动将第一个可见模块作为默认首页。
 */
export function createEcoCenterRoutes(project: Project, config: EcoProjectConfig): RouteRecordRaw[] {
  registerEcoProjectConfig(config)

  const userStore = useUserStore()
  const logoTitle = resolveLogoTitle(project, config)
  const namePrefix = config.routeNamePrefix || sanitizeRoutePrefix(config.projectCode)

  const visibleModules = config.modules
    .map(normalizeModuleEntry)
    .filter((mod) => {
      if (mod.platformOnly && !userStore.isPlatformUser) return false
      if (mod.visible && !mod.visible(userStore)) return false
      return true
    })

  const hasExplicitHome = visibleModules.some(mod => mod.path === "")

  return visibleModules.map((mod, index) => {
    const defaults = MODULE_DEFAULTS[mod.key]
    const path = mod.path !== undefined
      ? mod.path
      : (!hasExplicitHome && index === 0 ? "" : defaults.defaultPath)

    return {
      path,
      name: mod.name || `${namePrefix}${defaults.nameSuffix}`,
      component: mod.component || defaults.defaultComponent,
      meta: {
        title: mod.title || defaults.defaultTitle,
        logoTitle
      }
    }
  })
}
