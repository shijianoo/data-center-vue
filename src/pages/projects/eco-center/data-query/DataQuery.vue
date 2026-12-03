<script setup lang="ts">
import type { Component } from "vue"
import type { DataQueryTabKey } from "../config/types"
import { DataAnalysis, DocumentChecked, List } from "@element-plus/icons-vue"
import { computed, defineAsyncComponent, markRaw, ref, shallowRef, watch } from "vue"
import AsyncLoading from "@/common/components/AsyncLoading.vue"
import SideMenuLayout from "../components/SideMenuLayout.vue"
import { useEcoProjectConfig } from "../config/context"

interface DataQueryMenuItem {
  key: DataQueryTabKey
  label: string
  icon: Component
}

const ALL_MENU_ITEMS: Record<DataQueryTabKey, DataQueryMenuItem> = {
  list: { key: "list", label: "数据列表", icon: markRaw(List) },
  chart: { key: "chart", label: "历史曲线", icon: markRaw(DataAnalysis) },
  qc: { key: "qc", label: "岸基站质控数据", icon: markRaw(DocumentChecked) }
}

const DEFAULT_TABS: DataQueryTabKey[] = ["list", "chart"]

const { config } = useEcoProjectConfig()

const menuItems = computed<DataQueryMenuItem[]>(() => {
  const enabledTabs = config.value?.dataQuery?.tabs ?? DEFAULT_TABS
  return enabledTabs.map(key => ALL_MENU_ITEMS[key]).filter(Boolean)
})

/** 数据查询内部页面使用异步组件，避免首屏同时加载 ECharts 与大表格。 */
const pages: Record<DataQueryTabKey, Component> = {
  list: defineAsyncComponent({ loader: () => import("./DataListView.vue"), loadingComponent: AsyncLoading }),
  chart: defineAsyncComponent({ loader: () => import("./DataChartView.vue"), loadingComponent: AsyncLoading }),
  qc: defineAsyncComponent({ loader: () => import("./ShoreQualityControlView.vue"), loadingComponent: AsyncLoading })
}

const menu = ref<string>(menuItems.value[0]?.key || "list")
const activePage = shallowRef(pages[menu.value as DataQueryTabKey] || pages.list)

watch(menuItems, (items) => {
  if (items.length && !items.some(item => item.key === menu.value)) {
    menu.value = items[0].key
  }
}, { immediate: true })

watch(menu, (value) => {
  activePage.value = pages[value as DataQueryTabKey] || pages.list
})
</script>

<template>
  <SideMenuLayout v-model="menu" :items="menuItems">
    <KeepAlive>
      <component :is="activePage" :key="menu" />
    </KeepAlive>
  </SideMenuLayout>
</template>
