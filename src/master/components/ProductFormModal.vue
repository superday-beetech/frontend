<script setup lang="ts">
/**
 * ProductFormModal — shell orchestration.
 * Business logic tetap berada di useProductForm.
 */
import { computed, onMounted, ref, toRef, watch } from 'vue'
import { Package, Save, X } from 'lucide-vue-next'

import { useToast } from '@/shared/composables/useToast'
import { useCurrencyInput } from '@/shared/composables/useCurrencyInput'
import { useMasterOptions } from '../composables/useMasterOptions.ts'
import { useProductForm } from './composables/useProductForm.ts'
import type { InfoRow, PharmacyForm, UnitConversionRow } from './composables/useProductForm.ts'
import { INFO_TYPE_OPTIONS, STATUS_OPTIONS } from './constants/product.ts'

import type { Product, ProductPayload } from '../services/productService.ts'

import ProductCoreTab from './product-form/ProductCoreTab.vue'
import ProductAttributesTab from './product-form/ProductAttributesTab.vue'

type ProductTab = 'product' | 'attributes'

const props = defineProps<{
  product?: Product | null
}>()

const emit = defineEmits<{
  select: [value: Product]
  close: []
}>()

const tabs = [
  { key: 'product', label: 'Produk', icon: Package },
  { key: 'attributes', label: 'Atribut Farmasi', icon: Package },
] as const satisfies ReadonlyArray<{
  key: ProductTab
  label: string
  icon: typeof Package
}>

const toast = useToast()

const {
  categoryOptions,
  unitOptions,
  dosageFormOptions,
  loading: loadingOptions,
  loaded: optionsLoaded,
  load: loadMasterOptions,
} = useMasterOptions()

const productRef = toRef(props, 'product')

// ── Currency inputs ──────────────────────────────────────────────
const purchasePrice = ref<number | string>(0)
const sellingPrice = ref<number | string>(0)

const purchasePriceInput = useCurrencyInput(purchasePrice)
const sellingPriceInput = useCurrencyInput(sellingPrice)

// ── Product form composable ──────────────────────────────────────
const productForm = useProductForm({
  product: productRef,
  dosageFormOptions,
  onError: (message) => toast.error(message),
  onSuccess: (message) => toast.success(message),
  onWarning: (message) => toast.warning(message),
})

const {
  activeTab,
  saving,
  form,
  pharmacyForm,
  unitConversions,
  productInfos,
  sku,
  images,
  selectedDosageFormId,
  onDosageFormChange,
  reset,
  save,
  loadAttributes,
  skuMode,
  setSkuMode,
} = productForm

const isEditing = computed(() => Boolean(props.product?.id))

const isBusy = computed(() => saving.value || loadingOptions.value)

const canSave = computed(() => optionsLoaded.value && !isBusy.value)

// ── Price synchronization ────────────────────────────────────────
function getBaseSellingPrice(product?: Product | null): number {
  if (!product) return 0

  const matchingPrice = product.prices?.find(
    (price) =>
      Number(price.unit_id) === Number(product.unit_id) &&
      price.customer_type == null &&
      Number(price.min_qty) === 1 &&
      Number(price.is_active ?? 1) === 1
  )

  return Number(matchingPrice?.price ?? product.selling_price ?? 0)
}

watch(purchasePrice, (value) => {
  const nextValue = Number(value) || 0

  if (form.value.purchase_price !== nextValue) {
    form.value.purchase_price = nextValue
  }
})

watch(sellingPrice, (value) => {
  const nextValue = Number(value) || 0

  if (form.value.selling_price !== nextValue) {
    form.value.selling_price = nextValue
  }
})

// ── Reset when the selected product changes ─────────────────────
watch(
  () => props.product,
  (product) => {
    reset(product)
    purchasePrice.value = Number(product?.purchase_price ?? 0)
    sellingPrice.value = getBaseSellingPrice(product)
  },
  { immediate: true }
)

// ── Typed child event handlers ───────────────────────────────────
function updateForm(value: ProductPayload): void {
  if (value.sku !== form.value.sku) {
    sku.setManual(value.sku)
  }

  form.value = value
}

function updatePharmacyForm(value: PharmacyForm): void {
  pharmacyForm.value = value
}

function updateUnitConversions(rows: UnitConversionRow[]): void {
  unitConversions.value = rows
}

function updateProductInfos(rows: InfoRow[]): void {
  productInfos.value = rows
}

// ── Unit conversions ────────────────────────────────────────────
function addUnitConversion(): void {
  unitConversions.value.push({
    unit_id: null,
    qty: null,
    selling_price: null,
    is_purchase_unit: 0,
    is_sale_unit: 1,
  })
}

function removeUnitConversion(index: number): void {
  if (index < 0 || index >= unitConversions.value.length) return

  unitConversions.value.splice(index, 1)
}

// ── Product information ─────────────────────────────────────────
function addProductInfo(): void {
  productInfos.value.push({
    group: 'indication',
    title: '',
    content: '',
  })
}

function removeProductInfo(index: number): void {
  if (index < 0 || index >= productInfos.value.length) return

  productInfos.value.splice(index, 1)
}

// ── Currency input handlers ─────────────────────────────────────
function updatePurchasePrice(value: string): void {
  purchasePriceInput.update(value)
}

function updateSellingPrice(value: string): void {
  sellingPriceInput.update(value)
}

// ── SKU action ──────────────────────────────────────────────────
async function generateSkuManual(): Promise<void> {
  if (isEditing.value || saving.value || sku.generating.value) return

  if (!form.value.category_id) {
    toast.warning('Silakan pilih kategori terlebih dahulu.')
    activeTab.value = 'product'
    return
  }

  const result = await sku.generate(Number(form.value.category_id), pharmacyForm.value.dosage_form.trim())

  if (result) {
    toast.success('SKU berhasil dibuat.')
  }
}

// ── Save action ─────────────────────────────────────────────────
async function handleSave(): Promise<void> {
  if (saving.value) return

  if (!optionsLoaded.value) {
    toast.warning('Data opsi belum berhasil dimuat.')
    return
  }

  const saved = await save()

  if (!saved) return

  emit('select', saved)
  emit('close')
}

// ── Initial data loading ────────────────────────────────────────
onMounted(async () => {
  await loadMasterOptions()
  await loadAttributes()
})
</script>

<template>
  <div class="w-full">
    <nav class="mb-6 flex gap-1 border-b border-slate-200 dark:border-slate-800" role="tablist" aria-label="Form produk">
      <button
        v-for="tab in tabs"
        :key="tab.key"
        type="button"
        role="tab"
        :aria-selected="activeTab === tab.key"
        :aria-controls="`product-form-panel-${tab.key}`"
        class="-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2"
        :class="
          activeTab === tab.key
            ? 'border-primary-600 text-primary-700 dark:text-primary-400'
            : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
        "
        @click="activeTab = tab.key"
      >
        <component :is="tab.icon" class="h-4 w-4" aria-hidden="true" />
        {{ tab.label }}
      </button>
    </nav>

    <form class="space-y-6" novalidate @submit.prevent="handleSave">
      <section v-show="activeTab === 'product'" id="product-form-panel-product" role="tabpanel" aria-label="Informasi produk">
        <ProductCoreTab
          :form="form"
          :category-options="categoryOptions"
          :unit-options="unitOptions"
          :status-options="STATUS_OPTIONS"
          :saving="saving"
          :loading-options="loadingOptions"
          :generating-sku="sku.generating.value"
          :is-editing="isEditing"
          :sku-mode="skuMode"
          :purchase-price-formatted="purchasePriceInput.formattedValue.value"
          :selling-price-formatted="sellingPriceInput.formattedValue.value"
          @update:form="updateForm"
          @update:sku-mode="setSkuMode"
          @update:purchase-price="updatePurchasePrice"
          @update:selling-price="updateSellingPrice"
          @generate-sku="generateSkuManual"
        />
      </section>

      <section v-show="activeTab === 'attributes'" id="product-form-panel-attributes" role="tabpanel" aria-label="Atribut farmasi">
        <ProductAttributesTab
          :pharmacy-form="pharmacyForm"
          :unit-conversions="unitConversions"
          :product-infos="productInfos"
          :images="images.images.value"
          :image-uploading="images.uploading.value"
          :dosage-form-options="dosageFormOptions"
          :unit-options="unitOptions"
          :info-type-options="INFO_TYPE_OPTIONS"
          :selected-dosage-form-id="selectedDosageFormId"
          :saving="saving"
          :loading-options="loadingOptions"
          @update:pharmacy-form="updatePharmacyForm"
          @update:unit-conversions="updateUnitConversions"
          @update:product-infos="updateProductInfos"
          @dosage-form-change="onDosageFormChange"
          @add-unit-conversion="addUnitConversion"
          @remove-unit-conversion="removeUnitConversion"
          @add-product-info="addProductInfo"
          @remove-product-info="removeProductInfo"
          @add-image="images.add"
          @remove-image="images.remove"
          @set-primary-image="images.setPrimary"
        />
      </section>

      <footer
        class="relative bottom-0 z-10 -mx-6 -mb-6 mt-6 flex flex-col-reverse items-stretch justify-between gap-4 border-t border-slate-200 bg-white/95 px-6 py-4 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 sm:flex-row sm:items-center"
      >
        <p class="text-center text-sm text-slate-500 sm:text-left">
          <template v-if="activeTab === 'product'">
            Field bertanda
            <span class="font-semibold text-rose-600">*</span>
            wajib diisi.
          </template>
          <template v-else>Atribut farmasi, satuan, dan informasi tambahan.</template>
        </p>

        <div class="flex w-full gap-2 sm:w-auto">
          <button
            type="button"
            class="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 sm:flex-none"
            :disabled="isBusy"
            @click="emit('close')"
          >
            <X class="h-4 w-4" aria-hidden="true" />
            Batal
          </button>

          <button
            type="submit"
            class="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-primary-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none"
            :disabled="!canSave"
          >
            <span v-if="saving" class="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent" aria-hidden="true" />
            <Save v-else class="h-4 w-4" aria-hidden="true" />
            {{ saving ? 'Menyimpan...' : 'Simpan' }}
          </button>
        </div>
      </footer>
    </form>
  </div>
</template>
