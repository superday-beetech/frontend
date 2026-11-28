<script setup lang="ts">
import { ref, computed, onBeforeUnmount, onMounted, watch, nextTick } from 'vue'

import PosIcon from './PosIcon.vue'
import customerService from '../../services/customer.service'
import type { Customer } from '../../types/customer'

interface Props {
  modelValue: number | string | null
  disabled?: boolean
  placeholder?: string
  label?: string
  required?: boolean
  allowClear?: boolean
  minCharacters?: number
  limit?: number
}

const props = withDefaults(defineProps<Props>(), {
  disabled: false,
  placeholder: 'Cari nama, kode, nomor anggota, atau scan barcode...',
  label: 'Pelanggan / Anggota',
  required: false,
  allowClear: true,
  minCharacters: 2,
  limit: 15,
})

const emit = defineEmits<{
  (event: 'update:modelValue', value: number | null): void
  (event: 'select', customer: Customer | null): void
}>()

const keyword = ref('')
const selectedCustomer = ref<Customer | null>(null)
const results = ref<Customer[]>([])

const loading = ref(false)
const dropdownOpen = ref(false)

const errorMessage = ref('')
const infoMessage = ref('')

const activeIndex = ref(-1)
const resultsRef = ref<HTMLElement | null>(null)

let debounceTimer: ReturnType<typeof setTimeout> | null = null
let requestSequence = 0

const hasSelection = computed(() => selectedCustomer.value !== null)

function normalize(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toLowerCase()
}

function isExactMatch(customer: Customer, value: string): boolean {
  const target = normalize(value)

  if (!target) return false

  return [customer.code, customer.member_number, customer.barcode, customer.phone].some((item) => normalize(item) === target)
}

function getCustomerType(customer: Customer): string {
  return customer.member_number ? 'Anggota' : 'Umum'
}

function getCustomerIdentifier(customer: Customer): string {
  return [
    customer.code ? `Kode: ${customer.code}` : null,
    customer.member_number ? `Anggota: ${customer.member_number}` : null,
    customer.phone ? `Telp: ${customer.phone}` : null,
  ]
    .filter(Boolean)
    .join(' · ')
}

function clearTimer(): void {
  if (debounceTimer !== null) {
    clearTimeout(debounceTimer)
    debounceTimer = null
  }
}

function resetMessages(): void {
  errorMessage.value = ''
  infoMessage.value = ''
}

function invalidateRequests(): void {
  requestSequence++
  clearTimer()
  loading.value = false
}

async function searchCustomers(searchTerm: string, exactLookup = false): Promise<void> {
  const term = searchTerm.trim()

  if (props.disabled || term.length < props.minCharacters) {
    results.value = []
    dropdownOpen.value = false
    loading.value = false
    return
  }

  const currentSequence = ++requestSequence

  loading.value = true
  resetMessages()

  try {
    const response = await customerService.getAll({
      page: 1,
      per_page: props.limit,
      search: term,
      is_active: 1,
    })

    if (currentSequence !== requestSequence) return

    const customers = response.items ?? []

    results.value = customers.filter((customer) => Number(customer.is_active) === 1)

    if (exactLookup) {
      const exactCustomer = results.value.find((customer) => isExactMatch(customer, term))

      if (exactCustomer) {
        selectCustomer(exactCustomer)
        return
      }

      dropdownOpen.value = results.value.length > 0

      infoMessage.value =
        results.value.length > 0
          ? 'Tidak ditemukan kecocokan persis. Silakan pilih pelanggan dari hasil pencarian.'
          : 'Pelanggan tidak ditemukan.'

      return
    }

    dropdownOpen.value = results.value.length > 0

    if (results.value.length === 0) {
      infoMessage.value = 'Pelanggan tidak ditemukan.'
    }
  } catch (error: unknown) {
    if (currentSequence !== requestSequence) return

    results.value = []
    dropdownOpen.value = false

    errorMessage.value = error instanceof Error ? error.message : 'Terjadi kesalahan saat mencari pelanggan.'
  } finally {
    if (currentSequence === requestSequence) {
      loading.value = false
    }
  }
}

function handleInput(): void {
  if (props.disabled) return

  resetMessages()
  selectedCustomer.value = null

  if (props.modelValue !== null) {
    emit('update:modelValue', null)
    emit('select', null)
  }

  invalidateRequests()

  results.value = []
  activeIndex.value = -1
  const term = keyword.value.trim()

  if (term.length < props.minCharacters) {
    dropdownOpen.value = false
    return
  }

  debounceTimer = setTimeout(() => {
    void searchCustomers(term)
  }, 300)
}

async function handleEnter(): Promise<void> {
  if (props.disabled) return

  // Jika ada item yang sedang disorot di dropdown, pilih itu
  if (dropdownOpen.value && activeIndex.value >= 0 && results.value[activeIndex.value]) {
    selectCustomer(results.value[activeIndex.value])
    return
  }

  clearTimer()
  invalidateRequests()
  resetMessages()

  const term = keyword.value.trim()
  if (!term) return

  await searchCustomers(term, true)
}

// TAMBAHAN: Reset activeIndex saat dropdown ditutup
function closeDropdown(): void {
  dropdownOpen.value = false
  activeIndex.value = -1
}

function selectCustomer(customer: Customer): void {
  if (props.disabled) return

  invalidateRequests()

  selectedCustomer.value = customer
  keyword.value = ''
  results.value = []
  dropdownOpen.value = false

  resetMessages()

  emit('update:modelValue', Number(customer.id))
  emit('select', customer)
}

function clearSelection(): void {
  if (props.disabled) return

  invalidateRequests()

  selectedCustomer.value = null
  keyword.value = ''
  results.value = []
  dropdownOpen.value = false

  resetMessages()

  emit('update:modelValue', null)
  emit('select', null)
}

function handleFocus(): void {
  if (results.value.length > 0) {
    dropdownOpen.value = true
  }
}

function handleOutsideClick(event: MouseEvent): void {
  const target = event.target as HTMLElement | null

  if (!target?.closest('.customer-autocomplete')) {
    closeDropdown()
  }
}

async function loadCustomerById(id: number): Promise<void> {
  const currentSequence = ++requestSequence

  try {
    const response = await customerService.getById(id)

    if (currentSequence !== requestSequence) return

    const customer = response

    selectedCustomer.value = customer && Number(customer.is_active) === 1 ? customer : null
  } catch {
    if (currentSequence !== requestSequence) return

    selectedCustomer.value = null
  }
}

watch(
  () => props.modelValue,
  (value) => {
    if (value === null || value === undefined || value === '') {
      selectedCustomer.value = null
      return
    }

    const customerId = Number(value)

    if (!Number.isSafeInteger(customerId) || customerId <= 0) {
      selectedCustomer.value = null
      return
    }

    if (selectedCustomer.value?.id !== customerId) {
      void loadCustomerById(customerId)
    }
  },
  { immediate: true }
)

watch(activeIndex, async () => {
  await nextTick()
  const buttons = resultsRef.value?.querySelectorAll('button')
  if (buttons && activeIndex.value >= 0) {
    buttons[activeIndex.value]?.scrollIntoView({ block: 'nearest' })
  }
})
function move(step: 1 | -1): void {
  const total = results.value.length
  if (!total) return
  if (activeIndex.value < 0) {
    activeIndex.value = 0
  } else {
    activeIndex.value = (activeIndex.value + step + total) % total
  }
}
onMounted(() => {
  document.addEventListener('click', handleOutsideClick)
})

onBeforeUnmount(() => {
  clearTimer()
  requestSequence++
  document.removeEventListener('click', handleOutsideClick)
})
</script>

<template>
  <div class="customer-autocomplete relative w-full transition-all duration-300">
    <!-- Label -->
    <div class="flex items-center justify-between mb-1.5">
      <label class="pos-label mb-0! flex items-center gap-1.5">
        <PosIcon name="user" class="text-slate-400" />
        {{ label }}
        <span v-if="required" class="text-rose-600">*</span>
      </label>
      <kbd
        class="text-[10px] bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-slate-500 border border-slate-200 dark:border-slate-700 shadow-sm"
      >
        F2
      </kbd>
    </div>

    <!-- STATE 1: JIKA PELANGGAN SUDAH DIPILIH -->
    <div
      v-if="hasSelection && selectedCustomer"
      class="flex items-center justify-between rounded-xl border border-emerald-200/60 bg-linear-to-r from-emerald-50 to-emerald-100/30 px-3 py-2 shadow-sm dark:border-emerald-900/50 dark:from-emerald-950/20 dark:to-emerald-900/10 transition-all duration-300"
    >
      <div class="flex items-center gap-2.5 min-w-0">
        <!-- Avatar Inisial dengan Cincin -->
        <div
          class="relative flex size-8 shrink-0 items-center justify-center rounded-full bg-emerald-200 text-emerald-800 font-bold text-sm shadow-inner ring-2 ring-white dark:ring-emerald-950"
        >
          {{ selectedCustomer.name.charAt(0).toUpperCase() }}
          <!-- Indikator Centang Kecil -->
          <span
            class="absolute -bottom-1 -right-1 flex size-3.5 items-center justify-center rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900"
          >
            <PosIcon name="check" :size="8" class="text-white" />
          </span>
        </div>

        <!-- Info Pelanggan -->
        <div class="min-w-0 flex flex-col">
          <div class="flex items-center gap-1.5">
            <span class="font-bold text-sm text-slate-800 dark:text-slate-100 truncate">{{ selectedCustomer.name }}</span>
            <span
              class="pos-badge text-[8px] px-1.5 py-0.5 uppercase tracking-wider font-bold"
              :class="selectedCustomer.member_number ? 'bg-emerald-200 text-emerald-800' : 'bg-slate-200 text-slate-600'"
            >
              {{ getCustomerType(selectedCustomer) }}
            </span>
          </div>
          <span class="text-[10px] text-slate-500 truncate">{{ getCustomerIdentifier(selectedCustomer) }}</span>
        </div>
      </div>

      <!-- Tombol Hapus Elegan -->
      <button
        v-if="allowClear"
        type="button"
        class="flex size-6 items-center justify-center rounded-full text-slate-400 hover:bg-rose-100 hover:text-rose-600 transition-colors"
        :disabled="disabled"
        @click="clearSelection"
        title="Hapus pelanggan"
      >
        <PosIcon name="x" :size="14" />
      </button>
    </div>

    <!-- STATE 2: JIKA BELUM ADA PELANGGAN DIPILIH (Input Pencarian) -->
    <div v-else class="relative">
      <div class="relative flex items-center group">
        <PosIcon name="user-round-search" class="absolute left-3 text-slate-400 group-focus-within:text-primary-500 transition-colors" />
        <input
          v-model="keyword"
          type="text"
          class="pos-input pl-10 w-full bg-slate-50 border-slate-200 focus:bg-white focus:border-primary-400 focus:ring-2 focus:ring-primary-100 transition-all placeholder:text-slate-400/70"
          :placeholder="placeholder"
          :disabled="disabled"
          autocomplete="off"
          @input="handleInput"
          @keydown.enter.prevent="handleEnter"
          @keydown.down.prevent="move(1)"
          @keydown.up.prevent="move(-1)"
          @focus="handleFocus"
          @keydown.esc="closeDropdown"
        />
        <span v-if="loading" class="absolute right-3"><span class="pos-spinner pos-spinner-sm text-primary-600"></span></span>
      </div>

      <!-- Dropdown Hasil -->
      <div
        v-if="dropdownOpen && results.length > 0"
        ref="resultsRef"
        class="customer-results absolute left-0 right-0 top-full z-50 mt-1.5 overflow-hidden rounded-xl border border-slate-200/80 bg-white/95 backdrop-blur-sm shadow-xl dark:border-slate-700 dark:bg-slate-900/95 transition-all"
      >
        <div class="max-h-60 overflow-y-auto p-1.5">
          <button
            v-for="(customer, index) in results"
            :key="customer.id"
            type="button"
            class="flex w-full items-center gap-2.5 rounded-lg p-2.5 text-left transition-colors"
            :class="
              index === activeIndex
                ? 'bg-primary-50 dark:bg-primary-500/10 ring-1 ring-inset ring-primary-200 dark:ring-primary-800'
                : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
            "
            @click="selectCustomer(customer)"
            @mouseenter="activeIndex = index"
          >
            <div
              class="flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
            >
              <PosIcon name="user" :size="16" />
            </div>
            <div class="min-w-0 flex-1">
              <div class="font-semibold text-sm text-slate-800 dark:text-slate-100 truncate">{{ customer.name }}</div>
              <div class="text-[11px] text-slate-500 truncate">{{ getCustomerIdentifier(customer) }}</div>
            </div>
            <span class="pos-badge text-[9px] px-2 py-0.5" :class="customer.member_number ? 'pos-badge-success' : 'pos-badge-neutral'">
              {{ getCustomerType(customer) }}
            </span>
          </button>
        </div>

        <!-- FOOTER PETUNJUK (TAMBAHAN CIAMIK) -->
        <div
          class="border-t border-slate-100 bg-slate-50/80 px-3 py-1.5 flex items-center justify-between text-[10px] text-slate-400 dark:border-slate-800 dark:bg-slate-900/80"
        >
          <span class="flex items-center gap-1">
            <kbd class="rounded bg-white px-1 border border-slate-200 dark:bg-slate-800 dark:border-slate-700">↑</kbd>
            <kbd class="rounded bg-white px-1 border border-slate-200 dark:bg-slate-800 dark:border-slate-700">↓</kbd>
            untuk navigasi
          </span>
          <span class="flex items-center gap-1">
            <kbd class="rounded bg-white px-1 border border-slate-200 dark:bg-slate-800 dark:border-slate-700">Enter</kbd>
            untuk pilih
          </span>
        </div>
      </div>

      <!-- Empty State jika pencarian tidak ketemu -->
      <div
        v-if="dropdownOpen && results.length === 0 && keyword.length >= minCharacters && !loading"
        class="absolute left-0 right-0 top-full z-50 mt-1.5 rounded-xl border border-slate-200 bg-white p-4 text-center text-sm text-slate-500 shadow-xl dark:border-slate-700 dark:bg-slate-900"
      >
        <PosIcon name="user-round-x" :size="24" class="mx-auto mb-2 text-slate-300" />
        Pelanggan tidak ditemukan.
      </div>
    </div>

    <!-- Pesan Error -->
    <div v-if="errorMessage" class="mt-1.5 flex items-center gap-1 text-[11px] text-rose-600 bg-rose-50 px-2 py-1 rounded">
      <PosIcon name="circle-alert" :size="12" />
      {{ errorMessage }}
    </div>
  </div>
</template>
