<script setup lang="ts">
import { formatCurrency } from '../../utils/format'
import PosIcon from './PosIcon.vue' // Asumsi path PosIcon sama

withDefaults(
  defineProps<{
    subtotal: number
    itemDiscount: number
    transactionDiscount: number
    dpp: number
    tax: number
    additionalCharges: number
    total: number
    showTotal?: boolean
  }>(),
  { showTotal: true }
)
</script>

<template>
  <div class="flex flex-col gap-1 text-sm text-slate-600 dark:text-slate-300">
    <!-- Subtotal -->
    <div class="flex justify-between items-center py-1">
      <span class="flex items-center gap-2">
        <PosIcon name="shopping-cart" :size="14" class="text-slate-400" />
        Subtotal
      </span>
      <strong class="font-semibold tabular-nums text-slate-800 dark:text-slate-100">
        {{ formatCurrency(subtotal) }}
      </strong>
    </div>

    <!-- Diskon Item (Tampil jika > 0) -->
    <div v-if="itemDiscount > 0" class="flex justify-between items-center py-1 text-rose-600">
      <span class="flex items-center gap-2">
        <PosIcon name="tag" :size="14" />
        Diskon Item
      </span>
      <strong class="font-semibold tabular-nums">- {{ formatCurrency(itemDiscount) }}</strong>
    </div>

    <!-- Diskon Transaksi (Tampil jika > 0) -->
    <div v-if="transactionDiscount > 0" class="flex justify-between items-center py-1 text-rose-600">
      <span class="flex items-center gap-2">
        <PosIcon name="percent" :size="14" />
        Diskon Transaksi
      </span>
      <strong class="font-semibold tabular-nums">- {{ formatCurrency(transactionDiscount) }}</strong>
    </div>

    <!-- Garis Pemisah Halus -->
    <div class="border-t border-dashed border-slate-200 dark:border-slate-700 my-1"></div>

    <!-- DPP -->
    <div class="flex justify-between items-center py-1">
      <span class="flex items-center gap-2">
        <PosIcon name="calculator" :size="14" class="text-slate-400" />
        DPP
      </span>
      <strong class="font-semibold tabular-nums text-slate-800 dark:text-slate-100">
        {{ formatCurrency(dpp) }}
      </strong>
    </div>

    <!-- Pajak (Tampil jika > 0) -->
    <div v-if="tax > 0" class="flex justify-between items-center py-1 text-amber-600 dark:text-amber-400">
      <span class="flex items-center gap-2">
        <PosIcon name="file-text" :size="14" />
        Pajak
      </span>
      <strong class="font-semibold tabular-nums">+ {{ formatCurrency(tax) }}</strong>
    </div>

    <!-- Biaya Tambahan (Tampil jika > 0) -->
    <div v-if="additionalCharges > 0" class="flex justify-between items-center py-1 text-emerald-600 dark:text-emerald-400">
      <span class="flex items-center gap-2">
        <PosIcon name="plus-circle" :size="14" />
        Biaya Tambahan
      </span>
      <strong class="font-semibold tabular-nums">+ {{ formatCurrency(additionalCharges) }}</strong>
    </div>

    <!-- Total Tagihan (Highlight) -->
    <div v-if="showTotal" class="mt-2 pt-3 border-t-2 border-slate-800 dark:border-slate-200">
      <div class="flex justify-between items-end">
        <span class="text-sm font-bold text-slate-800 dark:text-slate-100">TOTAL</span>
        <strong class="text-lg font-black text-primary-600 dark:text-primary-400 tabular-nums tracking-tight">
          {{ formatCurrency(total) }}
        </strong>
      </div>
    </div>
  </div>
</template>

<!-- <script setup lang="ts">
import { formatCurrency } from '../../utils/format'
withDefaults(
  defineProps<{
    subtotal: number
    itemDiscount: number
    transactionDiscount: number
    dpp: number
    tax: number
    additionalCharges: number
    total: number
    showTotal?: boolean
  }>(),
  { showTotal: true }
)
</script>

<template>
  <div class="pos-summary">
    <div class="pos-summary-row">
      <span>Subtotal produk</span>
      <strong>{{ formatCurrency(subtotal) }}</strong>
    </div>
    <div class="pos-summary-row" :class="{ 'is-discount': itemDiscount > 0 }">
      <span>Diskon item</span>
      <strong>- {{ formatCurrency(itemDiscount) }}</strong>
    </div>
    <div class="pos-summary-row" :class="{ 'is-discount': transactionDiscount > 0 }">
      <span>Diskon transaksi</span>
      <strong>- {{ formatCurrency(transactionDiscount) }}</strong>
    </div>
    <div class="pos-summary-row">
      <span>DPP</span>
      <strong>{{ formatCurrency(dpp) }}</strong>
    </div>
    <div class="pos-summary-row">
      <span>Pajak</span>
      <strong>{{ formatCurrency(tax) }}</strong>
    </div>
    <div class="pos-summary-row">
      <span>Biaya tambahan</span>
      <strong>{{ formatCurrency(additionalCharges) }}</strong>
    </div>
    <div v-if="showTotal" class="pos-summary-total">
      <span>Total tagihan</span>
      <strong>{{ formatCurrency(total) }}</strong>
    </div>
  </div>
</template>
 -->
