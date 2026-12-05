<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { Plus, RefreshCw } from 'lucide-vue-next'

import PageHeader from '@/shared/components/ui/primitives/PageHeader.vue'
import BaseButton from '@/shared/components/ui/primitives/BaseButton.vue'

import type { OrganizationSetting, OrganizationSettingInputType, OrganizationSettingScope } from '../types/organization-settings.types'

import { useOrganizationContext } from '../composables/useOrganizationContext'
import { useSettingsData } from '../composables/useSettingsData'
import { useSettingsUiState } from '../composables/useSettingsUiState'
import { useSettingsCrud } from '../composables/useSettingsCrud'
import { getErrorMessage } from '../utils/setting-error'
import { validateSettingName } from '../utils/setting-name'

import SettingsContextBanner from '../components/SettingsContextBanner.vue'
import SettingsFeedback from '../components/SettingsFeedback.vue'
import SettingsStatChips from '../components/SettingsStatChips.vue'
import SettingsToolbar from '../components/SettingsToolbar.vue'
import SettingsCategoryNav from '../components/SettingsCategoryNav.vue'
import SettingsTable from '../components/SettingsTable.vue'
import SettingCreateForm from '../components/SettingCreateForm.vue'
import SettingsScopeLegend from '../components/SettingsScopeLegend.vue'

const ctx = useOrganizationContext()
const data = useSettingsData()
const ui = useSettingsUiState()

const selectedScope = ref<OrganizationSettingScope>('organization')
const searchQuery = ref('')
const activeType = ref('')

const crud = useSettingsCrud({
  organizationId: ctx.organizationId,
  unitId: ctx.unitId,
  scope: selectedScope,
  onError: ui.setError,
  onSuccess: ui.setSuccess,
  onReload: data.load,
  onCancelEdit: ui.cancelEdit,
})

/* Create form */
interface CreateFormModel {
  name: string
  label: string
  value: string
  type: string
  input_type: OrganizationSettingInputType
}

const form = reactive<CreateFormModel>({
  name: '',
  label: '',
  value: '',
  type: 'general',
  input_type: 'input',
})

function resetCreateForm(): void {
  form.name = ''
  form.label = ''
  form.value = ''
  form.type = activeType.value
  form.input_type = 'input'
}

function openCreateForm(): void {
  ui.cancelEdit()
  resetCreateForm()
  ui.showCreateForm.value = true
}

function closeCreateForm(): void {
  ui.showCreateForm.value = false
  resetCreateForm()
}

async function submitCreate(): Promise<void> {
  const name = form.name.trim()
  const nameError = validateSettingName(name)
  if (nameError) return ui.setError(nameError)
  if (data.settings.value.some((i) => i.name === name)) {
    return ui.setError(`Setting "${name}" sudah tersedia.`)
  }

  const ok = await crud.createSetting({
    name,
    value: form.input_type === 'checkbox' ? form.value === '1' : form.value,
    scope: selectedScope.value,
    label: form.label.trim() || name,
    type: form.type.trim(),
    input_type: form.input_type,
  })

  if (!ok) return

  const createdType = form.type.trim()
  ui.showCreateForm.value = false
  resetCreateForm()
  if (data.typeOptions.value.includes(createdType)) {
    activeType.value = createdType
  }
}

/* Visible count */
const visibleCount = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return data.settings.value.filter((item) => {
    const type = item.type?.trim()
    if (type !== activeType.value) return false
    if (!q) return true
    return item.name.toLowerCase().includes(q) || (item.label ?? '').toLowerCase().includes(q)
  }).length
})

/* Handlers */
function handleSaveInline(item: OrganizationSetting, raw: string): void {
  void crud.saveInline(item, raw, false)
}

function handleQuickSave(item: OrganizationSetting, value: string): void {
  void crud.saveInline(item, value, true)
}

function handleUpload(item: OrganizationSetting, file: File): void {
  void crud.uploadFile(item, file)
}
function handleDelete(item: OrganizationSetting): void {
  void crud.removeOverride(item)
}
function changeScope(): void {
  ui.cancelEdit()
  ui.errorMessage.value = ''
  ui.successMessage.value = ''
}

/* Watchers */
watch(data.typeOptions, (types) => {
  if (!types.length) return (activeType.value = '')
  if (!types.includes(activeType.value)) activeType.value = types[0] ?? ''
})

watch([ctx.organizationId, ctx.unitId], () => {
  ui.cancelEdit()
  ui.errorMessage.value = ''
  void data.load()
})

onMounted(async () => {
  try {
    await ctx.ensureInitialized()
    await data.load()
  } catch (error) {
    ui.setError(getErrorMessage(error))
  }
})
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      title="Organization Settings"
      subtitle="Pusat konfigurasi dan pengelolaan pengaturan organisasi."
      :breadcrumbs="[{ label: 'Core' }, { label: 'Organization', to: '/core/organizations' }, { label: 'Settings' }]"
    >
      <template #actions>
        <BaseButton variant="secondary" :disabled="data.loading.value" @click="data.load">
          <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': data.loading.value }" />
          <span class="hidden sm:inline">Refresh</span>
        </BaseButton>
        <BaseButton @click="openCreateForm">
          <Plus class="h-4 w-4" />
          <span class="hidden sm:inline">Setting Baru</span>
          <span class="sm:hidden">Baru</span>
        </BaseButton>
      </template>
    </PageHeader>

    <SettingsContextBanner
      :organization-id="ctx.organizationId.value"
      :organization-name="ctx.organizationName.value"
      :unit-name="ctx.unitName.value"
    />

    <SettingsFeedback
      :error="ui.errorMessage.value"
      :success="ui.successMessage.value"
      @dismiss-error="ui.errorMessage.value = ''"
      @dismiss-success="ui.successMessage.value = ''"
    />

    <!-- Layout: 1 kolom mobile, 2 kolom desktop -->
    <div class="grid gap-5 lg:grid-cols-[220px_1fr]">
      <!-- Sidebar (desktop) / dropdown (mobile) -->
      <aside class="space-y-4">
        <div class="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
          <SettingsCategoryNav
            v-model:active-type="activeType"
            :type-options="data.typeOptions.value"
            :counts="data.settingCountByType.value"
          />
        </div>

        <div class="hidden rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:block">
          <SettingsScopeLegend />
        </div>
      </aside>

      <!-- Konten utama -->
      <div class="min-w-0 space-y-4">
        <!-- Legend mobile (collapsible) -->
        <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:hidden">
          <SettingsScopeLegend />
        </div>

        <!-- Stat chips -->
        <SettingsStatChips
          :total="data.settings.value.length"
          :categories="data.typeOptions.value.length"
          :scope-kind="selectedScope === 'unit' ? 'Unit' : 'Organization'"
          :scope-label="selectedScope === 'unit' ? ctx.unitName.value : ctx.organizationName.value"
        />

        <!-- Toolbar + tabel satu kartu -->
        <section class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div class="border-b border-slate-100 p-4">
            <SettingsToolbar
              v-model:search="searchQuery"
              v-model:scope="selectedScope"
              :unit-available="ctx.unitId.value > 0"
              @change-scope="changeScope"
            />
          </div>

          <SettingsTable
            :items="data.settings.value"
            :loading="data.loading.value"
            :active-type="activeType"
            :active-type-label="activeType"
            :search-query="searchQuery"
            :editing-name="ui.editingName.value"
            :edit-value="ui.editValue.value"
            :saving-name="crud.savingName.value"
            :uploading-name="crud.uploadingName.value"
            :deleting-name="crud.deletingName.value"
            :selected-scope="selectedScope"
            :organization-id="ctx.organizationId.value"
            :unit-id="ctx.unitId.value"
            @start-edit="(name, val) => ui.startEdit(name, val)"
            @cancel-edit="ui.cancelEdit"
            @save-inline="handleSaveInline"
            @quick-save="handleQuickSave"
            @upload="handleUpload"
            @delete="handleDelete"
            @update:edit-value="ui.editValue.value = $event"
            @create="openCreateForm"
          />
        </section>

        <p class="text-[11px] text-slate-400">
          Menampilkan {{ visibleCount }} pengaturan pada kategori
          <strong class="text-slate-600">{{ activeType || '—' }}</strong>
          .
        </p>
      </div>
    </div>

    <!-- Drawer create (Teleport + animasi di dalam komponen) -->
    <SettingCreateForm
      v-if="ui.showCreateForm.value"
      v-model:form="form"
      :creating="crud.creating.value"
      :scope="selectedScope"
      :active-type="activeType"
      @close="closeCreateForm"
      @submit="submitCreate"
    />
  </div>
</template>
