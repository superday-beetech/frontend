<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import {
  Building2,
  Check,
  CircleHelp,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Settings2,
  Trash2,
} from 'lucide-vue-next'

import PageHeader from '@/shared/components/ui/primitives/PageHeader.vue'
import BaseButton from '@/shared/components/ui/primitives/BaseButton.vue'
import { useOrganizationStore } from '@/modules/auth/stores/organization.store'

import { organizationSettingsApi } from '../api/organization-settings.api'
import type {
  OrganizationSetting,
  OrganizationSettingInputType,
  OrganizationSettingScope,
} from '../types/organization-settings.types'

const organizationStore = useOrganizationStore()

const settings = ref<OrganizationSetting[]>([])
const selected = ref<OrganizationSetting | null>(null)

const loading = ref(false)
const saving = ref(false)
const deleting = ref(false)

const errorMessage = ref('')
const successMessage = ref('')
const searchQuery = ref('')
const selectedType = ref('')

const form = reactive({
  name: '',
  label: '',
  value: '',
  type: 'general',
  input_type: 'input' as OrganizationSettingInputType,
})

const selectedScope = ref<OrganizationSettingScope>('organization')

const organizationId = computed(() => Number(organizationStore.activeOrganization?.id ?? 0))
const activeUnit = computed(() => organizationStore.activeUnit)
const unitId = computed(() => Number(activeUnit.value?.id ?? 0))
const isCreating = computed(() => selected.value === null)

const typeOptions = computed(() =>
  [...new Set(settings.value.map((item) => item.type).filter(Boolean))].sort()
)

const visibleSettings = computed(() => {
  const query = searchQuery.value.trim().toLowerCase()

  return settings.value.filter((item) => {
    const matchesQuery =
      !query ||
      item.name.toLowerCase().includes(query) ||
      (item.label ?? '').toLowerCase().includes(query)

    const matchesType = !selectedType.value || item.type === selectedType.value

    return matchesQuery && matchesType
  })
})

const parsedOptions = computed(() => {
  if (!selected.value?.options) return []

  return selected.value.options
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const separator = line.indexOf('|')

      if (separator < 0) {
        return { value: line, label: line }
      }

      return {
        value: line.slice(0, separator).trim(),
        label: line.slice(separator + 1).trim(),
      }
    })
})

const canDeleteOverride = computed(() => {
  if (!selected.value) return false

  if (selectedScope.value === 'unit') {
    return unitId.value > 0 && selected.value.unit_id === unitId.value
  }

  return selected.value.organization_id === organizationId.value && selected.value.unit_id === null
})

const sourceLabel = (item: OrganizationSetting): string => {
  if (item.organization_id === null) return 'Global'
  if (item.unit_id !== null) return 'Unit'
  return 'Organization'
}

const sourceClass = (item: OrganizationSetting): string => {
  const source = sourceLabel(item)

  if (source === 'Unit') return 'bg-violet-50 text-violet-700'
  if (source === 'Organization') return 'bg-blue-50 text-blue-700'
  return 'bg-slate-100 text-slate-600'
}

function getError(error: unknown): string {
  const e = error as {
    response?: { data?: { message?: string } }
    message?: string
  }

  return e.response?.data?.message ?? e.message ?? 'Terjadi kesalahan.'
}

function resetMessages(): void {
  errorMessage.value = ''
  successMessage.value = ''
}

function valueAsText(value: string | null): string {
  return value ?? ''
}

async function loadSettings(): Promise<void> {
  if (!organizationId.value) {
    settings.value = []
    selected.value = null
    return
  }

  loading.value = true
  errorMessage.value = ''

  try {
    const result = await organizationSettingsApi.index(selectedType.value || undefined)
    settings.value = Array.isArray(result.settings) ? result.settings : []

    if (selected.value) {
      const refreshed = settings.value.find((item) => item.name === selected.value?.name)
      if (refreshed) {
        selected.value = refreshed
        form.value = valueAsText(refreshed.value)
      } else {
        selected.value = null
      }
    }
  } catch (error) {
    errorMessage.value = getError(error)
  } finally {
    loading.value = false
  }
}

function selectSetting(item: OrganizationSetting): void {
  resetMessages()
  selected.value = item
  form.name = item.name
  form.label = item.label
  form.value = valueAsText(item.value)
  form.type = item.type || 'general'
  form.input_type = item.input_type || 'input'
}

function startCreate(): void {
  resetMessages()
  selected.value = null
  form.name = ''
  form.label = ''
  form.value = ''
  form.type = selectedType.value || 'general'
  form.input_type = 'input'
}

function normalizeValue(): string | boolean {
  if (form.input_type === 'checkbox') {
    return form.value === '1' || form.value === 'true'
  }

  return form.value
}

async function saveSetting(): Promise<void> {
  resetMessages()

  if (!organizationId.value) {
    errorMessage.value = 'Pilih organisasi aktif terlebih dahulu.'
    return
  }

  if (selectedScope.value === 'unit' && !unitId.value) {
    errorMessage.value = 'Pilih unit aktif terlebih dahulu.'
    return
  }

  if (!form.name.trim()) {
    errorMessage.value = 'Nama setting wajib diisi.'
    return
  }

  if (isCreating.value && !/^[a-zA-Z0-9_.-]{1,128}$/.test(form.name.trim())) {
    errorMessage.value = 'Nama setting hanya boleh berisi huruf, angka, titik, garis bawah, dan tanda hubung.'
    return
  }

  saving.value = true

  try {
    const payload: {
      name: string
      value: string | boolean
      scope: OrganizationSettingScope
      label?: string
      type?: string
      input_type?: OrganizationSettingInputType
    } = {
      name: form.name.trim(),
      value: normalizeValue(),
      scope: selectedScope.value,
    }

    if (isCreating.value) {
      payload.label = form.label.trim() || form.name.trim()
      payload.type = form.type.trim() || 'general'
      payload.input_type = form.input_type
    }

    await organizationSettingsApi.save(payload)

    successMessage.value = 'Pengaturan berhasil disimpan.'
    await loadSettings()

    const saved = settings.value.find((item) => item.name === form.name.trim())
    if (saved) selectSetting(saved)
  } catch (error) {
    errorMessage.value = getError(error)
  } finally {
    saving.value = false
  }
}

async function deleteOverride(): Promise<void> {
  if (!selected.value || !canDeleteOverride.value) return

  const scopeLabel = selectedScope.value === 'unit' ? 'unit aktif' : 'organisasi aktif'
  const confirmed = window.confirm(
    `Hapus override "${selected.value.name}" pada ${scopeLabel}? Nilai akan kembali mengikuti fallback scope.`
  )

  if (!confirmed) return

  resetMessages()
  deleting.value = true

  try {
    await organizationSettingsApi.deleteSetting({
      name: selected.value.name,
      scope: selectedScope.value,
    })

    successMessage.value = 'Override berhasil dihapus. Nilai akan mengikuti scope sebelumnya.'
    selected.value = null
    startCreate()
    await loadSettings()
  } catch (error) {
    errorMessage.value = getError(error)
  } finally {
    deleting.value = false
  }
}

function formatScopeDescription(item: OrganizationSetting): string {
  if (item.unit_id !== null) return 'Nilai khusus unit aktif'
  if (item.organization_id !== null) return 'Nilai khusus organisasi'
  return 'Nilai bawaan global'
}

watch([organizationId, unitId], async () => {
  selected.value = null
  await loadSettings()
})

watch(selectedType, async () => {
  selected.value = null
  await loadSettings()
})

watch(selectedScope, () => {
  resetMessages()
})

onMounted(async () => {
  try {
    if (!organizationStore.initialized) {
      await organizationStore.initialize()
    }

    await loadSettings()
  } catch (error) {
    errorMessage.value = getError(error)
  }
})
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      title="Organization Settings"
      subtitle="Kelola pengaturan global yang dioverride pada tingkat organisasi atau unit."
      :breadcrumbs="[
        { label: 'Core' },
        { label: 'Organization', to: '/core/organizations' },
        { label: 'Settings' },
      ]"
    >
      <template #actions>
        <BaseButton variant="secondary" @click="loadSettings">
          <RefreshCw class="h-4 w-4" />
          Refresh
        </BaseButton>
        <BaseButton @click="startCreate">
          <Plus class="h-4 w-4" />
          Setting Baru
        </BaseButton>
      </template>
    </PageHeader>

    <div
      v-if="!organizationId"
      class="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800"
    >
      Pilih organisasi aktif terlebih dahulu untuk mengelola pengaturan.
    </div>

    <div
      v-else
      class="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm"
    >
      <Building2 class="h-5 w-5 text-slate-500" />
      <div class="min-w-0">
        <p class="text-xs text-slate-500">Organisasi aktif</p>
        <p class="truncate text-sm font-semibold text-slate-800">
          {{ organizationStore.activeOrganization?.name ?? 'Organisasi aktif' }}
        </p>
      </div>
      <div class="ml-auto text-right">
        <p class="text-xs text-slate-500">Unit aktif</p>
        <p class="text-sm font-medium text-slate-700">
          {{ activeUnit?.name ?? 'Tidak ada unit dipilih' }}
        </p>
      </div>
    </div>

    <div
      v-if="errorMessage"
      role="alert"
      class="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"
    >
      {{ errorMessage }}
    </div>

    <div
      v-if="successMessage"
      role="status"
      class="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700"
    >
      {{ successMessage }}
    </div>

    <div class="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(340px,0.85fr)]">
      <section class="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div class="space-y-3 border-b border-slate-100 p-4">
          <div class="flex items-center justify-between gap-3">
            <div>
              <h2 class="text-sm font-semibold text-slate-800">Daftar Pengaturan</h2>
              <p class="text-xs text-slate-500">Menampilkan nilai efektif berdasarkan prioritas scope.</p>
            </div>
            <span class="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
              {{ visibleSettings.length }}
            </span>
          </div>

          <div class="grid gap-2 sm:grid-cols-[minmax(0,1fr)_160px]">
            <label class="relative block">
              <Search class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                v-model="searchQuery"
                type="search"
                placeholder="Cari nama atau label setting..."
                class="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-primary-500"
              />
            </label>

            <select
              v-model="selectedType"
              class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-primary-500"
            >
              <option value="">Semua kategori</option>
              <option v-for="type in typeOptions" :key="type" :value="type">{{ type }}</option>
            </select>
          </div>
        </div>

        <div v-if="loading" class="p-10 text-center text-sm text-slate-500">
          Memuat pengaturan organisasi...
        </div>

        <div v-else-if="visibleSettings.length === 0" class="p-10 text-center">
          <Settings2 class="mx-auto mb-2 h-8 w-8 text-slate-300" />
          <p class="text-sm font-medium text-slate-700">Pengaturan tidak ditemukan</p>
          <p class="mt-1 text-xs text-slate-500">Coba ubah pencarian atau buat setting baru.</p>
        </div>

        <div v-else class="max-h-[680px] divide-y divide-slate-100 overflow-y-auto">
          <button
            v-for="item in visibleSettings"
            :key="item.id"
            type="button"
            class="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50"
            :class="selected?.name === item.name ? 'bg-primary-50/70' : ''"
            @click="selectSetting(item)"
          >
            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-2">
                <span class="truncate text-sm font-semibold text-slate-800">
                  {{ item.label || item.name }}
                </span>
                <span class="rounded-full px-2 py-0.5 text-[10px] font-semibold" :class="sourceClass(item)">
                  {{ sourceLabel(item) }}
                </span>
              </div>
              <p class="mt-0.5 truncate font-mono text-xs text-slate-500">{{ item.name }}</p>
              <p class="mt-1 truncate text-xs text-slate-500">{{ formatScopeDescription(item) }}</p>
            </div>
            <span class="max-w-[120px] truncate text-right text-xs text-slate-500">
              {{ item.value === null || item.value === '' ? '(kosong)' : item.value }}
            </span>
          </button>
        </div>
      </section>

      <section class="h-fit overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div class="flex items-start gap-3 border-b border-slate-100 p-4">
          <div class="rounded-lg bg-primary-50 p-2 text-primary-700">
            <Settings2 class="h-5 w-5" />
          </div>
          <div class="min-w-0">
            <h2 class="text-sm font-semibold text-slate-800">
              {{ isCreating ? 'Buat Pengaturan' : 'Edit Pengaturan' }}
            </h2>
            <p class="mt-0.5 text-xs text-slate-500">
              Simpan nilai pada scope yang dipilih. Scope lain tidak akan tertimpa.
            </p>
          </div>
        </div>

        <form class="space-y-4 p-4" @submit.prevent="saveSetting">
          <div>
            <label class="mb-1 block text-xs font-medium text-slate-600">Scope penyimpanan</label>
            <select
              v-model="selectedScope"
              class="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-primary-500"
            >
              <option value="organization">Organization</option>
              <option value="unit" :disabled="!unitId">Unit aktif</option>
            </select>
            <p class="mt-1 text-xs text-slate-500">
              {{ selectedScope === 'unit' ? 'Override hanya berlaku untuk unit aktif.' : 'Override berlaku untuk seluruh organisasi.' }}
            </p>
          </div>

          <div>
            <label class="mb-1 block text-xs font-medium text-slate-600">Nama setting</label>
            <input
              v-model="form.name"
              :readonly="!isCreating"
              required
              maxlength="128"
              placeholder="contoh: pos.tax"
              class="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-primary-500 read-only:bg-slate-50 read-only:text-slate-500"
            />
          </div>

          <template v-if="isCreating">
            <div>
              <label class="mb-1 block text-xs font-medium text-slate-600">Label</label>
              <input
                v-model="form.label"
                maxlength="128"
                placeholder="Nama pengaturan"
                class="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-primary-500"
              />
            </div>

            <div class="grid gap-3 sm:grid-cols-2">
              <label class="block">
                <span class="mb-1 block text-xs font-medium text-slate-600">Kategori</span>
                <input
                  v-model="form.type"
                  maxlength="255"
                  class="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-primary-500"
                />
              </label>
              <label class="block">
                <span class="mb-1 block text-xs font-medium text-slate-600">Jenis input</span>
                <select
                  v-model="form.input_type"
                  class="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-primary-500"
                >
                  <option value="input">Input</option>
                  <option value="textarea">Textarea</option>
                  <option value="checkbox">Checkbox</option>
                  <option value="dropdown">Dropdown</option>
                  <option value="radio">Radio</option>
                  <option value="timezones">Timezones</option>
                  <option value="file">File (path)</option>
                </select>
              </label>
            </div>
          </template>

          <div>
            <div class="mb-1 flex items-center justify-between gap-2">
              <label class="text-xs font-medium text-slate-600">Nilai pengaturan</label>
              <span v-if="selected" class="text-[10px] text-slate-400">{{ selected.input_type }}</span>
            </div>

            <textarea
              v-if="form.input_type === 'textarea'"
              v-model="form.value"
              rows="5"
              class="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-primary-500"
            />

            <label
              v-else-if="form.input_type === 'checkbox'"
              class="flex items-center gap-3 rounded-lg border border-slate-200 p-3"
            >
              <input
                :checked="form.value === '1' || form.value === 'true'"
                type="checkbox"
                class="h-4 w-4 rounded border-slate-300 text-primary-600"
                @change="form.value = ($event.target as HTMLInputElement).checked ? '1' : '0'"
              />
              <span class="text-sm text-slate-700">Aktifkan pengaturan ini</span>
            </label>

            <select
              v-else-if="['dropdown', 'radio', 'timezones'].includes(form.input_type) && parsedOptions.length"
              v-model="form.value"
              class="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-primary-500"
            >
              <option value="">Pilih nilai</option>
              <option v-for="option in parsedOptions" :key="option.value" :value="option.value">
                {{ option.label }}
              </option>
            </select>

            <input
              v-else
              v-model="form.value"
              type="text"
              class="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-primary-500"
              placeholder="Masukkan nilai pengaturan"
            />

            <p v-if="selected?.help_text" class="mt-1.5 flex items-start gap-1 text-xs text-slate-500">
              <CircleHelp class="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {{ selected.help_text }}
            </p>
            <p v-if="selected" class="mt-1 text-[11px] text-slate-400">
              Nilai efektif saat ini berasal dari: {{ sourceLabel(selected) }}.
            </p>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
            <BaseButton
              v-if="canDeleteOverride"
              type="button"
              variant="danger"
              :loading="deleting"
              @click="deleteOverride"
            >
              <Trash2 class="h-4 w-4" />
              Hapus Override
            </BaseButton>
            <span v-else class="text-xs text-slate-400">
              <template v-if="selected">Tidak ada override pada scope ini.</template>
              <template v-else>Pengaturan baru akan dibuat pada scope ini.</template>
            </span>

            <div class="ml-auto flex gap-2">
              <BaseButton type="button" variant="secondary" @click="startCreate">
                <RotateCcw class="h-4 w-4" />
                Reset
              </BaseButton>
              <BaseButton type="submit" :loading="saving" :disabled="!organizationId || (selectedScope === 'unit' && !unitId)">
                <Save class="h-4 w-4" />
                Simpan
              </BaseButton>
            </div>
          </div>
        </form>
      </section>
    </div>

    <div class="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
      <span class="font-semibold text-slate-700">Prioritas nilai efektif:</span>
      <span class="flex items-center gap-1.5"><Check class="h-3.5 w-3.5 text-violet-600" /> Unit</span>
      <span class="flex items-center gap-1.5"><Check class="h-3.5 w-3.5 text-blue-600" /> Organization</span>
      <span class="flex items-center gap-1.5"><Check class="h-3.5 w-3.5 text-slate-500" /> Global</span>
    </div>
  </div>
</template>
