<script setup lang="ts">
import { ref, watch, nextTick, onMounted, computed } from 'vue'
import PosIcon from './PosIcon.vue'
import { formatCurrency, formatNumber } from '../../utils/format'
import PosCartItem from './PosCartItem.vue'
import PosConfirmDialog from './PosConfirmDialog.vue'
import { usePosHost } from '../../composables/usePosHost'
import type { PosCartItem as CartItem, DiscountMode, ProductSearchResult } from '../../types/sales'

const props = defineProps<{
  items: CartItem[]
  subtotal: number
  disabled?: boolean
  shortcut?: string
  keyword: string
  results: ProductSearchResult[]
  loadingSearch?: boolean
}>()

const emit = defineEmits<{
  quantityChange: [productId: number, value: number | null]
  priceChange: [productId: number, value: number]
  discountModeChange: [productId: number, value: DiscountMode]
  discountChange: [productId: number, value: number]
  noteChange: [productId: number, value: string]
  remove: [productId: number]
  clear: []
  'update:keyword': [value: string]
  search: []
  enter: []
  select: [product: ProductSearchResult]
}>()

const host = usePosHost()

const searchInputRef = ref<HTMLInputElement | null>(null)
const resultsRef = ref<HTMLElement | null>(null)
const activeIndex = ref(-1)

// Hitung total kuantitas untuk header
const totalQty = computed(() => props.items.reduce((sum, item) => sum + item.quantity, 0))

// 1. Pantau perubahan hasil pencarian
watch(
  () => props.results,
  (newResults, oldResults) => {
    if (newResults.length > 0 && (!oldResults || oldResults.length === 0)) {
      activeIndex.value = 0
    } else if (newResults.length === 0) {
      activeIndex.value = -1
    } else if (activeIndex.value >= newResults.length) {
      activeIndex.value = newResults.length - 1
    }
    nextTick(() => {
      searchInputRef.value?.focus()
    })
  }
)

// 2. Auto-scroll ke baris yang sedang disorot
watch(activeIndex, async () => {
  await nextTick()
  const rows = resultsRef.value?.querySelectorAll('tr')
  if (rows && activeIndex.value >= 0) {
    ;(rows[activeIndex.value] as HTMLElement)?.scrollIntoView({ block: 'nearest' })
  }
})

// 3. Logika pergerakan panah
function move(step: 1 | -1): void {
  const total = props.results.length
  if (!total) return

  if (activeIndex.value < 0) {
    activeIndex.value = 0
  } else {
    activeIndex.value = (activeIndex.value + step + total) % total
  }

  nextTick(() => {
    searchInputRef.value?.focus()
  })
}

function focusSearch(): void {
  searchInputRef.value?.focus()
}

defineExpose({ focusSearch })

function handleInput(event: Event): void {
  emit('update:keyword', (event.target as HTMLInputElement).value)
  if (document.activeElement !== searchInputRef.value) {
    searchInputRef.value?.focus()
  }
}

function handleEnter(): void {
  const picked = props.results[activeIndex.value]
  if (picked) {
    emit('select', picked)
    setTimeout(() => emit('update:keyword', ''), 100)
  } else {
    emit('enter')
  }
}

function handleEscape(): void {
  if (props.keyword || props.results.length) {
    emit('update:keyword', '')
  }
}

function clearSearch(): void {
  emit('update:keyword', '')
  nextTick(() => {
    searchInputRef.value?.focus()
  })
}

function selectProduct(product: ProductSearchResult): void {
  emit('select', product)
  setTimeout(() => emit('update:keyword', ''), 100)
}

function handleClearCart(): void {
  if (!props.items.length || props.disabled) return
  host.openModal(PosConfirmDialog, {
    title: 'Konfirmasi Hapus',
    props: {
      message: 'Semua produk dalam keranjang akan dihapus. Tindakan ini tidak dapat dibatalkan.',
      confirmText: 'Ya, Kosongkan',
      confirmClass: 'danger',
      onSelect: (confirmed: boolean) => {
        if (confirmed) emit('clear')
        if (typeof (host as any).closeModal === 'function') {
          ;(host as any).closeModal()
        } else if (typeof (host as any).close === 'function') {
          ;(host as any).close()
        }
      },
    },
  })
}

onMounted(() => {
  nextTick(() => {
    searchInputRef.value?.focus()
  })
})

function isOutOfStock(product: ProductSearchResult): boolean {
  if (product.stock_available === undefined || product.stock_available === null) return false
  return Number(product.stock_available) <= 0
}
</script>

<template>
  <div class="flex h-full min-h-0 flex-col gap-2">
    <!-- ============================================ -->
    <!-- HEADER: INPUT PENCARIAN & AKSI (Sticky)       -->
    <!-- ============================================ -->
    <div class="shrink-0 flex flex-col gap-2 sticky top-0 z-20 bg-slate-50/95 dark:bg-slate-900/95 backdrop-blur-md pt-1 pb-2">
      <div class="flex items-center gap-2">
        <!-- Input Pencarian -->
        <div class="relative flex-1 group">
          <PosIcon
            name="scan-line"
            class="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-primary-500 transition-colors"
            :size="18"
          />
          <input
            ref="searchInputRef"
            id="pos-search-input"
            :value="keyword"
            type="text"
            class="pos-input w-full bg-white dark:bg-slate-800 pl-11 pr-24 py-2.5 text-sm shadow-sm border-slate-200 dark:border-slate-700 focus:border-primary-500 focus:ring-2 focus:ring-primary-100 dark:focus:ring-primary-900/30 rounded-xl transition-all"
            autocomplete="off"
            placeholder="Scan barcode / SKU / cari nama item..."
            :disabled="disabled"
            @input="handleInput"
            @keydown.down.prevent="move(1)"
            @keydown.up.prevent="move(-1)"
            @keydown.enter.prevent="handleEnter"
            @keydown.esc="handleEscape"
          />

          <!-- Area Kanan Input -->
          <div class="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
            <span v-if="loadingSearch" class="pos-spinner pos-spinner-sm text-primary-600"></span>
            <button
              v-if="keyword"
              type="button"
              class="flex size-6 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-rose-100 hover:text-rose-600 transition-colors"
              @click="clearSearch"
              title="Hapus pencarian"
            >
              <PosIcon name="x" :size="12" />
            </button>
            <span
              v-if="!keyword && !loadingSearch"
              class="pointer-events-none rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 text-[10px] font-bold text-slate-400"
            >
              F1
            </span>
          </div>
        </div>

        <!-- Tombol Hapus Keranjang -->
        <button
          type="button"
          class="relative flex size-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 shadow-sm hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 transition-all dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-rose-950/30"
          :disabled="!items.length || disabled"
          @click="handleClearCart"
          title="Kosongkan Keranjang (F3)"
        >
          <PosIcon name="trash-2" :size="18" />
          <kbd
            v-if="items.length > 0"
            class="absolute -top-1.5 -right-1.5 flex size-4 items-center justify-center rounded-full bg-rose-500 text-white border-2 border-white dark:border-slate-900 text-[8px] font-bold shadow-sm"
          >
            {{ items.length }}
          </kbd>
        </button>
      </div>
    </div>

    <!-- ============================================ -->
    <!-- AREA KONTEN (Hasil Pencarian ATAU Keranjang) -->
    <!-- ============================================ -->
    <div
      class="min-h-0 flex-1 flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm"
    >
      <!-- HEADER TOOLBAR DINAMIS -->
      <div
        class="px-4 py-3 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 backdrop-blur-sm"
      >
        <div class="flex items-center gap-3">
          <!-- Ikon & Judul -->
          <div
            class="flex size-9 items-center justify-center rounded-lg bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400"
          >
            <PosIcon :name="keyword && results.length ? 'search' : 'shopping-cart'" :size="18" />
          </div>
          <div>
            <h6 class="text-sm font-bold text-slate-800 dark:text-slate-100 m-0">
              {{ keyword && results.length ? 'Hasil Pencarian' : 'Item Transaksi' }}
            </h6>
            <span class="text-[10px] text-slate-500 font-medium">
              {{ keyword && results.length ? `${results.length} produk ditemukan` : `${items.length} SKU · ${totalQty} Pcs` }}
            </span>
          </div>
        </div>

        <!-- Aksi Kanan -->
        <div class="flex items-center gap-2">
          <button
            v-if="keyword && results.length"
            type="button"
            class="flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 shadow-sm border border-slate-200 hover:bg-slate-50 hover:text-rose-600 transition-colors dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300"
            @click="clearSearch"
          >
            <PosIcon name="x" :size="14" />
            Tutup
            <kbd class="ml-1 text-[9px] bg-slate-100 dark:bg-slate-900 px-1 rounded">Esc</kbd>
          </button>
          <span
            v-else
            class="flex items-center gap-1 text-[10px] font-semibold text-emerald-600 bg-emerald-50 dark:bg-emerald-900/30 px-2 py-1 rounded-full"
          >
            <PosIcon name="check-circle" :size="12" />
            Siap
          </span>
        </div>
      </div>

      <!-- KONTEN 1: HASIL PENCARIAN -->
      <div v-if="keyword && results.length" class="flex-1 min-h-0 overflow-y-auto">
        <table class="w-full border-collapse text-left">
          <thead class="sticky top-0 z-10 bg-slate-50 dark:bg-slate-900 shadow-sm">
            <tr class="border-b border-slate-200 dark:border-slate-800">
              <th class="w-10 px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wider text-slate-500">#</th>
              <th class="px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wider text-slate-500">Nama Obat / Item</th>
              <th class="w-24 px-2 py-2 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">Harga</th>
              <th class="w-28 px-2 py-2 text-center text-[10px] font-bold uppercase tracking-wider text-slate-500">Qty</th>
              <th class="w-24 px-2 py-2 text-center text-[10px] font-bold uppercase tracking-wider text-slate-500">Disc</th>
              <th class="w-28 px-3 py-2 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">Sub</th>
              <th class="w-16 px-2 py-2 text-center text-[10px] font-bold uppercase tracking-wider text-slate-500">Aksi</th>
            </tr>
          </thead>
          <tbody ref="resultsRef">
            <tr
              v-for="(product, index) in results"
              :key="product.id"
              class="cursor-pointer border-t border-slate-100 dark:border-slate-800 transition-colors"
              :class="[
                isOutOfStock(product)
                  ? 'bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400'
                  : index === activeIndex
                    ? 'bg-primary-50 dark:bg-primary-500/20 ring-1 ring-inset ring-primary-500'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/50',
              ]"
              @click="!isOutOfStock(product) ? selectProduct(product) : null"
              @mouseenter="activeIndex = index"
            >
              <td class="px-3 py-2 text-center text-slate-400">{{ index + 1 }}</td>
              <td class="px-3 py-2">
                <div class="flex flex-col">
                  <span class="font-semibold text-sm text-slate-800 dark:text-slate-100 leading-tight">{{ product.name }}</span>
                  <span class="text-[10px] text-slate-400 font-mono">
                    {{ product.sku || '-' }}
                    <template v-if="product.barcode">· {{ product.barcode }}</template>
                    <template v-if="product.stock_available !== undefined">
                      · Stok:
                      <span :class="isOutOfStock(product) ? 'font-bold text-rose-600' : ''">
                        {{ formatNumber(Number(product.stock_available)) }}
                      </span>
                    </template>
                  </span>
                </div>
              </td>
              <td class="px-2 py-2 text-right text-xs font-semibold tabular-nums">
                {{ formatCurrency(product.selling_price) }}
              </td>
              <td class="px-2 py-2 text-center text-xs">1</td>
              <td class="px-2 py-2 text-center text-xs">—</td>
              <td class="px-3 py-2 text-right text-xs font-semibold tabular-nums">
                {{ formatCurrency(product.selling_price) }}
              </td>
              <td class="px-2 py-2 text-center">
                <button
                  type="button"
                  class="pos-button pos-button-sm"
                  :class="isOutOfStock(product) ? 'pos-button-soft-secondary' : 'pos-button-primary'"
                  :disabled="disabled || isOutOfStock(product)"
                  @click.stop="selectProduct(product)"
                  :title="isOutOfStock(product) ? 'Stok habis' : 'Tambah ke keranjang'"
                >
                  <PosIcon :name="isOutOfStock(product) ? 'x' : 'plus'" :size="14" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- KONTEN 2: KERANJANG KOSONG (Edukatif) -->
      <div v-else-if="!items.length" class="flex-1 flex flex-col items-center justify-center p-8">
        <div
          class="flex size-24 items-center justify-center rounded-full bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-800 dark:to-slate-900 mb-5 shadow-inner"
        >
          <PosIcon name="shopping-cart" :size="40" class="text-slate-300 dark:text-slate-600" />
        </div>
        <strong class="text-lg font-bold text-slate-700 dark:text-slate-200 mb-1">Keranjang masih kosong</strong>
        <span class="text-sm text-slate-400 max-w-[280px] text-center leading-relaxed mb-4">
          Scan barcode produk atau cari nama item di atas untuk memulai transaksi.
        </span>
        <div class="flex items-center gap-2 text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
          <span class="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-md">
            <PosIcon name="scan-line" :size="12" />
            Scan
          </span>
          <span class="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-md">
            <PosIcon name="keyboard" :size="12" />
            Ketik
          </span>
          <span class="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-md">
            <PosIcon name="mouse-pointer-click" :size="12" />
            Klik
          </span>
        </div>
      </div>

      <!-- KONTEN 3: KERANJANG BERISI -->
      <div v-else class="flex-1 min-h-0 flex flex-col">
        <div class="flex-1 min-h-0 overflow-y-auto">
          <table class="w-full border-collapse text-left">
            <thead class="sticky top-0 z-10 bg-slate-50 dark:bg-slate-900">
              <tr class="border-b border-slate-200 dark:border-slate-800">
                <th class="w-10 px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wider text-slate-500">#</th>
                <th class="px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wider text-slate-500">Nama Obat / Item</th>
                <th class="w-24 px-2 py-2 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">Harga</th>
                <th class="w-16 px-2 py-2 text-center text-[10px] font-bold uppercase tracking-wider text-slate-500">Qty</th>
                <th class="w-20 px-2 py-2 text-center text-[10px] font-bold uppercase tracking-wider text-slate-500">Disc</th>
                <th class="w-28 px-3 py-2 text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">Sub</th>
                <th class="w-16 px-2 py-2 text-center text-[10px] font-bold uppercase tracking-wider text-slate-500">Aksi</th>
              </tr>
            </thead>
            <tbody>
              <PosCartItem
                v-for="(item, index) in items"
                :key="item.product_id"
                :item="item"
                :index="index"
                :discount-mode="item.discount_mode ?? 'amount'"
                :discount-input="item.discount_value ?? item.discount_amount"
                :note="item.notes ?? ''"
                :disabled="disabled"
                @quantity-change="emit('quantityChange', item.product_id, $event)"
                @price-change="emit('priceChange', item.product_id, $event)"
                @discount-mode-change="emit('discountModeChange', item.product_id, $event)"
                @discount-change="emit('discountChange', item.product_id, $event)"
                @note-change="emit('noteChange', item.product_id, $event)"
                @remove="emit('remove', item.product_id)"
              />
            </tbody>
          </table>
        </div>

        <!-- FOOTER KERANJANG INFORMATIF -->
        <div
          class="shrink-0 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 px-4 py-3 flex items-center justify-between"
        >
          <div class="flex items-center gap-4">
            <div class="flex flex-col">
              <span class="text-[10px] text-slate-400 uppercase font-semibold">Total Item</span>
              <span class="text-sm font-bold text-slate-700 dark:text-slate-200 tabular-nums">{{ totalQty }}</span>
            </div>
            <div class="h-8 w-px bg-slate-200 dark:bg-slate-700"></div>
            <div class="flex flex-col">
              <span class="text-[10px] text-slate-400 uppercase font-semibold">Subtotal</span>
              <span class="text-lg font-black text-primary-600 tabular-nums">{{ formatCurrency(subtotal) }}</span>
            </div>
          </div>
          <span class="text-[10px] text-slate-400 flex items-center gap-1">
            <PosIcon name="info" :size="12" />
            Harga sudah termasuk diskon item
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Animasi halus saat panel muncul */
.pos-panel {
  animation: slideDown 0.2s ease-out;
}

@keyframes slideDown {
  from {
    opacity: 0;
    transform: translateY(-5px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* Efek hover pada baris tabel */
tbody tr:not(.no-hover) {
  transition:
    transform 0.1s ease,
    background-color 0.15s ease;
}
tbody tr:not(.no-hover):hover {
  transform: scale(1.002);
  background-color: rgb(248 250 252); /* slate-50 */
}
.dark tbody tr:not(.no-hover):hover {
  background-color: rgb(30 41 59); /* slate-800 */
}

/* Animasi pulse untuk empty state */
@keyframes softPulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.7;
  }
}
.pos-empty strong {
  animation: softPulse 2s infinite ease-in-out;
}

/* Kustomisasi scrollbar */
::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}
::-webkit-scrollbar-track {
  background: transparent;
}
::-webkit-scrollbar-thumb {
  background: #cbd5e1; /* slate-300 */
  border-radius: 10px;
}
::-webkit-scrollbar-thumb:hover {
  background: #94a3b8; /* slate-400 */
}
</style>
