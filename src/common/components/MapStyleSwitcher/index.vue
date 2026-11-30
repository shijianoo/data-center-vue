<script lang="ts" setup>
import type maplibregl from "maplibre-gl"
import type { MapStyleType } from "@/common/utils/tianditu-constants"
import { MAP_STYLE_OPTIONS } from "@/common/utils/tianditu-constants"

const props = withDefaults(
  defineProps<{
    map: maplibregl.Map | null
    defaultStyle?: MapStyleType
  }>(),
  { defaultStyle: "vector" }
)

const activeType = ref<MapStyleType>(props.defaultStyle)

function applyStyle(type: MapStyleType) {
  const map = props.map
  if (!map) return
  if (!map.isStyleLoaded()) {
    map.once("idle", () => applyStyle(type))
    return
  }
  const visibleIds = MAP_STYLE_OPTIONS.find(o => o.type === type)?.layerIds ?? []
  const allIds = MAP_STYLE_OPTIONS.flatMap(o => o.layerIds)
  allIds.forEach((id) => {
    if (map.getLayer(id)) {
      map.setLayoutProperty(id, "visibility", visibleIds.includes(id) ? "visible" : "none")
    }
  })
}

function switchStyle(type: MapStyleType) {
  activeType.value = type
  applyStyle(type)
}

watch(
  () => props.map,
  (newMap) => {
    if (!newMap) return
    if (newMap.isStyleLoaded()) applyStyle(activeType.value)
    else newMap.once("load", () => applyStyle(activeType.value))
  },
  { immediate: true }
)
</script>

<template>
  <div class="map-style-switcher" role="group" aria-label="切换底图" @click.stop>
    <button
      v-for="opt in MAP_STYLE_OPTIONS"
      :key="opt.type"
      type="button"
      class="style-btn"
      :class="{ active: activeType === opt.type }"
      :aria-pressed="activeType === opt.type"
      @click="switchStyle(opt.type)"
    >
      {{ opt.label }}
    </button>
  </div>
</template>

<style lang="scss" scoped>
.map-style-switcher {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 10;
  display: inline-flex;
  background: #fff;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  overflow: hidden;
  box-shadow: 0 1px 4px rgb(0 0 0 / 10%);
}

.style-btn {
  border: 0;
  border-right: 1px solid #e5e7eb;
  background: #fff;
  color: #334155;
  font-size: 12px;
  height: 30px;
  padding: 0 11px;
  cursor: pointer;
  white-space: nowrap;

  &:last-child {
    border-right: 0;
  }

  &:hover {
    background: #f8fafc;
  }

  &.active {
    background: #2563eb;
    color: #fff;
    font-weight: 500;
  }
}
</style>
