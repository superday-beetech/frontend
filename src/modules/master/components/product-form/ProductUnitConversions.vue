<script setup lang="ts">
import { Plus, Trash2 } from 'lucide-vue-next'

import type { OptionItem } from '@/shared/composables/useOption'
import type { UnitConversionRow } from '../composables/useProductForm'

import OptionSelect from '@/shared/components/ui/form/OptionSelect.vue'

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
  const current = props.rows[index]
  if (!current || props.disabled) return

  const next = props.rows.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row))

  emit('update:rows', next)
}

function updateNumber(index: number, key: 'qty' | 'selling_price', value: unknown): void {
  if (value === '' || value === null || value === undefined) {
    updateRow(index, { [key]: null })
    return
  }

  const number = Number(value)

  updateRow(index, {
    [key]: Number.isFinite(number) ? number : null,
  })
}
</script>

<template>
  <section class="space-y-3">
    <div class="flex flex-col gap-1">
      <h3 class="text-sm font-semibold text-slate-800 dark:text-slate-200">Satuan Tambahan</h3>

      <p class="text-xs text-slate-500">Faktor konversi dihitung terhadap satuan dasar produk. Contoh: 1 Box = 100 Tablet.</p>
    </div>

    <div
      v-if="props.rows.length === 0"
      class="rounded-lg border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500 dark:border-slate-700"
    >
      Belum ada satuan tambahan.
    </div>

    <div
      v-for="(row, index) in props.rows"
      :key="`${row.unit_id ?? 'new'}-${index}`"
      class="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700"
    >
      <div class="flex items-start gap-2">
        <div class="min-w-0 flex-1">
          <OptionSelect
            :model-value="row.unit_id"
            :options="props.unitOptions"
            placeholder="Pilih satuan"
            search-placeholder="Cari satuan..."
            :disabled="props.disabled"
            @update:model-value="
              (value) =>
                updateRow(index, {
                  unit_id: value == null ? null : Number(value),
                })
            "
          />
        </div>

        <button
          type="button"
          class="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-rose-600 transition hover:bg-rose-50 disabled:opacity-50 dark:hover:bg-rose-900/20"
          :disabled="props.disabled"
          aria-label="Hapus satuan"
          @click="emit('remove', index)"
        >
          <Trash2 class="h-4 w-4" />
        </button>
      </div>

      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">Faktor konversi</label>

          <input
            :value="row.qty ?? ''"
            type="number"
            min="0"
            step="any"
            inputmode="decimal"
            placeholder="Contoh: 10"
            :disabled="props.disabled"
            class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            @input="(event) => updateNumber(index, 'qty', (event.target as HTMLInputElement).value)"
          />
        </div>

        <div>
          <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">Harga jual satuan (Rp)</label>

          <input
            :value="row.selling_price ?? ''"
            type="number"
            min="0"
            step="1"
            inputmode="numeric"
            placeholder="Masukkan harga jual"
            :disabled="props.disabled || row.is_sale_unit !== 1"
            class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:disabled:bg-slate-800"
            @input="(event) => updateNumber(index, 'selling_price', (event.target as HTMLInputElement).value)"
          />
        </div>
      </div>

      <div class="flex flex-wrap gap-x-6 gap-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
        <label class="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
          <input
            type="checkbox"
            :checked="row.is_purchase_unit === 1"
            :disabled="props.disabled"
            class="rounded border-slate-300 text-primary-600 focus:ring-primary-500"
            @change="
              (event) =>
                updateRow(index, {
                  is_purchase_unit: (event.target as HTMLInputElement).checked ? 1 : 0,
                })
            "
          />
          Satuan pembelian
        </label>

        <label class="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
          <input
            type="checkbox"
            :checked="row.is_sale_unit === 1"
            :disabled="props.disabled"
            class="rounded border-slate-300 text-primary-600 focus:ring-primary-500"
            @change="
              (event) =>
                updateRow(index, {
                  is_sale_unit: (event.target as HTMLInputElement).checked ? 1 : 0,
                  selling_price: (event.target as HTMLInputElement).checked ? row.selling_price : null,
                })
            "
          />
          Satuan penjualan
        </label>
      </div>

      <p class="text-xs text-slate-500">Harga jual hanya diperlukan jika satuan ini digunakan untuk penjualan.</p>
    </div>

    <button
      type="button"
      class="inline-flex items-center justify-center gap-2 rounded-lg border border-primary-600 px-3 py-2 text-sm font-medium text-primary-700 transition hover:bg-primary-50 disabled:opacity-50 dark:border-primary-500 dark:text-primary-400 dark:hover:bg-primary-900/20"
      :disabled="props.disabled"
      @click="emit('add')"
    >
      <Plus class="h-4 w-4" />
      Tambah Satuan
    </button>
  </section>
</template>
