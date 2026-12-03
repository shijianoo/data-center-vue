import type { EcoEndpointUrl, EcoProjectConfig } from "./types"
import { computed } from "vue"
import { useTenantContextStore } from "@/pinia/stores/tenantContext"

/** 已注册的 EcoCenter 项目配置表（按 projectCode 索引）。 */
const ecoConfigRegistry = new Map<string, EcoProjectConfig>()

/** 注册一个 EcoCenter 项目配置，供路由工厂、API 客户端与业务页面共享。 */
export function registerEcoProjectConfig(config: EcoProjectConfig): EcoProjectConfig {
  ecoConfigRegistry.set(config.projectCode, config)
  return config
}

/** 按项目编号查询已注册配置。 */
export function getEcoProjectConfigByCode(projectCode?: string | null): EcoProjectConfig | undefined {
  if (!projectCode) return undefined
  return ecoConfigRegistry.get(projectCode)
}

/** 获取当前激活项目的 EcoCenter 配置（非响应式，供工具函数与 API 层使用）。 */
export function getActiveEcoProjectConfig(): EcoProjectConfig | undefined {
  const projectCode = useTenantContextStore().currentProject?.projectCode
  return getEcoProjectConfigByCode(projectCode)
}

/** 响应式获取当前激活项目的 EcoCenter 配置（供 Vue 组件与 Composable 使用）。 */
export function useEcoProjectConfig() {
  const tenantContextStore = useTenantContextStore()
  const currentProject = computed(() => tenantContextStore.currentProject)
  const config = computed(() => getEcoProjectConfigByCode(currentProject.value?.projectCode))
  return {
    currentProject,
    config
  }
}

/** 解析支持 dev/prod 区分的服务端地址。 */
export function resolveEcoEndpointUrl(endpoint?: EcoEndpointUrl): string | undefined {
  if (!endpoint) return undefined
  if (typeof endpoint === "string") return endpoint
  return import.meta.env.DEV ? endpoint.dev : endpoint.prod
}
