import type { AxiosInstance, AxiosRequestConfig } from "axios"
import axios from "axios"
import { useTenantContextStore } from "@/pinia/stores/tenantContext"
import { getActiveEcoProjectConfig, resolveEcoEndpointUrl } from "../config/context"

/** 默认兜底服务地址。 */
const FALLBACK_BASE_URL = "http://121.40.241.229:9000/api/v1"

/** 按项目维度缓存独立的 Axios 实例，避免项目切换或不同配置之间互相干扰。 */
const clientCache = new Map<string, AxiosInstance>()

/**
 * 获取当前激活项目的 API BaseURL（来源于项目前端手动配置 EcoProjectConfig.api.baseUrl）。
 */
export function getActiveBaseUrl(): string {
  const config = getActiveEcoProjectConfig()
  return resolveEcoEndpointUrl(config?.api.baseUrl) || FALLBACK_BASE_URL
}

/** 获取当前激活项目对应的独立 Axios 客户端实例。 */
export function getEcoClient(): AxiosInstance {
  const project = useTenantContextStore().currentProject
  const projectCode = project?.projectCode || "__default__"
  const config = getActiveEcoProjectConfig()
  const baseURL = getActiveBaseUrl()
  const timeout = config?.api.timeout
  const headersKey = config?.api.headers ? JSON.stringify(config.api.headers) : ""
  const overridesKey = config?.api.endpointOverrides ? JSON.stringify(config.api.endpointOverrides) : ""
  const cacheKey = `${projectCode}|${baseURL}|${timeout ?? ""}|${headersKey}|${overridesKey}`

  const cached = clientCache.get(cacheKey)
  if (cached) return cached

  const instance = axios.create({
    baseURL,
    ...(timeout !== undefined ? { timeout } : {}),
    ...(config?.api.headers ? { headers: { ...config.api.headers } } : {})
  })

  if (config?.api.endpointOverrides) {
    const overrides = config.api.endpointOverrides
    instance.interceptors.request.use((reqConfig) => {
      if (reqConfig.url && overrides[reqConfig.url]) {
        reqConfig.url = overrides[reqConfig.url]
      }
      return reqConfig
    })
  }

  clientCache.set(cacheKey, instance)
  return instance
}

/**
 * 兼容层客户端：所有现有 API 模块无需改动调用方式，每次请求自动路由至当前激活项目的独立 Axios 实例。
 */
export const ecoClient = {
  request<T = any>(config: AxiosRequestConfig) {
    return getEcoClient().request<T>(config)
  },
  get<T = any>(url: string, config?: AxiosRequestConfig) {
    return getEcoClient().get<T>(url, config)
  },
  delete<T = any>(url: string, config?: AxiosRequestConfig) {
    return getEcoClient().delete<T>(url, config)
  },
  head<T = any>(url: string, config?: AxiosRequestConfig) {
    return getEcoClient().head<T>(url, config)
  },
  options<T = any>(url: string, config?: AxiosRequestConfig) {
    return getEcoClient().options<T>(url, config)
  },
  post<T = any>(url: string, data?: any, config?: AxiosRequestConfig) {
    return getEcoClient().post<T>(url, data, config)
  },
  put<T = any>(url: string, data?: any, config?: AxiosRequestConfig) {
    return getEcoClient().put<T>(url, data, config)
  },
  patch<T = any>(url: string, data?: any, config?: AxiosRequestConfig) {
    return getEcoClient().patch<T>(url, data, config)
  }
}

/**
 * 获取当前项目的 TCP Gateway 调试页面地址。
 * 优先级：config.api.tcpGatewayUrl > 从当前 API baseURL 自动推导。
 */
export function getTcpGatewayUrl(): string {
  const config = getActiveEcoProjectConfig()
  const configuredGateway = resolveEcoEndpointUrl(config?.api.tcpGatewayUrl)
  if (configuredGateway) return configuredGateway

  const apiUrl = new URL(getActiveBaseUrl(), window.location.origin)
  const rootPath = apiUrl.pathname.replace(/\/api\/v1\/?$/, "").replace(/\/$/, "")
  apiUrl.pathname = `${rootPath}/tcp-gateway`
  apiUrl.search = ""
  apiUrl.hash = ""
  return apiUrl.toString()
}

/** 将后端 ProblemDetails 转换为可直接展示的错误消息。 */
export function getApiErrorMessage(error: unknown, fallback = "操作失败，请稍后重试") {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { detail?: string, title?: string } | undefined
    return data?.detail || data?.title || error.message || fallback
  }
  return error instanceof Error ? error.message : fallback
}
