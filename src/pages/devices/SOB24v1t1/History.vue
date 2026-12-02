<script setup lang="ts">
import type { Device } from "@/common/apis/devices/type"
import { buildDownloadExcelByRangeUrl } from "@/common/apis/data-download"
import { selectDateRange } from "@/common/composables/useDateRangeSelector"
import { useHistoryDataQuery } from "@/common/hooks/useHistoryDataQuery"
import { formatNumber, parseUploadChannel } from "@/common/utils/data-parse"
import { formatDateTime } from "@/common/utils/datetime"
import { downloadFile } from "@/common/utils/download"
import TenantBreadcrumb from "@/layouts/components/TenantHeader/TenantBreadcrumb.vue"

const props = defineProps<{
  device: Device
}>()

const deviceRef = toRef(props, "device")
const {
  dataList,
  loading,
  pageIndex,
  pageSize,
  uploadChannel,
  total,
  fetchFirstPageData
} = useHistoryDataQuery(deviceRef, 1, 1)

async function handleDownload() {
  const data = await selectDateRange({ maxDays: 30 })
  if (data) {
    const url = buildDownloadExcelByRangeUrl({
      model: deviceRef.value.modelNumber!,
      version: 1,
      dataType: 1,
      serialNumber: deviceRef.value.serialNumber,
      uploadChannel: 0,
      startTime: data.startDate,
      endTime: data.endDate
    })
    downloadFile(url)
  }
}

const activeTab = ref("status")

function formatVal(val: any, precision?: number): string {
  if (val === null || val === undefined || val === "") {
    return "--"
  }
  if (precision !== undefined) {
    return formatNumber(val, precision) || "--"
  }
  return String(val)
}

function formatTime(val: any): string {
  if (!val) return "--"
  return formatDateTime(val) || "--"
}

function formatChannel(val: any): string {
  if (val === null || val === undefined || val === "") return "--"
  return parseUploadChannel(val)
}
</script>

<template>
  <div class="history-container">
    <TenantBreadcrumb />
    <div class="page-header">
      <div class="ph-info">
        <h1>历史数据查询</h1>
        <p>设备: <strong>{{ device.serialNumber }} ({{ device.deviceCode }})</strong></p>
      </div>
    </div>

    <div class="content-card">
      <div class="filter-card">
        <div class="filter-group">
          <span style="font-size:13px; font-weight:600">通道:</span>
          <select class="select-input" v-model="uploadChannel">
            <option value="0">
              全部通道
            </option>
            <option value="1">
              4G LTE
            </option>
            <option value="2">
              北斗卫星
            </option>
          </select>
        </div>
        <div style="margin-left:auto; display:flex; gap:10px;">
          <button class="btn" @click="fetchFirstPageData">
            <i class="fas fa-search" /> 查询
          </button>
          <button class="btn btn-primary" @click="handleDownload">
            <i class="fas fa-file-download" />下载
          </button>
        </div>
      </div>

      <!-- Tab 切换 -->
      <el-tabs v-model="activeTab" class="data-tabs">
        <el-tab-pane label="设备状态" name="status">
          <div class="table-area">
            <table>
              <thead>
                <tr>
                  <th>采样时间</th>
                  <th>接收时间</th>
                  <th>上传通道</th>
                  <th>浮标类型</th>
                  <th>经度 (°)</th>
                  <th>纬度 (°)</th>
                  <th>信号强度</th>
                  <th>电池电压 (V)</th>
                  <th>主板温度 (℃)</th>
                  <th>舱内温度 (℃)</th>
                  <th>舱内湿度 (%)</th>
                  <th>进水次数</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(row, index) in dataList" :key="index">
                  <td style="width: 160px;">
                    <span class="value">{{ formatTime(row.samp_time) }}</span>
                  </td>
                  <td><span class="value">{{ formatTime(row.recv_time) }}</span></td>
                  <td><span class="value">{{ formatChannel(row.upld_ch) }}</span></td>
                  <td><span class="value">{{ formatVal(row.buoy_type) }}</span></td>
                  <td><span class="value">{{ formatVal(row.lon, 6) }}</span></td>
                  <td><span class="value">{{ formatVal(row.lat, 6) }}</span></td>
                  <td><span class="value">{{ formatVal(row.csq) }}</span></td>
                  <td><span class="value">{{ formatVal(row.bat_volt, 2) }}</span></td>
                  <td><span class="value">{{ formatVal(row.board_temp, 2) }}</span></td>
                  <td><span class="value">{{ formatVal(row.cabin_temp, 2) }}</span></td>
                  <td><span class="value">{{ formatVal(row.cabin_humi, 2) }}</span></td>
                  <td><span class="value">{{ formatVal(row.water_in_cnt) }}</span></td>
                </tr>
                <tr v-if="dataList.length === 0 && !loading">
                  <td colspan="12" class="no-data">
                    暂无数据
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </el-tab-pane>

        <el-tab-pane label="姿态与传感器" name="attitude">
          <div class="table-area">
            <table>
              <thead>
                <tr>
                  <th>采样时间</th>
                  <th>波浪传感器状态</th>
                  <th>最小横滚角 (°)</th>
                  <th>平均横滚角 (°)</th>
                  <th>最大横滚角 (°)</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(row, index) in dataList" :key="index">
                  <td style="width: 160px;">
                    <span class="value">{{ formatTime(row.samp_time) }}</span>
                  </td>
                  <td><span class="value">{{ formatVal(row.wave_sensor_status) }}</span></td>
                  <td><span class="value">{{ formatVal(row.min_roll, 2) }}</span></td>
                  <td><span class="value">{{ formatVal(row.avg_roll, 2) }}</span></td>
                  <td><span class="value">{{ formatVal(row.max_roll, 2) }}</span></td>
                </tr>
                <tr v-if="dataList.length === 0 && !loading">
                  <td colspan="5" class="no-data">
                    暂无数据
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </el-tab-pane>

        <el-tab-pane label="波浪统计参数" name="wave">
          <div class="table-area">
            <table>
              <thead>
                <tr>
                  <th>采样时间</th>
                  <th>波数</th>
                  <th>平均波高 (m)</th>
                  <th>平均波周期 (s)</th>
                  <th>有效波高 (m)</th>
                  <th>有效波周期 (s)</th>
                  <th>十分之一波高 (m)</th>
                  <th>十分之一波周期 (s)</th>
                  <th>最大波高 (m)</th>
                  <th>最大波周期 (s)</th>
                  <th>主波向 (°)</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(row, index) in dataList" :key="index">
                  <td style="width: 160px;">
                    <span class="value">{{ formatTime(row.samp_time) }}</span>
                  </td>
                  <td><span class="value">{{ formatVal(row.wave_cnt) }}</span></td>
                  <td><span class="value">{{ formatVal(row.hm, 2) }}</span></td>
                  <td><span class="value">{{ formatVal(row.tm, 2) }}</span></td>
                  <td><span class="value">{{ formatVal(row.h13, 2) }}</span></td>
                  <td><span class="value">{{ formatVal(row.t13, 2) }}</span></td>
                  <td><span class="value">{{ formatVal(row.h10, 2) }}</span></td>
                  <td><span class="value">{{ formatVal(row.t10, 2) }}</span></td>
                  <td><span class="value">{{ formatVal(row.hmax, 2) }}</span></td>
                  <td><span class="value">{{ formatVal(row.tmax, 2) }}</span></td>
                  <td><span class="value">{{ formatVal(row.dir, 2) }}</span></td>
                </tr>
                <tr v-if="dataList.length === 0 && !loading">
                  <td colspan="11" class="no-data">
                    暂无数据
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </el-tab-pane>

        <el-tab-pane label="波浪谱参数" name="wave_spec">
          <div class="table-area">
            <table>
              <thead>
                <tr>
                  <th>采样时间</th>
                  <th>谱有效波高 (m)</th>
                  <th>谱峰周期 (s)</th>
                  <th>谱平均周期 (s)</th>
                  <th>谱峰波向 (°)</th>
                  <th>谱平均波向 (°)</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(row, index) in dataList" :key="index">
                  <td style="width: 160px;">
                    <span class="value">{{ formatTime(row.samp_time) }}</span>
                  </td>
                  <td><span class="value">{{ formatVal(row.spec_hm, 2) }}</span></td>
                  <td><span class="value">{{ formatVal(row.spec_tp, 2) }}</span></td>
                  <td><span class="value">{{ formatVal(row.spec_tm, 2) }}</span></td>
                  <td><span class="value">{{ formatVal(row.spec_dp, 2) }}</span></td>
                  <td><span class="value">{{ formatVal(row.dmean, 2) }}</span></td>
                </tr>
                <tr v-if="dataList.length === 0 && !loading">
                  <td colspan="6" class="no-data">
                    暂无数据
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </el-tab-pane>

        <el-tab-pane label="气象参数" name="weather">
          <div class="table-area">
            <table>
              <thead>
                <tr>
                  <th>采样时间</th>
                  <th>气压 (hPa)</th>
                  <th>气象站气温 (℃)</th>
                  <th>温湿度仪气温 (℃)</th>
                  <th>相对湿度 (%)</th>
                  <th>真风速 (m/s)</th>
                  <th>真风向 (°)</th>
                  <th>表观风速 (m/s)</th>
                  <th>表观风向 (°)</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(row, index) in dataList" :key="index">
                  <td style="width: 160px;">
                    <span class="value">{{ formatTime(row.samp_time) }}</span>
                  </td>
                  <td><span class="value">{{ formatVal(row.air_press, 2) }}</span></td>
                  <td><span class="value">{{ formatVal(row.ws_air_temp, 2) }}</span></td>
                  <td><span class="value">{{ formatVal(row.air_temp, 2) }}</span></td>
                  <td><span class="value">{{ formatVal(row.hum, 2) }}</span></td>
                  <td><span class="value">{{ formatVal(row.wind_spd, 2) }}</span></td>
                  <td><span class="value">{{ formatVal(row.wind_dir, 2) }}</span></td>
                  <td><span class="value">{{ formatVal(row.app_wind_spd, 2) }}</span></td>
                  <td><span class="value">{{ formatVal(row.app_wind_dir, 2) }}</span></td>
                </tr>
                <tr v-if="dataList.length === 0 && !loading">
                  <td colspan="9" class="no-data">
                    暂无数据
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </el-tab-pane>

        <el-tab-pane label="水文参数" name="hydro">
          <div class="table-area">
            <table>
              <thead>
                <tr>
                  <th>采样时间</th>
                  <th>水温 (℃)</th>
                  <th>电导率 (mS/cm)</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(row, index) in dataList" :key="index">
                  <td style="width: 160px;">
                    <span class="value">{{ formatTime(row.samp_time) }}</span>
                  </td>
                  <td><span class="value">{{ formatVal(row.water_temp, 2) }}</span></td>
                  <td><span class="value">{{ formatVal(row.cond, 2) }}</span></td>
                </tr>
                <tr v-if="dataList.length === 0 && !loading">
                  <td colspan="3" class="no-data">
                    暂无数据
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </el-tab-pane>
      </el-tabs>

      <div class="pagination-bar">
        <el-pagination
          layout="total, prev, pager, next"
          :total="total"
          v-model:page-size="pageSize"
          v-model:current-page="pageIndex"
        />
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.history-container {
  max-width: 1460px;
  min-height: calc(100vh - var(--header-h));
  margin: 0 auto;
  padding: 10px;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  margin-bottom: 10px;
  flex-wrap: wrap;
  gap: 15px;
}

.ph-info {
  display: flex;
  align-items: center;
  gap: 10px;
}
.ph-info h1 {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  display: flex;
  align-items: center;
  gap: 10px;
}
.ph-info p {
  margin: 4px 0 0 0;
  color: var(--text-sub);
  font-size: 13px;
}

.content-card {
  border: 1px solid var(--border);
  border-radius: 8px;
  overflow: hidden;
  position: relative;
  display: flex;
  flex-direction: column;

  .filter-card {
    padding: 15px 20px;
    border-bottom: 1px solid var(--border);
    display: flex;
    justify-content: space-between;
    align-items: center;
    background: #fff;
  }

  .filter-group {
    display: flex;
    gap: 10px;
    align-items: center;
    flex-wrap: wrap;
  }
  .date-input {
    padding: 8px 12px;
    border: 1px solid var(--border);
    border-radius: 6px;
    font-size: 13px;
    color: var(--text-main);
    background: white;
  }
  .select-input {
    padding: 6px 16px;
    border: 1px solid var(--border);
    border-radius: 6px;
    font-size: 13px;
    background: white;
    cursor: pointer;
    min-width: 120px;
  }

  .btn {
    padding: 8px 16px;
    border-radius: 6px;
    border: 1px solid var(--border);
    background: white;
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 6px;
    transition: all 0.2s;
  }
  .btn:hover {
    border-color: var(--primary);
    color: var(--primary);
  }

  /* el-tabs 整体 */
  .data-tabs {
    flex: 1;
    display: flex;
    flex-direction: column;
    overflow: hidden;

    :deep(.el-tabs__header) {
      margin: 0;
      padding: 0 20px;
      background: #fff;
      border-bottom: 1px solid var(--border);
    }

    :deep(.el-tabs__content) {
      flex: 1;
      overflow: hidden;
      padding: 0;
    }

    :deep(.el-tab-pane) {
      height: 100%;
    }
  }

  .table-area {
    width: 100%;
    height: calc(100vh - 315px);
    overflow: auto;
    background: white;

    table {
      width: auto;
      border-collapse: collapse;
    }

    th {
      text-align: left;
      padding: 12px 16px;
      background: #f8fafc;
      font-size: 12px;
      color: var(--text-sub);
      border-bottom: 1px solid var(--border);
      position: sticky;
      top: 0;
      z-index: 10;
    }
    th,
    td {
      border-right: 1px solid var(--border);
      white-space: nowrap;
      min-width: 110px;
      max-width: 180px;
    }

    td {
      padding: 6px 16px;
      border-bottom: 1px solid var(--border);
      vertical-align: top;
      color: var(--text);
      white-space: nowrap;
      transition: background-color 0.2s ease;
    }

    tr:hover td {
      background-color: #fcfcfc;
    }

    .no-data {
      text-align: center;
      padding: 40px;
      color: var(--text-sub);
      font-size: 13px;
    }

    .label {
      color: var(--text-sub);
      width: 60px;
      flex-shrink: 0;
    }

    .value {
      display: inline-flex;
      align-items: center;
      font-size: 14px;
      gap: 4px;
    }
  }

  .pagination-bar {
    padding: 10px 20px;
    border-top: 1px solid var(--border);
    background: white;
    display: flex;
    justify-content: end;
    align-items: center;
    flex-wrap: wrap;
    gap: 15px;
  }
}

@media (max-width: 900px) {
  .history-container {
    padding: 10px;
  }
}
</style>
