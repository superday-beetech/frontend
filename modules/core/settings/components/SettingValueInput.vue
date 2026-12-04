<script setup lang="ts">
import { computed } from 'vue'
import type { OrganizationSettingInputType } from '../types/organization-settings.types'
import type { SettingOption } from '../utils/setting-options'
import { normalizeForCompare } from '../utils/setting-value'

import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseTextarea from '@/shared/components/ui/form/BaseTextarea.vue'
import BaseCheckbox from '@/shared/components/ui/form/BaseCheckbox.vue'

const props = defineProps<{
  type: OrganizationSettingInputType
  modelValue: string
  options: SettingOption[]
  disabled?: boolean
}>()

const emit = defineEmits<{ (e: 'update:modelValue', v: string): void }>()

const current = computed(() => normalizeForCompare(props.modelValue))

function isSelected(value: string): boolean {
  return normalizeForCompare(value) === current.value
}

function update(v: string): void {
  emit('update:modelValue', v)
}
</script>

<template>
  <!-- CHECKBOX — pakai BaseCheckbox, bukan toggle manual -->
  <BaseCheckbox
    v-if="type === 'checkbox'"
    :model-value="modelValue"
    true-value="1"
    false-value="0"
    :label="modelValue === '1' ? 'Aktif' : 'Nonaktif'"
    :disabled="disabled"
    variant="default"
    @update:model-value="(v) => update(String(v))"
  />

  <!-- TEXTAREA — BaseTextarea dengan auto-resize -->
  <BaseTextarea
    v-else-if="type === 'textarea'"
    :model-value="modelValue"
    :rows="3"
    :disabled="disabled"
    auto-resize
    @update:model-value="update"
  />

  <!-- DROPDOWN / TIMEZONES — native select (BaseSelect belum ada, pakai native dulu) -->
  <select
    v-else-if="(type === 'dropdown' || type === 'timezones') && options.length"
    :value="modelValue"
    :disabled="disabled"
    class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition-colors focus:border-primary-500 focus:ring-3 focus:ring-primary-500/20 disabled:bg-slate-100 disabled:text-slate-500"
    @change="update(($event.target as HTMLSelectElement).value)"
  >
    <option value="">— Pilih nilai —</option>
    <option v-for="o in options" :key="o.value" :value="o.value">
      {{ o.label }}
    </option>
  </select>

  <!-- RADIO — BaseCheckbox variant="default" per opsi? Tidak, radio butuh native.
       Pakai native radio group yang di-style konsisten. -->
  <div v-else-if="type === 'radio' && options.length" class="space-y-2 rounded-lg border border-slate-200 bg-white p-3">
    <label
      v-for="o in options"
      :key="o.value"
      class="flex cursor-pointer items-center gap-2 text-sm"
      :class="isSelected(o.value) ? 'font-semibold text-primary-700' : 'text-slate-700'"
    >
      <input
        type="radio"
        :value="o.value"
        :checked="isSelected(o.value)"
        :disabled="disabled"
        class="h-4 w-4 border-slate-300 text-primary-600 focus:ring-primary-500"
        @change="update(o.value)"
      />
      {{ o.label }}
    </label>
  </div>

  <!-- INPUT default — BaseInput -->
  <BaseInput v-else :model-value="modelValue" :disabled="disabled" @update:model-value="update" />
</template>
