<script setup lang="ts">
import { Plus, Trash2 } from 'lucide-vue-next'

import type { OptionItem } from '@/shared/composables/useOption'
import type { UnitConversionRow } from '../composables/useProductForm'

import OptionSelect from '@/shared/components/ui/form/OptionSelect.vue'
import BaseButtonSpin from '@/shared/components/ui/form/BaseButtonSpin.vue'

const props = defineProps<{
  rows: UnitConversionRow[]
  unitOptions: OptionItem[]
  disabled?: boolean
}>()

const emit = defineEmits<{
  'update:rows': [rows: UnitConversionRow[]]
  add: []
  remove: [index: number]
}>()

function updateRow(index: number, patch: Partial<UnitConversionRow>): void {
  const next = props.rows.map((row, i) => (i === index ? { ...row, ...patch } : { ...row }))

  emit('update:rows', next)
}

function updateUnitId(index: number, value: number | string | null): void {
  const unitId = value != null && value !== '' ? Number(value) : null

  updateRow(index, {
    unit_id: unitId !== null && Number.isFinite(unitId) ? unitId : null,
  })
}

function updateQuantity(index: number, value: number | string | null): void {
  const qty = value != null && value !== '' ? Number(value) : null

  updateRow(index, {
    qty: qty !== null && Number.isFinite(qty) ? qty : null,
  })
}

function updateSellingPrice(index: number, value: string): void {
  const price = value.trim() === '' ? null : Number(value)

  updateRow(index, {
    selling_price: price !== null && Number.isFinite(price) && price >= 0 ? price : null,
  })
}

function updatePurchaseUnit(index: number, checked: boolean): void {
  updateRow(index, {
    is_purchase_unit: checked ? 1 : 0,
  })
}

function updateSaleUnit(index: number, checked: boolean): void {
  updateRow(index, {
    is_sale_unit: checked ? 1 : 0,
  })
}
</script>

<template>
  <section>
    <div class="mb-3">
      <label class="block text-sm font-medium text-slate-700 dark:text-slate-300">Satuan Tambahan</label>

      <p class="mt-1 text-xs text-slate-500">Faktor konversi dihitung terhadap satuan dasar inventori produk.</p>
    </div>

    <div v-if="props.rows.length === 0" class="mb-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-500 dark:bg-slate-800">
      Belum ada satuan tambahan.
    </div>

    <div
      v-for="(row, index) in props.rows"
      :key="`${row.unit_id ?? 'new'}-${index}`"
      class="mb-3 rounded-lg border border-slate-200 p-3 dark:border-slate-700"
    >
      <div class="flex items-center gap-2">
        <div class="min-w-0 flex-1">
          <OptionSelect
            :model-value="row.unit_id"
            :options="props.unitOptions"
            placeholder="Pilih satuan"
            :disabled="props.disabled"
            @update:model-value="(value) => updateUnitId(index, value)"
          />
        </div>

        <span class="text-sm text-slate-500">=</span>

        <div class="w-28">
          <BaseButtonSpin
            :model-value="row.qty"
            :min="0"
            width="w-auto"
            :disabled="props.disabled"
            @update:model-value="(value) => updateQuantity(index, value)"
          />
        </div>

        <button
          type="button"
          class="rounded-lg p-2 text-rose-600 hover:bg-rose-50 disabled:opacity-50"
          :disabled="props.disabled"
          aria-label="Hapus satuan"
          @click="emit('remove', index)"
        >
          <Trash2 class="h-4 w-4" />
        </button>
      </div>

      <div class="mt-3 flex flex-wrap gap-4">
        <label class="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
          <input
            type="checkbox"
            :checked="row.is_purchase_unit === 1"
            :disabled="props.disabled"
            @change="updatePurchaseUnit(index, ($event.target as HTMLInputElement).checked)"
          />
          Satuan pembelian
        </label>

        <label class="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
          <input
            type="checkbox"
            :checked="row.is_sale_unit === 1"
            :disabled="props.disabled"
            @change="updateSaleUnit(index, ($event.target as HTMLInputElement).checked)"
          />
          Satuan penjualan
        </label>
      </div>

      <div v-if="row.is_sale_unit === 1" class="mt-3">
        <label :for="`unit-selling-price-${index}`" class="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
          Harga jual satuan ini
        </label>

        <div class="relative">
          <span class="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">Rp</span>

          <input
            :id="`unit-selling-price-${index}`"
            type="number"
            min="0"
            step="1"
            inputmode="numeric"
            :value="row.selling_price ?? ''"
            :disabled="props.disabled"
            placeholder="Masukkan harga jual"
            class="w-full rounded-lg border border-slate-300 bg-white py-2 pl-10 pr-3 text-sm text-slate-800 outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            @input="updateSellingPrice(index, ($event.target as HTMLInputElement).value)"
          />
        </div>

        <p class="mt-1 text-xs text-slate-500">Harga jual ketika produk dijual menggunakan satuan ini.</p>
      </div>
    </div>

    <button
      type="button"
      class="mt-2 inline-flex items-center gap-2 rounded-lg border border-primary-600 px-3 py-2 text-sm font-medium text-primary-700 hover:bg-primary-50 disabled:opacity-50"
      :disabled="props.disabled"
      @click="emit('add')"
    >
      <Plus class="h-4 w-4" />
      Tambah Satuan
    </button>

    <p class="mt-2 text-xs text-slate-500">
      Contoh: satuan dasar Tablet, Strip = 10 Tablet, Box = 100 Tablet. Setiap satuan penjualan dapat memiliki harga berbeda.
    </p>
  </section>
</template>
