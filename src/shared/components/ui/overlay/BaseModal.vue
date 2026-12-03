<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useId, watch } from 'vue'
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

// -----------------------------------------------------------------------------
// Modal manager
// Menangani modal bertumpuk dan body scroll lock secara bersama.
// -----------------------------------------------------------------------------

const activeModalStack: symbol[] = []

let bodyLockCount = 0
let previousBodyOverflow = ''

function isTopModal(token: symbol): boolean {
  return activeModalStack[activeModalStack.length - 1] === token
}

function registerModal(token: symbol): void {
  if (activeModalStack.includes(token)) {
    return
  }

  activeModalStack.push(token)

  if (bodyLockCount === 0) {
    previousBodyOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
  }

  bodyLockCount++
}

function unregisterModal(token: symbol): void {
  const index = activeModalStack.indexOf(token)

  if (index === -1) {
    return
  }

  activeModalStack.splice(index, 1)

  bodyLockCount = Math.max(0, bodyLockCount - 1)

  if (bodyLockCount === 0) {
    document.body.style.overflow = previousBodyOverflow
    previousBodyOverflow = ''
  }
}

// -----------------------------------------------------------------------------
// Modal state
// -----------------------------------------------------------------------------

const dialogRef = ref<HTMLElement | null>(null)
const titleId = useId()

const modalToken = Symbol('base-modal')

let previousFocus: HTMLElement | null = null
let isRegistered = false

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'iframe',
  'object',
  'embed',
  '[contenteditable="true"]',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

function getFocusableElements(): HTMLElement[] {
  if (!dialogRef.value) {
    return []
  }

  return Array.from(dialogRef.value.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter((element) => {
    return !element.hasAttribute('disabled') && element.getAttribute('aria-hidden') !== 'true' && element.getClientRects().length > 0
  })
}

// -----------------------------------------------------------------------------
// Focus management
// -----------------------------------------------------------------------------

function focusInitialElement(): void {
  if (!dialogRef.value || !isTopModal(modalToken)) {
    return
  }

  const focusableElements = getFocusableElements()

  if (focusableElements.length > 0) {
    focusableElements[0].focus()
    return
  }

  dialogRef.value.focus()
}

function restorePreviousFocus(): void {
  const target = previousFocus

  previousFocus = null

  if (!target || !target.isConnected) {
    return
  }

  void nextTick(() => {
    if (target.isConnected) {
      target.focus()
    }
  })
}

// -----------------------------------------------------------------------------
// Keyboard handling
// -----------------------------------------------------------------------------

function onKeydown(event: KeyboardEvent): void {
  if (!props.open || !isTopModal(modalToken)) {
    return
  }

  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()

    emit('close')
    return
  }

  if (event.key !== 'Tab') {
    return
  }

  const focusableElements = getFocusableElements()

  if (focusableElements.length === 0) {
    event.preventDefault()
    dialogRef.value?.focus()
    return
  }

  const firstElement = focusableElements[0]
  const lastElement = focusableElements[focusableElements.length - 1]
  const activeElement = document.activeElement

  if (event.shiftKey) {
    if (activeElement === firstElement || !dialogRef.value?.contains(activeElement)) {
      event.preventDefault()
      lastElement.focus()
    }

    return
  }

  if (activeElement === lastElement || !dialogRef.value?.contains(activeElement)) {
    event.preventDefault()
    firstElement.focus()
  }
}

// -----------------------------------------------------------------------------
// Open / close lifecycle
// -----------------------------------------------------------------------------

function activateModal(): void {
  if (isRegistered) {
    return
  }

  previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null

  registerModal(modalToken)
  isRegistered = true

  document.addEventListener('keydown', onKeydown)

  void nextTick(() => {
    if (props.open) {
      focusInitialElement()
    }
  })
}

function deactivateModal(): void {
  if (!isRegistered) {
    return
  }

  document.removeEventListener('keydown', onKeydown)

  unregisterModal(modalToken)
  isRegistered = false

  restorePreviousFocus()
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      activateModal()
    } else {
      deactivateModal()
    }
  },
  {
    immediate: true,
    flush: 'post',
  }
)

onBeforeUnmount(() => {
  deactivateModal()
})

// -----------------------------------------------------------------------------
// Presentation
// -----------------------------------------------------------------------------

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
        ref="dialogRef"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="titleId"
        tabindex="-1"
        class="flex w-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl outline-none transition-all"
        :class="[widthClass, modalSizeClass]"
      >
        <div class="flex shrink-0 items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <h3 :id="titleId" class="text-sm font-semibold text-slate-800">
            {{ title }}
          </h3>

          <button
            type="button"
            aria-label="Tutup"
            class="cursor-pointer rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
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
