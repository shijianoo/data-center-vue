<script setup lang="ts">
import type { BatchAutoReviewResult, Station, StationParameterGroup } from "../apis/station/type"
import { Refresh, VideoPlay } from "@element-plus/icons-vue"
import dayjs from "dayjs"
import { computed, ref, watch } from "vue"
import { getApiErrorMessage, getStationParameterGroups, runStationParameterGroupsAutoReview } from "../apis"
import { getWholeDayRange, toDayEndIso, toDayStartIso } from "../utils"

const props = defineProps<{
  modelValue: boolean
  stationId?: number | ""
  groupId?: number | ""
  stations: Station[]
  defaultDateRange?: [Date, Date]
}>()

const emit = defineEmits<{
  "update:modelValue": [value: boolean]
  "success": []
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit("update:modelValue", val)
})

const selectedStationId = ref<number | "">("")
const selectedGroupId = ref<number | "">("")
const timeRange = ref<[Date, Date]>([new Date(), new Date()])
const parameterGroups = ref<StationParameterGroup[]>([])
const loadingGroups = ref(false)
const submitting = ref(false)
const reviewResult = ref<BatchAutoReviewResult | null>(null)

const MAX_RANGE_DAYS = 90
const DAY_MS = 24 * 60 * 60 * 1000
const pickingStartDate = ref<Date | null>(null)

/** 用户点击选择首个日期时记录起始点 */
function handleCalendarChange(dates: [Date, Date | null]) {
  pickingStartDate.value = dates?.[0] ?? null
}

/** 限制最大只能选择 90 天内的日期 */
function disabledDate(date: Date) {
  if (!pickingStartDate.value) return false
  const maxRange = (MAX_RANGE_DAYS - 1) * DAY_MS
  return Math.abs(date.getTime() - pickingStartDate.value.getTime()) > maxRange
}

/** 下拉面板关闭时重置选中的起始点 */
function handleCalendarVisibleChange(isOpen: boolean) {
  if (!isOpen) {
    pickingStartDate.value = null
  }
}

/** 拉取指定站点的参数组列表 */
async function loadGroups(stId: number) {
  loadingGroups.value = true
  try {
    const { data } = await getStationParameterGroups(stId)
    parameterGroups.value = data || []
    // 若当前选中的 groupId 不在新的列表里，自动选中第一个
    if (!parameterGroups.value.some(g => g.id === selectedGroupId.value)) {
      selectedGroupId.value = parameterGroups.value[0]?.id || ""
    }
  } catch (error) {
    ElMessage.error(getApiErrorMessage(error, "获取站点参数组失败"))
    parameterGroups.value = []
  } finally {
    loadingGroups.value = false
  }
}

/** 站点变更 */
function handleStationChange(val: number | "") {
  selectedStationId.value = val
  selectedGroupId.value = ""
  if (typeof val === "number") {
    loadGroups(val)
  } else {
    parameterGroups.value = []
  }
}

/** 对话框打开时同步传入的默认值并加载参数组 */
watch(() => props.modelValue, (isOpen) => {
  if (isOpen) {
    reviewResult.value = null
    selectedStationId.value = props.stationId || ""
    selectedGroupId.value = props.groupId || ""

    if (props.defaultDateRange && props.defaultDateRange[0] && props.defaultDateRange[1]) {
      const start = dayjs(props.defaultDateRange[0]).startOf("day")
      const end = dayjs(props.defaultDateRange[1]).endOf("day")
      if (end.diff(start, "day") + 1 > MAX_RANGE_DAYS) {
        timeRange.value = [
          end.subtract(MAX_RANGE_DAYS - 1, "day").startOf("day").toDate(),
          end.toDate()
        ]
      } else {
        timeRange.value = [start.toDate(), end.toDate()]
      }
    } else {
      timeRange.value = getWholeDayRange()
    }

    if (typeof selectedStationId.value === "number") {
      loadGroups(selectedStationId.value)
    } else {
      parameterGroups.value = []
    }
  }
})

/** 提交自动审核 */
async function handleSubmit() {
  if (!selectedStationId.value) {
    ElMessage.warning("请选择站点")
    return
  }
  if (!selectedGroupId.value) {
    ElMessage.warning("请选择参数组")
    return
  }
  if (!timeRange.value || !timeRange.value[0] || !timeRange.value[1]) {
    ElMessage.warning("请选择有效的时间范围")
    return
  }

  const start = dayjs(timeRange.value[0]).startOf("day")
  const end = dayjs(timeRange.value[1]).startOf("day")
  if (Math.abs(end.diff(start, "day")) + 1 > MAX_RANGE_DAYS) {
    ElMessage.warning(`单次自动审核时间范围不能超过 ${MAX_RANGE_DAYS} 天`)
    return
  }

  submitting.value = true
  try {
    const from = toDayStartIso(timeRange.value[0])
    const to = toDayEndIso(timeRange.value[1])

    const { data } = await runStationParameterGroupsAutoReview(
      Number(selectedStationId.value),
      Number(selectedGroupId.value),
      { from, to }
    )

    reviewResult.value = data
    ElMessage.success("自动审核执行完成")
    emit("success")
  } catch (error) {
    ElMessage.error(getApiErrorMessage(error, "发起自动审核失败"))
  } finally {
    submitting.value = false
  }
}

function handleClose() {
  visible.value = false
}
</script>

<template>
  <el-dialog
    v-model="visible"
    title="发起数据自动审核"
    width="580px"
    destroy-on-close
    :close-on-click-modal="false"
  >
    <div class="auto-review-dialog-body">
      <el-form label-width="90px">
        <el-form-item label="目标站点" required>
          <el-select
            v-model="selectedStationId"
            filterable
            placeholder="请选择站点"
            style="width: 100%"
            @change="handleStationChange"
          >
            <el-option
              v-for="st in stations"
              :key="st.id"
              :label="st.name"
              :value="st.id"
            />
          </el-select>
        </el-form-item>

        <el-form-item label="参数组" required>
          <el-select
            v-model="selectedGroupId"
            :loading="loadingGroups"
            placeholder="请选择参数组"
            style="width: 100%"
          >
            <el-option
              v-for="g in parameterGroups"
              :key="g.id"
              :label="g.name"
              :value="g.id"
            />
          </el-select>
        </el-form-item>

        <el-form-item label="时间范围" required>
          <el-date-picker
            v-model="timeRange"
            type="daterange"
            format="YYYY-MM-DD"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            :clearable="false"
            :disabled-date="disabledDate"
            style="width: 100%"
            @calendar-change="handleCalendarChange"
            @visible-change="handleCalendarVisibleChange"
          />
        </el-form-item>
      </el-form>

      <!-- 结果展示区域 -->
      <transition name="el-fade-in">
        <div v-if="reviewResult" class="review-result-card">
          <div class="review-result-header">
            <span class="review-result-title">执行结果汇总</span>
            <el-tag type="success" size="small" effect="plain">
              执行完成
            </el-tag>
          </div>
          <div class="review-result-grid">
            <div class="result-stat-item">
              <div class="result-stat-label">
                已审核
              </div>
              <div class="result-stat-value text-primary">
                {{ reviewResult.reviewedCount ?? '0' }}
              </div>
            </div>
            <div class="result-stat-item">
              <div class="result-stat-label">
                未通过
              </div>
              <div class="result-stat-value" :class="Number(reviewResult.failedCount) > 0 ? 'text-danger' : 'text-regular'">
                {{ reviewResult.failedCount ?? '0' }}
              </div>
            </div>
            <div class="result-stat-item">
              <div class="result-stat-label">
                规则异常
              </div>
              <div class="result-stat-value" :class="Number(reviewResult.errorCount) > 0 ? 'text-warning' : 'text-regular'">
                {{ reviewResult.errorCount ?? '0' }}
              </div>
            </div>
            <div class="result-stat-item">
              <div class="result-stat-label">
                跳过点数
              </div>
              <div class="result-stat-value text-secondary">
                {{ reviewResult.skippedPointCount ?? '0' }}
              </div>
            </div>
          </div>
        </div>
      </transition>
    </div>

    <template #footer>
      <div class="dialog-footer">
        <el-button @click="handleClose">
          关闭
        </el-button>
        <el-button
          type="primary"
          :icon="reviewResult ? Refresh : VideoPlay"
          :loading="submitting"
          @click="handleSubmit"
        >
          {{ reviewResult ? '重新执行' : '开始自动审核' }}
        </el-button>
      </div>
    </template>
  </el-dialog>
</template>

<style scoped lang="scss">
.auto-review-dialog-body {
  padding: 8px 4px;
}

.review-result-card {
  margin-top: 20px;
  padding: 16px;
  background: var(--el-fill-color-light);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
}

.review-result-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.review-result-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.review-result-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  text-align: center;
}

.result-stat-item {
  padding: 10px 4px;
  background: var(--el-bg-color);
  border-radius: 6px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
}

.result-stat-label {
  font-size: 12px;
  color: var(--el-text-color-secondary);
  margin-bottom: 4px;
}

.result-stat-value {
  font-size: 18px;
  font-weight: 700;
  line-height: 1.2;
}

.text-primary {
  color: var(--el-color-primary);
}

.text-danger {
  color: var(--el-color-danger);
}

.text-warning {
  color: var(--el-color-warning);
}

.text-regular {
  color: var(--el-text-color-regular);
}

.text-secondary {
  color: var(--el-text-color-secondary);
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}
</style>
