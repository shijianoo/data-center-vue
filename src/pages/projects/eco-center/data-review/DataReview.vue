<script setup lang="ts">
import type { Component } from "vue"
import type { DataReviewTabKey } from "../config/types"
import { CircleCheck, DataLine } from "@element-plus/icons-vue"
import { computed, defineAsyncComponent, markRaw, ref, watch } from "vue"
import AsyncLoading from "@/common/components/AsyncLoading.vue"
import SideMenuLayout from "../components/SideMenuLayout.vue"
import { useEcoProjectConfig } from "../config/context"

interface DataReviewMenuItem {
  key: DataReviewTabKey
  label: string
  icon: Component
}

const ALL_REVIEW_ITEMS: Record<DataReviewTabKey, DataReviewMenuItem> = {
  level1: { key: "level1", label: "一级审核", icon: markRaw(CircleCheck) },
  level2: { key: "level2", label: "二级审核", icon: markRaw(CircleCheck) },
  level3: { key: "level3", label: "三级审核", icon: markRaw(CircleCheck) },
  progress: { key: "progress", label: "审核进度", icon: markRaw(DataLine) }
}

const DEFAULT_TABS: DataReviewTabKey[] = ["level1", "progress"]

const { config } = useEcoProjectConfig()

const menuItems = computed<DataReviewMenuItem[]>(() => {
  const enabledTabs = config.value?.dataReview?.tabs ?? DEFAULT_TABS
  return enabledTabs.map(key => ALL_REVIEW_ITEMS[key]).filter(Boolean)
})

const menu = ref<string>(menuItems.value[0]?.key || "level1")

watch(menuItems, (items) => {
  if (items.length && !items.some(item => item.key === menu.value)) {
    menu.value = items[0].key
  }
}, { immediate: true })

const AuditWorkspace = defineAsyncComponent({ loader: () => import("./AuditWorkspace.vue"), loadingComponent: AsyncLoading })
const ReviewProgressView = defineAsyncComponent({ loader: () => import("./ReviewProgressView.vue"), loadingComponent: AsyncLoading })
const currentLevel = computed(() => Number(menu.value.replace("level", "")) as 1 | 2 | 3)
</script>

<template>
  <SideMenuLayout v-model="menu" :items="menuItems">
    <KeepAlive>
      <ReviewProgressView v-if="menu === 'progress'" key="progress" />
      <AuditWorkspace v-else :key="menu" :level="currentLevel" />
    </KeepAlive>
  </SideMenuLayout>
</template>
