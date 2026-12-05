<script setup lang="ts">
import { computed } from 'vue'
import type { OrganizationSettingInputType } from '../types/organization-settings.types'
import type { SettingOption } from '../utils/setting-options'
import { normalizeForCompare } from '../utils/setting-value'

import BaseInput from '@/shared/components/ui/form/BaseInput.vue'
import BaseTextarea from '@/shared/components/ui/form/BaseTextarea.vue'
import BaseCheckbox from '@/shared/components/ui/form/BaseCheckbox.vue'
import BaseRadioGroup from '@/shared/components/ui/form/BaseRadioGroup.vue'
import BaseSelect from '@/shared/components/ui/form/BaseSelect.vue'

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

const radioOptions = computed(() => props.options.map((o) => ({ label: o.label, value: o.value })))
const selectOptions = computed(() => props.options.map((o) => ({ label: o.label, value: o.value })))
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

  <!-- DROPDOWN -->
  <BaseSelect
    v-else-if="type === 'dropdown'"
    :model-value="modelValue"
    :options="selectOptions"
    :disabled="disabled"
    clearable
    @update:model-value="(v) => update(v == null ? '' : String(v))"
  />

  <!-- TIMEZONES — searchable wajib karena ratusan opsi -->
  <BaseSelect
    v-else-if="type === 'timezones'"
    :model-value="modelValue"
    :options="selectOptions"
    :disabled="disabled"
    searchable
    search-placeholder="Cari zona waktu..."
    placeholder="— Pilih zona waktu —"
    @update:model-value="(v) => update(v == null ? '' : String(v))"
  />

  <!-- RADIO — BaseCheckbox variant="default" per opsi? Tidak, radio butuh native.
       Pakai native radio group yang di-style konsisten. -->
  <BaseRadioGroup
    v-else-if="type === 'radio' && options.length"
    :model-value="modelValue"
    :options="radioOptions"
    :disabled="disabled"
    variant="card"
    @update:model-value="(v) => update(String(v))"
  />

  <!-- INPUT default — BaseInput -->
  <BaseInput v-else :model-value="modelValue" :disabled="disabled" @update:model-value="update" />
</template>
