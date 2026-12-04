<script setup lang="ts">
import { computed } from 'vue'
import { Check, RefreshCw, Settings2, Upload } from 'lucide-vue-next'
import type { OrganizationSetting } from '../types/organization-settings.types'
import { getInputType, isCheckedValue, normalizeForCompare } from '../utils/setting-value'
import { parseOptions } from '../utils/setting-options'

const props = defineProps<{
  item: OrganizationSetting
  saving: boolean
  uploading: boolean
}>()

const emit = defineEmits<{
  (e: 'start-edit'): void
  (e: 'upload', file: File): void
  /** Simpan nilai langsung (untuk radio & checkbox). */
  (e: 'quick-save', value: string): void
}>()

const inputType = computed(() => getInputType(props.item))
const options = computed(() => parseOptions(props.item.options))
const checked = computed(() => isCheckedValue(props.item.value))
const currentValue = computed(() => normalizeForCompare(props.item.value))

function isSelected(optionValue: string): boolean {
  return normalizeForCompare(optionValue) === currentValue.value
}

const selectedOptionLabel = computed(() => {
  const match = options.value.find((o) => isSelected(o.value))
  return match?.label ?? (props.item.value || '—')
})

const hasMatchingOption = computed(() => options.value.some((o) => isSelected(o.value)))

function displayValue(value: string | null): string {
  return value === null || value === '' ? '(kosong)' : value
}

function onFileChange(e: Event): void {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (file) emit('upload', file)
}

function onRadioChange(value: string): void {
  if (props.saving) return
  if (isSelected(value)) return
  emit('quick-save', value)
}

function onCheckboxToggle(): void {
  if (props.saving) return
  emit('quick-save', checked.value ? '0' : '1')
}
</script>

<template>
  <!-- FILE -->
  <div v-if="inputType === 'file'" class="space-y-2">
    <p class="text-sm text-slate-700">
      {{ item.value ? `File ID: ${item.value}` : 'Belum ada file' }}
    </p>
    <label
      class="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700"
      :class="{ 'cursor-not-allowed opacity-50': uploading || saving }"
    >
      <input
        type="file"
        class="hidden"
        accept=".pdf,.jpg,.jpeg,.png,.webp,.txt,.csv,.xlsx,.docx"
        :disabled="uploading || saving"
        @change="onFileChange"
      />
      <RefreshCw v-if="uploading" class="h-3.5 w-3.5 animate-spin" />
      <Upload v-else class="h-3.5 w-3.5" />
      {{ uploading ? 'Mengunggah...' : 'Pilih / Ganti File' }}
    </label>
  </div>

  <!-- CHECKBOX — toggle langsung simpan -->
  <button
    v-else-if="inputType === 'checkbox'"
    type="button"
    :disabled="saving"
    class="inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50"
    :class="checked ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'"
    :aria-pressed="checked"
    @click="onCheckboxToggle"
  >
    <span
      class="flex h-4 w-4 items-center justify-center rounded border transition"
      :class="checked ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-slate-300 bg-white'"
    >
      <Check v-if="checked" class="h-3 w-3" />
    </span>
    {{ checked ? 'Aktif' : 'Nonaktif' }}
  </button>

  <!-- RADIO — klik opsi langsung simpan -->
  <div v-else-if="inputType === 'radio' && options.length" class="space-y-1.5">
    <label
      v-for="opt in options"
      :key="opt.value"
      class="flex cursor-pointer items-center gap-2 text-sm"
      :class="[
        isSelected(opt.value) ? 'font-semibold text-primary-700' : 'text-slate-600 hover:text-slate-800',
        saving ? 'cursor-not-allowed opacity-60' : '',
      ]"
    >
      <input
        type="radio"
        :name="`radio-${item.id}`"
        :value="opt.value"
        :checked="isSelected(opt.value)"
        :disabled="saving"
        class="h-4 w-4 border-slate-300 text-primary-600 focus:ring-primary-500"
        @change="onRadioChange(opt.value)"
      />
      <span class="flex-1">{{ opt.label }}</span>
      <span
        v-if="isSelected(opt.value)"
        class="inline-flex items-center gap-1 rounded-full bg-primary-50 px-2 py-0.5 text-[10px] font-semibold text-primary-700"
      >
        <Check class="h-3 w-3" />
        dipilih
      </span>
    </label>

    <p v-if="!hasMatchingOption && item.value" class="text-xs italic text-amber-600">
      Nilai saat ini "{{ item.value }}" tidak ada di daftar opsi.
    </p>
  </div>

  <!-- DROPDOWN / TIMEZONES — tetap mode edit -->
  <div v-else-if="['dropdown', 'timezones'].includes(inputType) && options.length">
    <button
      type="button"
      class="inline-flex w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-sm text-slate-700 transition hover:border-primary-300 hover:bg-primary-50/40"
      :disabled="saving"
      @click="emit('start-edit')"
    >
      <span class="flex min-w-0 items-center gap-2">
        <Check v-if="hasMatchingOption" class="h-3.5 w-3.5 shrink-0 text-emerald-600" />
        <span class="truncate">{{ selectedOptionLabel }}</span>
      </span>
      <Settings2 class="h-4 w-4 shrink-0 text-slate-400" />
    </button>

    <p v-if="!hasMatchingOption && item.value" class="mt-1 text-xs italic text-amber-600">
      Nilai "{{ item.value }}" tidak ada di daftar opsi.
    </p>
  </div>

  <!-- TEXTAREA -->
  <button
    v-else-if="inputType === 'textarea'"
    type="button"
    class="block w-full max-w-[350px] whitespace-pre-wrap wrap-break-word rounded-lg border border-transparent bg-transparent px-2 py-1 text-left text-sm leading-relaxed text-slate-700 transition hover:border-slate-200 hover:bg-slate-50"
    :disabled="saving"
    @click="emit('start-edit')"
  >
    {{ displayValue(item.value) }}
  </button>

  <!-- INPUT -->
  <button
    v-else-if="inputType === 'input'"
    type="button"
    class="block w-full max-w-[350px] truncate rounded-lg border border-transparent bg-transparent px-2 py-1 text-left text-sm text-slate-700 transition hover:border-slate-200 hover:bg-slate-50"
    :disabled="saving"
    @click="emit('start-edit')"
  >
    {{ displayValue(item.value) }}
  </button>

  <!-- FALLBACK -->
  <span v-else class="block max-w-[350px] whitespace-pre-wrap wrap-break-word text-sm leading-relaxed text-slate-700">
    {{ displayValue(item.value) }}
  </span>
</template>
