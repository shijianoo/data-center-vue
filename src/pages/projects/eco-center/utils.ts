import type { AutoReviewStatus, IngestionSource, ManualReviewStatus } from "./types"

import dayjs from "dayjs"
import { getActiveEcoProjectConfig } from "./config/context"

/** 自动审核状态的中文名称。 */
export const autoReviewLabels: Record<string, string> = {
  Passed: "通过",
  Failed: "未通过",
  Error: "规则异常",
  NoRule: "未配置规则"
}

/** 报文/数据来源中文名称。 */
export const ingestionSourceLabels: Record<string, string> = {
  Tcp: "TCP 网关",
  Beidou: "北斗转发",
  HttpApi: "HTTP 接口",
  HistoricalBackfill: "历史补传",
  Unknown: "未知"
}

/** 格式化报文/数据来源。 */
export function displayIngestionSource(source?: IngestionSource | string | null): string {
  if (!source) return "—"
  return ingestionSourceLabels[source] || source
}

/** 仅平台用户可见的内部系统/运维类参数组关键词。 */
export const INTERNAL_SYSTEM_GROUP_KEYWORDS = ["系统", "GPS", "太阳能", "营养盐-原始"]

/**
 * 判断指定参数组名称在当前用户身份下是否可见。
 * 只要当前用户为平台用户（isPlatformUser 为 truthy）即显示；非平台用户按项目配置（或默认关键词）隐藏内部系统类参数组。
 */
export function isParameterGroupVisible(
  groupName?: string | null,
  isPlatformUser?: boolean | string,
  keywords?: string[]
): boolean {
  if (!groupName) return false
  if (isPlatformUser) return true
  const hiddenKeywords = keywords ?? getActiveEcoProjectConfig()?.filters?.internalGroupKeywords ?? INTERNAL_SYSTEM_GROUP_KEYWORDS
  if (!hiddenKeywords.length) return true
  const lowerName = groupName.toLowerCase()
  return !hiddenKeywords.some(kw => lowerName.includes(kw.toLowerCase()))
}

/**
 * 根据用户身份过滤可展示的参数组列表。
 */
export function filterVisibleParameterGroups<T extends { name?: string, parameterGroupName?: string }>(
  groups: T[],
  isPlatformUser?: boolean | string,
  keywords?: string[]
): T[] {
  if (isPlatformUser) return groups
  return groups.filter(g => isParameterGroupVisible(g.name ?? g.parameterGroupName, isPlatformUser, keywords))
}

/** 报文/数据来源对应 Element Plus 标签类型。 */
export function ingestionSourceTagType(source?: IngestionSource | string | null): "info" | "warning" | "success" | "primary" {
  if (source === "Tcp") return "info"
  if (source === "Beidou") return "warning"
  if (source === "HttpApi") return "success"
  if (source === "HistoricalBackfill") return "warning"
  return "info"
}

/** 人工审核状态的中文名称。 */
export const manualReviewLabels: Record<ManualReviewStatus, string> = {
  Valid: "有效",
  Invalid: "无效",
  Fault: "故障",
  Suspect: "可疑",
  AboveUpperLimit: "超上限",
  BelowLowerLimit: "低于下限"
}

/** 自动审核状态对应 Element Plus 标签类型。 */
export function autoReviewTagType(status?: AutoReviewStatus) {
  if (status === "Passed") return "success"
  if (status === "Failed") return "danger"
  if (status === "Error") return "warning"
  return "info"
}

/** 默认查询最近 24 小时，返回 Element Plus 时间选择器需要的 Date 数组。 */
export function getDefaultDateRange(hours = 24): [Date, Date] {
  const end = new Date()
  return [new Date(end.getTime() - hours * 60 * 60 * 1000), end]
}

/** 返回从过去指定天数（默认 5 天）00:00:00 到今天 23:59:59 的完整日期范围。 */
export function getWholeDayRange(days = 5, value: Date | string = new Date()): [Date, Date] {
  const end = dayjs(value).endOf("day").toDate()
  const start = dayjs(value).subtract(days, "day").startOf("day").toDate()
  return [start, end]
}

/** 将所选开始日期规范化为当天 00:00:00。 */
export function toDayStartIso(value: Date | string) {
  return dayjs(value).startOf("day").format("YYYY-MM-DDTHH:mm:ss")
}

/** 将所选结束日期规范化为当天 23:59:59。 */
export function toDayEndIso(value: Date | string) {
  return dayjs(value).endOf("day").format("YYYY-MM-DDTHH:mm:ss")
}

/** 将所选末日规范化为次日 00:00:00（满足半开区间 [from, to) 的 to 参数要求）。 */
export function toNextDayStartIso(value: Date | string) {
  return dayjs(value).add(1, "day").startOf("day").format("YYYY-MM-DDTHH:mm:ss")
}

/** 按用户选择的具体时分秒格式化本地 ISO 时间，供维护时段等精确时间配置使用。 */
export function toLocalIso(value: Date | string) {
  return dayjs(value).format("YYYY-MM-DDTHH:mm:ss")
}

/** 展示日期时间，空值统一显示短横线。 */
export function displayTime(value?: string | null) {
  return value ? dayjs(value).format("YYYY-MM-DD HH:mm:ss") : "—"
}

/** 将 0～1 的比例格式化为百分数。 */
export function displayRate(value?: number | null) {
  return value == null ? "—" : `${(value * 100).toFixed(2)}%`
}

/** 参数表头单行显示为“名称(单位)”，无单位时仅显示名称。 */
export function displayParameterLabel(column: { name: string, unit?: string | null }) {
  return column.unit ? `${column.name}(${column.unit})` : column.name
}

/** 水质等级 numericValue 到中文标准等级的映射。 */
export const waterQualityGradeMap: Record<number, string> = {
  1: "Ⅰ类",
  2: "Ⅱ类",
  3: "Ⅲ类",
  4: "Ⅳ类",
  5: "劣Ⅳ类"
}

/** 水质等级字符串映射。 */
export const waterQualityGradeLabels: Record<string, string> = {
  ClassI: "Ⅰ类",
  ClassII: "Ⅱ类",
  ClassIII: "Ⅲ类",
  ClassIV: "Ⅳ类",
  ClassV: "劣Ⅳ类",
  1: "Ⅰ类",
  2: "Ⅱ类",
  3: "Ⅲ类",
  4: "Ⅳ类",
  5: "劣Ⅳ类",
  一类: "Ⅰ类",
  二类: "Ⅱ类",
  三类: "Ⅲ类",
  四类: "Ⅳ类",
  劣四类: "劣Ⅳ类"
}

/** 格式化水质等级字符串。 */
export function formatWaterQualityGrade(grade?: string | null): string {
  if (!grade) return "—"
  return waterQualityGradeLabels[grade] || grade
}

/** 水质等级对应 Element Plus 标签类型。 */
export function waterQualityGradeTagType(grade?: string | null): "success" | "info" | "warning" | "danger" {
  if (!grade) return "info"
  const formatted = formatWaterQualityGrade(grade)
  if (formatted === "Ⅰ类" || formatted === "Ⅱ类") return "success"
  if (formatted === "Ⅲ类") return "info"
  if (formatted === "Ⅳ类") return "warning"
  if (formatted === "劣Ⅳ类") return "danger"
  return "info"
}

/** 格式化水质等级单元格。 */
export function displayWaterQualityGrade(cell: { valueText?: string | null, numericValue?: number | null } | null | undefined): string {
  if (!cell) return "—"
  if (cell.numericValue != null && waterQualityGradeMap[cell.numericValue]) {
    return waterQualityGradeMap[cell.numericValue]
  }
  return formatWaterQualityGrade(cell.valueText ?? cell.numericValue?.toString())
}

/** 特定参数 code 的值映射配置（例如状态码转为可读文本）。 */
export const parameterValueMap: Record<string, Record<string | number, string>> = {
  leakst: {
    0: "未进水",
    1: "已进水",
    2: "断路",
    3: "短路"
  },
  doorst: {
    0: "关舱",
    1: "开舱"
  }
}

/**
 * 按参数配置格式化测量值。
 * decimalPlaces 大于等于 0 时严格保留指定小数位（为 0 时不显示小数部分）；为 null/undefined 时保留后端完整值文本。
 */
export function displayMeasurementValue(
  cell: { valueText?: string | null, numericValue?: number | null } | null | undefined,
  column: { decimalPlaces?: number | null, code?: string, dataType?: string, isDerived?: boolean },
  customValueMap?: Record<string, Record<string | number, string>>
) {
  if (!cell) return "—"

  const activeFormatting = getActiveEcoProjectConfig()?.formatting
  const mergedValueMap = customValueMap
    ?? (activeFormatting?.parameterValueMap
      ? { ...parameterValueMap, ...activeFormatting.parameterValueMap }
      : parameterValueMap)

  if (column.code && mergedValueMap[column.code]) {
    const codeMap = mergedValueMap[column.code]
    const candidates = [cell.numericValue, cell.valueText].filter((val): val is string | number => val != null)
    for (const val of candidates) {
      if (val in codeMap) {
        return codeMap[val]
      }
    }
  }

  if (column.code === "waterQualityGrade" || column.dataType === "Enum" || column.isDerived) {
    return displayWaterQualityGrade(cell)
  }

  const projectFormatted = activeFormatting?.customFormatValue?.(cell, column)
  if (projectFormatted !== undefined) {
    return projectFormatted
  }

  if (typeof column.decimalPlaces === "number" && column.decimalPlaces >= 0) {
    const numericValue = cell.numericValue ?? Number(cell.valueText)
    if (Number.isFinite(numericValue)) return Number(numericValue).toFixed(column.decimalPlaces)
  }
  return cell.valueText ?? cell.numericValue?.toString() ?? "—"
}
