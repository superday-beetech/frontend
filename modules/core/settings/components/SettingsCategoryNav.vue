<script setup lang="ts">
import { computed, ref } from 'vue'
import { ChevronDown, Settings2 } from 'lucide-vue-next'

const activeType = defineModel<string>('activeType', { required: true })

const props = defineProps<{
  typeOptions: string[]
  counts: Record<string, number>
}>()

const emit = defineEmits<{ (e: 'change', type: string): void }>()

const open = ref(false)

const activeLabel = computed(() => activeType.value || 'Pilih kategori')
const activeCount = computed(() => props.counts[activeType.value] ?? 0)

function select(type: string): void {
  if (activeType.value === type) {
    open.value = false
    return
  }
  activeType.value = type
  emit('change', type)
  open.value = false
}
</script>

<template>
  <!-- ===== Mobile: dropdown ===== -->
  <div class="relative lg:hidden">
    <button
      type="button"
      class="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700 shadow-sm"
      :aria-expanded="open"
      @click="open = !open"
    >
      <span class="flex items-center gap-2 capitalize">
        <Settings2 class="h-4 w-4 text-slate-400" />
        {{ activeLabel }}
        <span class="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
          {{ activeCount }}
        </span>
      </span>
      <ChevronDown class="h-4 w-4 text-slate-400 transition-transform" :class="{ 'rotate-180': open }" />
    </button>

    <Transition
      enter-active-class="transition duration-150 ease-out"
      enter-from-class="opacity-0 -translate-y-1"
      enter-to-class="opacity-100 translate-y-0"
      leave-active-class="transition duration-100 ease-in"
      leave-from-class="opacity-100 translate-y-0"
      leave-to-class="opacity-0 -translate-y-1"
    >
      <div
        v-if="open"
        class="absolute inset-x-0 z-20 mt-1 max-h-64 overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 shadow-lg"
      >
        <button
          v-for="type in typeOptions"
          :key="type"
          type="button"
          class="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm capitalize transition-colors"
          :class="activeType === type ? 'bg-primary-50 font-semibold text-primary-700' : 'text-slate-600 hover:bg-slate-50'"
          @click="select(type)"
        >
          <span class="flex-1 truncate">{{ type }}</span>
          <span
            class="rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
            :class="activeType === type ? 'bg-primary-100 text-primary-700' : 'bg-slate-100 text-slate-500'"
          >
            {{ counts[type] ?? 0 }}
          </span>
        </button>
        <div v-if="!typeOptions.length" class="px-3 py-4 text-center text-xs text-slate-400">Belum ada kategori</div>
      </div>
    </Transition>
  </div>

  <!-- ===== Desktop: sidebar ===== -->
  <nav class="hidden space-y-1 lg:block">
    <p class="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">Kategori</p>

    <button
      v-for="type in typeOptions"
      :key="type"
      type="button"
      class="group flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition-colors"
      :class="
        activeType === type ? 'bg-primary-50 font-semibold text-primary-700' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-800'
      "
      @click="select(type)"
    >
      <Settings2 class="h-4 w-4 shrink-0" :class="activeType === type ? 'text-primary-600' : 'text-slate-400 group-hover:text-slate-600'" />
      <span class="flex-1 truncate capitalize">{{ type }}</span>
      <span
        class="rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
        :class="activeType === type ? 'bg-primary-100 text-primary-700' : 'bg-slate-100 text-slate-500 group-hover:bg-slate-200'"
      >
        {{ counts[type] ?? 0 }}
      </span>
    </button>

    <div v-if="!typeOptions.length" class="px-3 py-4 text-center text-xs text-slate-400">Belum ada kategori</div>
  </nav>
</template>
