import { computed, ref, type ComputedRef, type Ref } from 'vue'
import { salesService } from '../services/salesService'
import { v4 as uuidv4 } from 'uuid'
import type {
  PosCartItem,
  PosAdditionalCharge,
  Sale,
  SaleItem,
  CreateSalePayload,
  DiscountMode,
  TaxMode,
  PostSalePayload,
} from '../types/sales'

import { itemDiscountAmount, roundMoney, toNumber } from '../utils/posMath'
import { useOrganizationStore } from '@/modules/auth/stores/organization.store'

const organizationStore = useOrganizationStore()

const activeLocationCode = computed(() => {
  const context = organizationStore.activeContext

  const code = context?.unit?.code || context?.organization?.code

  return code?.trim().toUpperCase() ?? ''
})

/* const POS_LOCATION_CODE = 'MJL001'

const RESERVATION_STORAGE_KEY = `acn:pos:${POS_LOCATION_CODE}:reservation_key`

function getReservationKey(forceNew = false): string {
  if (!forceNew) {
    const existingKey = sessionStorage.getItem(RESERVATION_STORAGE_KEY)

    if (existingKey) {
      return existingKey
    }
  }

  const newKey = crypto.randomUUID()

  sessionStorage.setItem(RESERVATION_STORAGE_KEY, newKey)

  return newKey
} */
// =============================================================
// OPTIONS
// =============================================================

export interface PosSaleOptions {
  cart: Ref<PosCartItem[]>
  selectedCustomerId: Ref<number | null>
  notes: Ref<string>

  currentSale: Ref<Sale | null>
  processing: Ref<boolean>

  transactionDiscountMode: Ref<DiscountMode>
  transactionDiscountValue: Ref<number>

  taxMode: Ref<TaxMode>
  taxValue: Ref<number>

  calculatedTransactionDiscount: ComputedRef<number>
  calculatedTaxAmount: ComputedRef<number>

  isResumedSale: Ref<boolean>

  additionalChargesTotal: ComputedRef<number>
  additionalCharges: Ref<PosAdditionalCharge[]>
  locationCode: Ref<string>
  payment: {
    isValid: ComputedRef<boolean>
    validationErrors: ComputedRef<string[]>
    buildPaymentData: () => PostSalePayload
  }

  validateQuantity: (quantity: number, productName: string) => void

  validateStock: (item: PosCartItem, quantity: number) => void

  resetPaymentFields: () => void
  resetAdjustments: () => void
  clearSearch: () => void
}

// =============================================================
// COMPOSABLE
// =============================================================

export function usePosSale(options: PosSaleOptions) {
  // =========================================================
  // HELD TRANSACTIONS
  // =========================================================

  const heldTransactions = ref<Sale[]>([])
  const loadingHeldTransactions = ref(false)
  const saleNumber = ref('')
  const reservationKey = ref('')
  const loadingSaleNumber = ref(false)

  // TRANSACTION STATE
  // =========================================================

  const isDraft = computed(() => options.currentSale.value?.status === 'draft')

  const isPosted = computed(() => options.currentSale.value?.status === 'posted')

  const transactionLocked = computed(() => options.processing.value || (isDraft.value && !options.isResumedSale.value) || isPosted.value)

  const canCreateDraft = computed(() => options.cart.value.length > 0 && !options.processing.value && !options.currentSale.value)

  const canPostSale = computed(() => isDraft.value && !options.processing.value && options.payment.isValid.value)

  const canProcessPayment = canPostSale

  // =========================================================
  // BUILD SALE PAYLOAD
  // =========================================================
  let reservationRequestId = 0

  async function loadSaleNumber(forceNew = false): Promise<void> {
    const requestId = ++reservationRequestId

    if (!organizationStore.initialized || !activeLocationCode.value) {
      throw new Error('Konteks organisasi atau lokasi POS belum tersedia.')
    }

    loadingSaleNumber.value = true

    const locationCode = activeLocationCode.value

    const storageKey = `acn:pos:${locationCode}:reservation_key`

    let key = forceNew ? '' : (sessionStorage.getItem(storageKey) ?? '')

    if (!key) {
      key = uuidv4()
      sessionStorage.setItem(storageKey, key)
    }

    reservationKey.value = key

    try {
      const result = await salesService.reserveSaleNumber(key)

      if (requestId !== reservationRequestId) return

      saleNumber.value = result.sale_number
      reservationKey.value = result.reservation_key

      sessionStorage.setItem(storageKey, result.reservation_key)
    } catch (error) {
      if (requestId === reservationRequestId) {
        saleNumber.value = ''
        reservationKey.value = ''
      }

      throw error
    } finally {
      if (requestId === reservationRequestId) {
        loadingSaleNumber.value = false
      }
    }
  }

  function buildSalePayload(): CreateSalePayload {
    if (options.cart.value.length === 0) {
      throw new Error('Keranjang masih kosong.')
    }

    const items = options.cart.value.map((item) => {
      options.validateQuantity(item.quantity, item.product_name)
      options.validateStock(item, item.quantity)

      const gross = roundMoney(item.quantity * item.unit_price)
      const discount = roundMoney(itemDiscountAmount(item))

      if (discount < 0 || discount > gross) {
        throw new Error(`Diskon ${item.product_name} tidak valid.`)
      }

      return {
        product_id: item.product_id,
        unit_id: item.unit_id,
        quantity: item.quantity,
        unit_price: item.unit_price,
        discount_amount: discount,
        notes: item.notes ?? null,
      }
    })

    const additional_charges = options.additionalCharges.value
      .filter((charge) => toNumber(charge.amount) > 0)
      .map((charge) => ({
        type: charge.type,
        label: charge.label.trim(),
        description: charge.description.trim() || null,
        amount: roundMoney(toNumber(charge.amount)),
      }))

    return {
      sale_number: saleNumber.value.trim(),
      reservation_key: reservationKey.value,
      customer_id: options.selectedCustomerId.value,
      discount_amount: roundMoney(transactionDiscountValueForPayload()),
      tax_amount: roundMoney(taxAmountForPayload()),
      notes: options.notes.value.trim() || null,
      items,
      additional_charges,
    }
  }

  /**
   * Menggunakan nilai hasil perhitungan aktual.
   * Nilai diskon header dan pajak header mengikuti API lama.
   */
  function transactionDiscountValueForPayload(): number {
    return options.calculatedTransactionDiscount.value
  }

  function taxAmountForPayload(): number {
    return options.calculatedTaxAmount.value
  }
  // =========================================================
  // CREATE DRAFT
  // =========================================================

  async function createDraft(): Promise<Sale | null> {
    if (options.processing.value) return null

    if (options.currentSale.value) {
      throw new Error('Transaksi sebelumnya belum selesai.')
    }

    options.processing.value = true

    try {
      const payload = buildSalePayload()

      options.currentSale.value = await salesService.createSale(payload)

      saleNumber.value = options.currentSale.value.sale_number ?? payload.sale_number
      options.isResumedSale.value = false

      return options.currentSale.value
    } finally {
      options.processing.value = false
    }
  }

  // =========================================================
  // POST SALE
  // =========================================================

  async function postCurrentSale(): Promise<Sale | null> {
    if (options.processing.value) return null

    if (!options.currentSale.value) {
      throw new Error('Draft penjualan belum dibuat.')
    }

    if (options.currentSale.value.status !== 'draft') {
      throw new Error('Transaksi bukan berstatus draft.')
    }

    if (!options.payment.isValid.value) {
      throw new Error(options.payment.validationErrors.value[0] ?? 'Data pembayaran belum valid.')
    }

    options.processing.value = true

    try {
      const paymentData = options.payment.buildPaymentData()

      options.currentSale.value = await salesService.postSale(options.currentSale.value.id, paymentData)

      options.isResumedSale.value = false

      return options.currentSale.value
    } finally {
      options.processing.value = false
    }
  }

  async function checkoutCurrentSale(): Promise<{ status: 'synced'; sale: Sale } | null> {
    if (options.processing.value) return null

    if (options.currentSale.value) {
      throw new Error('Transaksi sudah disimpan.')
    }

    if (!options.payment.isValid.value) {
      throw new Error(options.payment.validationErrors.value[0] ?? 'Data pembayaran belum valid.')
    }

    options.processing.value = true

    try {
      const payload = buildSalePayload()
      const paymentData = options.payment.buildPaymentData()
      const sale = await salesService.checkout(payload, paymentData, uuidv4())
      saleNumber.value = sale.sale_number ?? payload.sale_number
      options.currentSale.value = sale

      return { status: 'synced', sale }
    } finally {
      options.processing.value = false
    }
  }

  // RESET TRANSACTION STATE
  // =========================================================

  function resetTransactionState(): void {
    options.cart.value = []
    options.selectedCustomerId.value = null
    options.notes.value = ''
    options.currentSale.value = null
    options.isResumedSale.value = false
    saleNumber.value = ''

    options.resetPaymentFields()
    options.resetAdjustments()
    options.clearSearch()
  }

  // =========================================================
  // NEW TRANSACTION
  // =========================================================

  function newTransaction(): void {
    if (options.processing.value) {
      throw new Error('Transaksi sedang diproses.')
    }

    if (options.currentSale.value && options.currentSale.value.status === 'draft') {
      throw new Error('Draft belum diselesaikan. Jangan tinggalkan transaksi ini.')
    }

    resetTransactionState()

    void loadSaleNumber(true).catch((error) => {
      console.error('Gagal mengambil nomor transaksi:', error)
    })
  }

  // =========================================================
  // LOAD HELD TRANSACTIONS
  // =========================================================

  async function loadHeldTransactions(): Promise<void> {
    if (loadingHeldTransactions.value) return

    loadingHeldTransactions.value = true

    try {
      const result = await salesService.getSales({
        page: 1,
        per_page: 100,
        status: 'held',
      })

      heldTransactions.value = result.data
    } catch (error) {
      // Silent — atau log
      heldTransactions.value = [] // reset
    } finally {
      loadingHeldTransactions.value = false
    }
  }

  // =========================================================
  // HOLD CURRENT SALE
  // =========================================================

  async function holdCurrentSale(): Promise<Sale | null> {
    if (options.processing.value) return null

    if (!options.currentSale.value) {
      await createDraft()
    }

    if (!options.currentSale.value || options.currentSale.value.status !== 'draft') {
      throw new Error('Hanya draft aktif yang dapat ditahan.')
    }

    options.processing.value = true

    try {
      const heldSale = await salesService.holdSale(options.currentSale.value.id)

      heldTransactions.value = [heldSale, ...heldTransactions.value.filter((item) => item.id !== heldSale.id)]

      resetTransactionState()
      void loadSaleNumber(true).catch((error) => {
        console.error('Gagal mengambil nomor transaksi:', error)
      })
      return heldSale
    } finally {
      options.processing.value = false
    }
  }

  // =========================================================
  // RESUME HELD TRANSACTION
  // =========================================================

  async function resumeHeldTransaction(saleId: number): Promise<Sale | null> {
    if (options.processing.value) return null

    if (options.currentSale.value || options.cart.value.length > 0) {
      throw new Error('Selesaikan atau tahan transaksi aktif sebelum melanjutkan transaksi lain.')
    }

    const id = Number(saleId)

    if (!Number.isSafeInteger(id) || id <= 0) {
      throw new Error('ID transaksi tidak valid.')
    }

    options.processing.value = true

    try {
      const detail = await salesService.getSale(id)

      if (String(detail.status) !== 'held') {
        throw new Error('Transaksi tidak ditemukan dalam daftar transaksi tertahan.')
      }

      const resumedSale = await salesService.resumeSale(id)

      if (resumedSale.status !== 'draft') {
        throw new Error('Transaksi gagal dilanjutkan.')
      }

      // Pulihkan keranjang.
      options.cart.value = (detail.items ?? []).map((item: SaleItem): PosCartItem => ({
        product_id: item.product_id,
        unit_id: item.unit_id,
        sku: item.sku ?? '',
        barcode: item.barcode ?? null,
        product_name: item.product_name ?? 'Produk',
        unit_name: undefined,
        quantity: toNumber(item.quantity),
        unit_price: toNumber(item.unit_price),

        discount_amount: toNumber(item.discount_amount),
        discount_mode: 'amount',
        discount_value: toNumber(item.discount_amount),

        available_stock: undefined,
        notes: item.notes ?? null,
      }))

      // Pulihkan pelanggan.

      options.selectedCustomerId.value = detail.customer_id ?? null
      // Biaya tambahan belum didukung backend.
      // Reset pembayaran.
      options.resetPaymentFields()
      options.resetAdjustments()

      // Pulihkan diskon dan pajak setelah reset.
      options.transactionDiscountMode.value = 'amount'
      options.transactionDiscountValue.value = toNumber(detail.discount_amount)

      options.taxMode.value = 'amount'
      options.taxValue.value = toNumber(detail.tax_amount)

      // Pulihkan catatan.
      options.notes.value = detail.notes ?? ''

      if (!resumedSale.items || !resumedSale.sale_number) {
        throw new Error('Respons resumeSale tidak lengkap.')
      }

      saleNumber.value = resumedSale.sale_number
      // Pulihkan transaksi.
      options.currentSale.value = {
        ...detail,
        status: 'draft',
        updated_at: resumedSale.updated_at,
      }

      options.isResumedSale.value = true

      heldTransactions.value = heldTransactions.value.filter((item) => item.id !== id)
      options.clearSearch()

      return options.currentSale.value
    } finally {
      options.processing.value = false
    }
  }

  // =========================================================
  // CANCEL
  // =========================================================

  async function cancelCurrentSale(restoreHeld: boolean = false): Promise<void> {
    const sale = options.currentSale.value

    if (options.processing.value) return

    if (!sale || sale.status !== 'draft') {
      throw new Error('Tidak ada draft aktif untuk dibatalkan.')
    }

    options.processing.value = true

    try {
      await salesService.cancelSale(sale.id, { restoreHeld })

      resetTransactionState()
    } finally {
      options.processing.value = false
    }

    void loadSaleNumber(true).catch((error) => {
      console.error('Gagal mengambil nomor transaksi:', error)
    })
  }

  // =========================================================
  // PUBLIC API
  // =========================================================

  return {
    isDraft,
    isPosted,
    transactionLocked,

    canCreateDraft,
    canPostSale,
    canProcessPayment,

    heldTransactions,
    loadingHeldTransactions,
    buildSalePayload,
    createDraft,
    postCurrentSale,
    checkoutCurrentSale,
    cancelCurrentSale,

    resetTransactionState,
    newTransaction,

    loadHeldTransactions,
    holdCurrentSale,
    resumeHeldTransaction,
    saleNumber,
    loadingSaleNumber,
    loadSaleNumber,
  }
}
