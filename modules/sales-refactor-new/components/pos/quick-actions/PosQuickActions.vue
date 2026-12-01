<script setup lang="ts">
import PosIcon from '../PosIcon.vue'

type ShortcutAction = 'cash-out' | 'promo' | 'price-check' | 'open-shift' | 'close-shift'

const emit = defineEmits<{
  action: [value: ShortcutAction]
}>()

const actions: {
  id: ShortcutAction
  label: string
  icon: string
}[] = [
  { id: 'cash-out', label: 'Kas Keluar', icon: 'wallet' },
  { id: 'promo', label: 'Promo', icon: 'badge-percent' },
  { id: 'price-check', label: 'Cek Harga', icon: 'search' },
  { id: 'open-shift', label: 'Open Shift', icon: 'panel-top-open' },
  { id: 'close-shift', label: 'Close Shift', icon: 'panel-top-close' },
]
</script>

<template>
  <nav
    aria-label="Shortcut operasional POS"
    class="flex items-center gap-2 overflow-x-auto rounded-xl border border-slate-200 bg-white p-2 shadow-sm dark:border-slate-800 dark:bg-slate-900"
  >
    <!-- <span class="hidden shrink-0 px-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 xl:block">Shortcut</span> -->

    <button
      v-for="item in actions"
      :key="item.id"
      type="button"
      class="inline-flex min-h-9 shrink-0 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
      @click="emit('action', item.id)"
    >
      <PosIcon :name="item.icon" :size="15" />
      {{ item.label }}
    </button>
  </nav>
</template>
