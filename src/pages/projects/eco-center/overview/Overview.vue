<script setup lang="ts">
import type { OverviewDataQuality, OverviewPlatform, OverviewStation } from "../apis/overview/type"
import { ElMessage } from "element-plus"
import { computed, onMounted, ref } from "vue"
import { formatDateTime, formatHybridAgo } from "@/common/utils/datetime"
import { useUserStore } from "@/pinia/stores/user"
import { getApiErrorMessage, getOverviewDataQuality, getOverviewPlatform, getOverviewStations } from "../apis"
import { useEcoProjectConfig } from "../config/context"

const userStore = useUserStore()
const { config } = useEcoProjectConfig()
const platform = ref<OverviewPlatform>()
const stations = ref<OverviewStation[]>([])
const quality = ref<OverviewDataQuality>()
const loading = ref(false)
const refreshedAt = ref("")

const servers = computed(() => platform.value?.servers ?? [])
const clients = computed(() => servers.value.flatMap(server => server.clients.map(client => ({ ...client, serverName: server.name }))))
const visibleStations = computed(() => {
  const filterFn = config.value?.overview?.filterStations
  return filterFn ? filterFn(stations.value, userStore) : stations.value
})
// 仅统计启用站点的已配置周期参数组；无接收记录也计入分母。
const monitoredGroups = computed(() => visibleStations.value
  .filter(station => station.configuredStatus === "Active")
  .flatMap(station => station.groups))
const normalGroupCount = computed(() => monitoredGroups.value.filter(group => group.state === "Normal").length)
const currentOnlineRate = computed(() => ratio(normalGroupCount.value, monitoredGroups.value.length))
const overdueGroupCount = computed(() => monitoredGroups.value.filter(group => group.state === "Overdue").length)

// 首页只展示每站的即时摘要，参数组明细留在其他管理页面查看。
const stationSummaries = computed(() => visibleStations.value.map((station) => {
  const total = station.groups.length
  const normal = station.groups.filter(group => group.state === "Normal").length
  const overdue = station.groups.filter(group => group.state === "Overdue").length
  const latestReceivedAt = station.groups
    .map(group => group.lastReceivedAt)
    .filter((value): value is string => !!value)
    .sort()
    .at(-1)
  return {
    ...station,
    total,
    normal,
    overdue,
    rate: station.configuredStatus === "Active" && total > 0 ? normal / total * 100 : null,
    latestReceivedAt
  }
}))

function timestamp(value?: string | null) {
  return value ? formatDateTime(value) : "—"
}

function ratio(value: number | string, total: number | string) {
  return Number(total) ? `${(Number(value) / Number(total) * 100).toFixed(1)}%` : "—"
}

async function loadOverview() {
  if (loading.value) return
  loading.value = true
  const [platformResult, stationsResult, qualityResult] = await Promise.allSettled([
    getOverviewPlatform(),
    getOverviewStations(),
    getOverviewDataQuality()
  ])
  if (platformResult.status === "fulfilled") platform.value = platformResult.value.data
  if (stationsResult.status === "fulfilled") stations.value = stationsResult.value.data
  if (qualityResult.status === "fulfilled") quality.value = qualityResult.value.data
  const failed = [platformResult, stationsResult, qualityResult].filter(result => result.status === "rejected")
  if (failed.length) ElMessage.error(getApiErrorMessage(failed[0].reason, "运行总览加载失败"))
  else refreshedAt.value = formatDateTime(new Date())
  loading.value = false
}

onMounted(() => void loadOverview())
</script>

<template>
  <div class="overview">
    <header class="overview__header">
      <div>
        <h1>平台运行总览</h1>
        <p>运行状态、实时接入与监测数据质量</p>
      </div>
      <div class="overview__refresh">
        <span>更新于 {{ refreshedAt || "—" }}</span>
        <el-button size="small" :loading="loading" @click="loadOverview">
          刷新
        </el-button>
      </div>
    </header>

    <section class="overview__metrics">
      <div><small>平台就绪</small><strong :class="platform?.ready ? 'is-good' : 'is-bad'">{{ platform ? (platform.ready ? "正常" : "异常") : "—" }}</strong></div>
      <div><small>TCP 监听</small><strong>{{ servers.filter(server => server.state === "Running").length }} / {{ servers.length }}</strong></div>
      <div><small>当前 DTU 连接</small><strong>{{ clients.length }}</strong></div>
      <div><small>当前在线率 <abbr title="启用站点中，上报正常的参数组数 ÷ 已配置周期的参数组数">按参数组上报</abbr></small><strong :class="normalGroupCount === monitoredGroups.length && monitoredGroups.length ? 'is-good' : 'is-bad'">{{ currentOnlineRate }}</strong><span class="overview__metric-detail">{{ normalGroupCount }} / {{ monitoredGroups.length }} 组正常</span></div>
      <div><small>上报超时参数组</small><strong :class="overdueGroupCount ? 'is-bad' : 'is-good'">{{ overdueGroupCount }}</strong></div>
      <div><small>24 小时实时数据点</small><strong>{{ quality?.pointCount ?? "—" }}</strong></div>
    </section>
    <p class="overview__metric-note">
      当前在线率按参数组是否按周期上报估算，不是 DTU 连接率或历史运行在线率；未收到过数据的参数组计入分母。
    </p>

    <section class="overview__panel">
      <h2>站点上报概况 <small>当前快照 · {{ visibleStations.length }} 个站点</small></h2>
      <div v-if="stationSummaries.length" class="overview__stations">
        <article v-for="station in stationSummaries" :key="station.stationId" class="station-card">
          <div class="station-card__top">
            <div class="station-card__identity">
              <strong>{{ station.name }}</strong>
              <span>{{ station.code }}</span>
            </div>
            <strong class="station-card__rate" :class="station.rate === 100 ? 'is-good' : station.rate !== null ? 'is-bad' : ''">
              {{ station.rate === null ? "—" : `${station.rate.toFixed(0)}%` }}
            </strong>
          </div>
          <div class="station-card__bar" role="progressbar" :aria-valuenow="station.rate ?? 0" aria-valuemin="0" aria-valuemax="100" :aria-label="`${station.name}当前上报正常率`">
            <span :class="station.rate === 100 ? 'station-card__bar--good' : 'station-card__bar--warning'" :style="{ width: `${station.rate ?? 0}%` }" />
          </div>
          <div class="station-card__meta">
            <span v-if="station.rate !== null">{{ station.normal }}/{{ station.total }} 组按时<span v-if="station.overdue" class="is-bad"> · {{ station.overdue }} 组超时</span></span>
            <span v-else>{{ station.configuredStatus === "Active" ? "未配置上报周期" : "站点未启用" }}</span>
            <span :title="station.latestReceivedAt ? timestamp(station.latestReceivedAt) : undefined">最近接收 {{ formatHybridAgo(station.latestReceivedAt) || "—" }}</span>
          </div>
        </article>
      </div>
      <p v-else class="overview__empty">
        暂无站点
      </p>
    </section>

    <div class="overview__columns">
      <section class="overview__panel">
        <h2>DTU 当前连接 <small>仅表示 TCP 已连接，不等同于站点正在上报</small></h2>
        <div v-if="servers.length" class="server-list">
          <article v-for="server in servers" :key="server.name" class="server-item">
            <div class="server-item__top">
              <div><strong>{{ server.name }}</strong><small>端口 {{ server.port }}</small></div>
              <div class="server-item__status">
                <span class="state-label" :class="server.state === 'Running' ? 'state-label--good' : 'state-label--bad'">{{ server.state === "Running" ? "监听中" : server.state }}</span>
                <b>{{ server.clientCount }} 台连接</b>
              </div>
            </div>
            <p v-if="server.lastError && server.state !== 'Running'" class="is-bad">
              {{ server.lastError }}
            </p>
            <div v-if="server.clients.length" class="server-item__clients">
              <div v-for="client in server.clients" :key="client.clientId" class="client-item">
                <div class="client-item__identity">
                  <strong>{{ client.registeredClientId || client.clientId }}</strong>
                  <span v-if="client.isRegistrationIdDuplicated" class="client-item__suffix">连接 ID {{ client.clientId }}</span>
                </div>
                <div class="client-item__detail">
                  <span>{{ client.remoteAddress }}:{{ client.remotePort }}</span><span>最近收包 {{ timestamp(client.lastReceivedAt) }}</span>
                </div>
              </div>
            </div>
            <p v-else class="overview__empty">
              当前无连接
            </p>
          </article>
        </div>
        <p v-else class="overview__empty">
          暂无 TCP 监听服务
        </p>
      </section>
      <section class="overview__panel">
        <h2>近 24 小时数据质量 <small>按接收时间；不含历史补传</small></h2>
        <dl class="overview__quality">
          <div><dt>实时数据点</dt><dd>{{ quality?.pointCount ?? "—" }}</dd></div>
          <div><dt>设备 Flag=N</dt><dd>{{ quality ? ratio(quality.normalFlagCount, quality.pointCount) : "—" }}</dd></div>
          <div><dt>自动审核通过 / 全部点</dt><dd>{{ quality ? ratio(quality.autoPassedCount, quality.pointCount) : "—" }}</dd></div>
          <div><dt>自动审核未通过 / 错误</dt><dd>{{ quality ? `${quality.autoFailedCount} / ${quality.autoErrorCount}` : "—" }}</dd></div>
          <div><dt>人工审核有效</dt><dd>{{ quality ? quality.manuallyValidCount : "—" }}</dd></div>
          <div><dt>接收延迟超 30 分钟</dt><dd>{{ quality ? quality.delayedCount : "—" }}</dd></div>
        </dl>
        <p class="overview__note">
          审核结果用于数据质量筛查，不代表传感器测量准确率；站点最近活动时间最多有 30 分钟写入延迟。
        </p>
      </section>
    </div>
    <section v-if="platform?.checks.some(check => check.status !== 'Healthy') || servers.some(server => server.state !== 'Running')" class="overview__panel">
      <h2>运行异常</h2>
      <p v-for="check in platform?.checks.filter(item => item.status !== 'Healthy')" :key="check.name">
        {{ check.name }}：{{ check.description || check.status }}
      </p>
      <p v-for="server in servers.filter(item => item.state !== 'Running')" :key="server.name">
        {{ server.name }}：{{ server.lastError || server.state }}
      </p>
    </section>
  </div>
</template>

<style scoped>
.overview {
  padding: 20px;
  color: #243041;
}
.overview__header,
.overview__refresh,
.overview__panel h2 {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.overview__header {
  margin-bottom: 18px;
}
h1 {
  margin: 0;
  font-size: 20px;
}
.overview__header p,
.overview__note,
.overview__refresh,
h2 small {
  color: #738093;
  font-size: 12px;
  font-weight: 400;
}
.overview__header p {
  margin: 5px 0 0;
}
.overview__metrics {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  border: 1px solid #dce2e9;
}
.overview__metrics > div {
  padding: 16px;
  border-right: 1px solid #dce2e9;
}
.overview__metrics > div:last-child {
  border-right: 0;
}
.overview__metrics small,
.overview__metrics strong {
  display: block;
}
.overview__metrics small {
  color: #697688;
  font-size: 12px;
}
.overview__metrics abbr {
  color: #8b96a4;
  font-size: 10px;
  text-decoration: none;
  border-bottom: 1px dotted #9ca8b5;
  cursor: help;
}
.overview__metrics strong {
  margin-top: 6px;
  font-size: 24px;
  font-weight: 600;
}
.overview__metric-detail {
  color: #748091;
  font-size: 11px;
}
.overview__metric-note {
  margin: 7px 0 16px;
  color: #798595;
  font-size: 11px;
}
.overview__panel {
  min-width: 0;
  border: 1px solid #dce2e9;
  padding: 14px;
  margin-bottom: 16px;
}
h2 {
  margin: 0 0 12px;
  font-size: 15px;
}
.overview__columns {
  display: grid;
  grid-template-columns: 1.25fr 1fr;
  gap: 16px;
}
.overview__stations {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 10px;
  max-height: 455px;
  overflow-y: auto;
}
.station-card {
  min-width: 0;
  border: 1px solid #e2e7ed;
  padding: 13px;
  background: #fbfcfd;
}
.station-card__top,
.server-item__top,
.server-item__status,
.client-item__identity,
.client-item__detail {
  display: flex;
  align-items: center;
  gap: 8px;
}
.station-card__top,
.server-item__top {
  justify-content: space-between;
}
.station-card__identity {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}
.station-card__identity strong,
.server-item__top strong {
  font-size: 14px;
}
.station-card__identity span,
.station-card__meta,
.server-item__top small,
.client-item__detail,
.client-item__suffix {
  color: #748091;
  font-size: 11px;
}
.station-card__rate {
  flex: none;
  font-size: 21px;
  font-weight: 600;
}
.station-card__bar {
  height: 5px;
  margin-top: 10px;
  overflow: hidden;
  background: #e9edf1;
}
.station-card__bar span {
  display: block;
  height: 100%;
}
.station-card__bar--good {
  background: #1a9b70;
}
.station-card__bar--warning {
  background: #d7a04a;
}
.station-card__meta {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 4px 12px;
  margin-top: 8px;
}
.state-label {
  flex: none;
  padding: 3px 6px;
  font-size: 11px;
}
.state-label--good {
  color: #13875f;
  background: #e5f5ee;
}
.state-label--bad {
  color: #bf4339;
  background: #fdece9;
}
.state-label--muted {
  color: #667386;
  background: #edf0f3;
}
.server-list {
  max-height: 300px;
  overflow-y: auto;
}
.server-item {
  padding: 10px 0;
  border-top: 1px solid #e7ebf0;
}
.server-item:first-child {
  border-top: 0;
  padding-top: 0;
}
.server-item__top > div:first-child {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.server-item__status b {
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
}
.server-item__clients {
  margin-top: 8px;
  border-left: 2px solid #dbe6f0;
  padding-left: 11px;
}
.client-item {
  padding: 7px 0;
  border-top: 1px solid #edf0f3;
}
.client-item:first-child {
  border-top: 0;
}
.client-item__identity {
  flex-wrap: wrap;
}
.client-item__identity strong {
  font-size: 12px;
}
.client-item__detail {
  flex-wrap: wrap;
  justify-content: space-between;
  margin-top: 3px;
}
.overview__empty {
  margin: 10px 0 0;
  color: #8792a0;
  font-size: 12px;
}
.overview__quality {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
  margin: 0;
}
.overview__quality div {
  border-bottom: 1px solid #edf0f3;
  padding-bottom: 7px;
}
.overview__quality dt {
  color: #697688;
  font-size: 12px;
}
.overview__quality dd {
  margin: 3px 0 0;
  font-size: 17px;
}
.overview__note {
  margin: 14px 0 0;
}
.is-good {
  color: #13875f;
}
.is-bad {
  color: #d45246;
}
@media (max-width: 1100px) {
  .overview__metrics {
    grid-template-columns: repeat(3, 1fr);
  }
  .overview__columns {
    grid-template-columns: 1fr;
  }
}
@media (max-width: 640px) {
  .overview {
    padding: 12px;
  }
  .overview__metrics {
    grid-template-columns: repeat(2, 1fr);
  }
  .overview__stations {
    grid-template-columns: 1fr;
  }
}
</style>
