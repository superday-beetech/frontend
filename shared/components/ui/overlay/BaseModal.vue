<script setup lang="ts">
import { computed, watch, onUnmounted } from 'vue'
import { X } from 'lucide-vue-next'

const props = withDefaults(
  defineProps<{
    open: boolean
    title: string
    maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | 'full'
    centered?: boolean
    scrollable?: boolean
  }>(),
  {
    maxWidth: 'md',
    centered: false,
    scrollable: true,
  }
)

const emit = defineEmits<{
  close: []
}>()

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && props.open) {
    emit('close')
  }
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      document.addEventListener('keydown', onKeydown)
    } else {
      document.removeEventListener('keydown', onKeydown)
    }
  },
  { immediate: true }
)

onUnmounted(() => {
  document.removeEventListener('keydown', onKeydown)
})

const widthClass = computed(() => {
  const widths = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-2xl',
    full: 'max-w-[95vw] md:max-w-[90vw]',
  }

  return widths[props.maxWidth]
})

const containerAlignment = computed(() => (props.centered ? 'items-center justify-center' : 'items-start justify-center pt-10 sm:pt-16'))

const modalSizeClass = computed(() => (props.maxWidth === 'full' ? 'h-[95vh]' : 'max-h-[90vh]'))

const bodyScrollClass = computed(() => (props.scrollable ? 'min-h-0 overflow-y-auto' : 'min-h-0 overflow-visible'))
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-50 flex bg-slate-900/50 p-4 backdrop-blur-[1px]"
      :class="containerAlignment"
      @click.self="emit('close')"
    >
      <div
        role="dialog"
        aria-modal="true"
        :aria-label="title"
        class="flex w-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl transition-all"
        :class="[widthClass, modalSizeClass]"
      >
        <div class="flex shrink-0 items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <h3 class="text-sm font-semibold text-slate-800">
            {{ title }}
          </h3>

          <button
            type="button"
            aria-label="Tutup"
            class="cursor-pointer rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
            @click="emit('close')"
          >
            <X class="h-4 w-4" />
          </button>
        </div>

        <div class="smooth-scroll flex-1 p-5" :class="bodyScrollClass">
          <slot />
        </div>

        <div
          v-if="$slots.footer"
          class="flex shrink-0 items-center justify-end gap-2 rounded-b-xl border-t border-slate-100 bg-slate-50/60 px-5 py-3"
        >
          <slot name="footer" />
        </div>
      </div>
    </div>
  </Teleport>
</template>
