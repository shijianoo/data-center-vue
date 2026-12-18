import type { OverviewStation } from "../apis/overview/type"
import type { Station, StationMapItem, StationParameterGroup } from "../types"
import type { Project } from "@/common/apis/projects/type"
import type { useUserStore } from "@/pinia/stores/user"

/** 用户上下文，供配置回调判断权限与角色。 */
export type EcoUserStore = ReturnType<typeof useUserStore>

/** EcoCenter 支持的一级业务模块键。 */
export type EcoModuleKey
  = | "overview"
    | "siteMap"
    | "dataQuery"
    | "dataReview"
    | "statistics"
    | "operations"

/** 数据查询二级菜单键。 */
export type DataQueryTabKey = "list" | "chart" | "qc"

/** 数据审核二级菜单键。 */
export type DataReviewTabKey = "level1" | "level2" | "level3" | "progress"

/** 运维管理二级菜单键。 */
export type OperationMenuKey
  = | "parameters"
    | "stations"
    | "stationParameters"
    | "rules"
    | "bindings"
    | "dataDelete"
    | "maintenance"
    | "remoteDebug"
    | "ingestionMessages"

/** 服务端地址配置：支持单地址或按 dev/prod 区分。 */
export type EcoEndpointUrl = string | { dev: string, prod: string }

/** 一级模块配置项。 */
export interface EcoModuleOption {
  /** 模块键。 */
  key: EcoModuleKey
  /** 自定义菜单标题，不填使用默认标题。 */
  title?: string
  /** 自定义路由路径，不填使用默认路径（首个可见模块自动作为首页 ""）。 */
  path?: string
  /** 自定义路由名称，不填按 routeNamePrefix + 默认后缀生成。 */
  name?: string
  /** 是否仅平台用户（platform_admin / platform_ops）可见。 */
  platformOnly?: boolean
  /** 自定义可见性判断函数。 */
  visible?: (userStore: EcoUserStore) => boolean
  /** 允许单个项目替换为专属定制页面组件。 */
  component?: () => Promise<any>
}

export type EcoModuleEntry = EcoModuleKey | EcoModuleOption

export interface EcoApiConfig {
  /** 后端 API 基础地址（支持单地址或按 dev/prod 区分）。 */
  baseUrl: EcoEndpointUrl
  /** 可选 TCP Gateway 调试页地址；未配置时自动从 baseUrl 推导。 */
  tcpGatewayUrl?: EcoEndpointUrl
  /** 可选超时时间（毫秒）。 */
  timeout?: number
  /** 可选附加请求头。 */
  headers?: Record<string, string>
  /** 可选接口路径覆写映射（例如 { "/stations/map": "/custom/stations/map" }）。 */
  endpointOverrides?: Record<string, string>
}

export interface EcoDataQueryConfig {
  /** 默认范围 */
  defaultDayRange?: number
  /** 启用的二级菜单及顺序，默认 ["list", "chart"]。 */
  tabs?: DataQueryTabKey[]
  /** 是否显示时间粒度选择器，默认 true。 */
  showGranularity?: boolean
  /** 判断查询/导出时是否附带水质等级派生列。 */
  enableWaterQualityGrade?: (station: Station | undefined, group: StationParameterGroup | undefined) => boolean
  /** 质控数据页站点过滤函数（仅启用 "qc" 时生效）。 */
  qcStationFilter?: (station: Station) => boolean
  /** 质控数据页站点选择框占位提示。 */
  qcStationPlaceholder?: string
}

export interface EcoDataReviewConfig {
  /** 启用的审核二级菜单及顺序，默认 ["level1", "progress"]。 */
  tabs?: DataReviewTabKey[]
}

export interface EcoOperationsConfig {
  /** 启用的运维子菜单白名单；不传则按角色规则展示全部菜单。 */
  enabledMenus?: OperationMenuKey[]
  /** 是否允许普通租户进入运维管理查看“维护时段”，默认 true。 */
  allowTenantAccess?: boolean
}

export interface EcoSiteMapConfig {
  /** 初始地图中心点，默认 [121.9, 29.5]。 */
  defaultCenter?: [number, number]
  /** 初始缩放等级，默认 9。 */
  defaultZoom?: number
  /** 是否绘制电子围栏，默认 true。 */
  showGeofence?: boolean
  /** 是否显示轨迹查询按钮，默认 true。 */
  showTrajectory?: boolean
  /** 是否显示水质等级标签，默认 true。 */
  showWaterQualityGrade?: boolean
  /** 自定义站点 Marker 颜色规则。 */
  getMarkerColor?: (station: Station) => string
}

export interface EcoOverviewConfig {
  /** 运行总览页站点过滤规则。 */
  filterStations?: (stations: OverviewStation[], userStore: EcoUserStore) => OverviewStation[]
}

export interface EcoFiltersConfig {
  /** 通用站点列表过滤规则（用于数据查询、数据审核、统计分析等）。 */
  filterStations?: (stations: Station[], userStore: EcoUserStore) => Station[]
  /** 站点地图接口数据过滤规则。 */
  filterMapStations?: (items: StationMapItem[], userStore: EcoUserStore) => StationMapItem[]
  /** 对非平台用户隐藏的内部参数组关键词；不传使用默认关键词，传 [] 表示不隐藏。 */
  internalGroupKeywords?: string[]
  /** 日期选择器禁用规则。 */
  disabledDate?: (time: Date, userStore: EcoUserStore) => boolean
}

export interface EcoFormattingConfig {
  /** 附加或覆写的参数码值映射（与默认 leakst/doorst 合并）。 */
  parameterValueMap?: Record<string, Record<string | number, string>>
  /** 项目专属参数值格式化钩子；返回非 undefined 值时直接采用该结果。 */
  customFormatValue?: (
    cell: { valueText?: string | null, numericValue?: number | null },
    column: { decimalPlaces?: number | null, code?: string, dataType?: string, isDerived?: boolean }
  ) => string | undefined
}

export interface EcoLogoTitle {
  primary: string
  sub: string
}

/** EcoCenter 声明式项目配置。 */
export interface EcoProjectConfig {
  /** 绑定的项目编号（需与 Project.projectCode 一致）。 */
  projectCode: string
  /** 路由名称前缀（如 "NingboHKY2"、"ZhoushanLt"），缺省时使用 projectCode 规范化字符串。 */
  routeNamePrefix?: string
  /** 顶部 Logo 标题配置，支持静态对象或基于 Project 动态计算。 */
  logoTitle?: Partial<EcoLogoTitle> | ((project: Project) => EcoLogoTitle)
  /** 后端服务端配置。 */
  api: EcoApiConfig
  /** 一级页面模块裁剪及顺序配置。 */
  modules: EcoModuleEntry[]
  /** 数据查询模块裁剪与行为配置。 */
  dataQuery?: EcoDataQueryConfig
  /** 数据审核模块裁剪配置。 */
  dataReview?: EcoDataReviewConfig
  /** 运维管理模块裁剪配置。 */
  operations?: EcoOperationsConfig
  /** 站点地图配置。 */
  siteMap?: EcoSiteMapConfig
  /** 运行总览配置。 */
  overview?: EcoOverviewConfig
  /** 站点、参数组与日期过滤规则。 */
  filters?: EcoFiltersConfig
  /** 参数值展示与格式化扩展。 */
  formatting?: EcoFormattingConfig
}
