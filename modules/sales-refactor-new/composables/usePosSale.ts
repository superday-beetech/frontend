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
  const heldTransactionsError = ref<string | null>(null)
  let heldTransactionsRequest: Promise<void> | null = null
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
  let checkoutIdempotencyKey: string | null = null
  let checkoutRequestFingerprint: string | null = null
  let postIdempotencyKey: string | null = null
  let postRequestFingerprint: string | null = null

  async function loadSaleNumber(forceNew = false): Promise<void> {
    const requestId = ++reservationRequestId

    if (!organizationStore.initialized || !activeLocationCode.value) {
      throw new Error('Konteks organisasi atau lokasi POS belum tersedia.')
    }

    loadingSaleNumber.value = true

    const locationCode = activeLocationCode.value

    const storageKey = `acn:pos:${locationCode}:reservation_key`

    let key = ''
    try {
      key = forceNew ? '' : (sessionStorage.getItem(storageKey) ?? '')
    } catch {
      // Storage browser dapat diblokir; reservation tetap berjalan dengan key in-memory.
    }

    if (!key) {
      key = uuidv4()
      try {
        sessionStorage.setItem(storageKey, key)
      } catch {
        // Tidak menggagalkan transaksi jika sessionStorage tidak tersedia.
      }
    }

    reservationKey.value = key

    try {
      const result = await salesService.reserveSaleNumber(key)

      if (requestId !== reservationRequestId) return

      saleNumber.value = result.sale_number
      reservationKey.value = result.reservation_key

      try {
        sessionStorage.setItem(storageKey, result.reservation_key)
      } catch {
        // Tidak menggagalkan reservasi yang sudah berhasil di server.
      }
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

  async function ensureSaleNumber(): Promise<void> {
    if (saleNumber.value.trim() && reservationKey.value.trim()) return
    if (loadingSaleNumber.value) {
      throw new Error('Nomor transaksi sedang disiapkan. Tunggu sebentar lalu coba kembali.')
    }
    await loadSaleNumber(true)
    if (!saleNumber.value.trim() || !reservationKey.value.trim()) {
      throw new Error('Nomor transaksi belum berhasil disiapkan. Coba kembali.')
    }
  }

  function buildSalePayload(): CreateSalePayload {
    if (!saleNumber.value.trim() || !reservationKey.value.trim()) {
      throw new Error('Nomor transaksi belum tersedia. Muat ulang nomor transaksi sebelum melanjutkan.')
    }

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
      await ensureSaleNumber()
      const payload = buildSalePayload()

      const createdSale = await salesService.createSale(payload)
      if (!Number.isSafeInteger(createdSale.id) || createdSale.id <= 0) {
        throw new Error('Server mengembalikan ID draft tidak valid. Periksa transaksi di server sebelum mencoba kembali.')
      }
      options.currentSale.value = createdSale
      if (createdSale.status !== 'draft') {
        throw new Error('Draft telah tercatat tetapi status respons tidak sesuai. Periksa transaksi sebelum mencoba kembali.')
      }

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

      const postFingerprint = `${options.currentSale.value.id}:${JSON.stringify(paymentData)}`
      if (postRequestFingerprint !== postFingerprint) {
        postIdempotencyKey = uuidv4()
        postRequestFingerprint = postFingerprint
      }
      const postedSale = await salesService.postSale(options.currentSale.value.id, paymentData, postIdempotencyKey!)
      options.currentSale.value = postedSale
      if (postedSale.status !== 'posted') {
        throw new Error('Server belum mengonfirmasi transaksi selesai. Muat ulang status transaksi sebelum mencoba kembali.')
      }
      postIdempotencyKey = null
      postRequestFingerprint = null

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
      await ensureSaleNumber()
      const payload = buildSalePayload()
      const paymentData = options.payment.buildPaymentData()
      const checkoutFingerprint = JSON.stringify({ payload, paymentData })
      if (checkoutRequestFingerprint !== checkoutFingerprint) {
        checkoutIdempotencyKey = uuidv4()
        checkoutRequestFingerprint = checkoutFingerprint
      }
      const sale = await salesService.checkout(payload, paymentData, checkoutIdempotencyKey!)
      if (Number.isSafeInteger(sale.id) && sale.id > 0) {
        options.currentSale.value = sale
      }
      if (sale.status !== 'posted' || !Number.isSafeInteger(sale.id) || sale.id <= 0) {
        throw new Error('Server belum mengonfirmasi checkout. Periksa status transaksi sebelum mencoba kembali.')
      }
      checkoutIdempotencyKey = null
      checkoutRequestFingerprint = null
      saleNumber.value = sale.sale_number ?? payload.sale_number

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

  async function newTransaction(discardUnsaved = false): Promise<void> {
    if (options.processing.value || loadingSaleNumber.value) {
      throw new Error('Transaksi atau nomor transaksi sedang diproses.')
    }

    const activeSale = options.currentSale.value

    if (activeSale && activeSale.status !== 'posted' && activeSale.status !== 'cancelled') {
      throw new Error('Transaksi tersimpan belum selesai. Selesaikan, tahan, atau batalkan transaksi terlebih dahulu.')
    }

    const hasUnpersistedCart = options.cart.value.length > 0 && activeSale?.status !== 'posted'

    if (hasUnpersistedCart && !discardUnsaved) {
      throw new Error('Keranjang berisi data yang belum disimpan. Konfirmasi pembuangan transaksi diperlukan.')
    }

    // Reservasi nomor dilakukan sebelum reset. Jika API gagal, keranjang lama
    // tetap utuh dan kasir dapat mencoba kembali tanpa kehilangan input.
    await loadSaleNumber(true)
    const nextSaleNumber = saleNumber.value
    const nextReservationKey = reservationKey.value

    resetTransactionState()
    saleNumber.value = nextSaleNumber
    reservationKey.value = nextReservationKey
  }

  // =========================================================
  // LOAD HELD TRANSACTIONS
  // =========================================================

  async function loadHeldTransactions(): Promise<void> {
    if (heldTransactionsRequest) {
      return heldTransactionsRequest
    }

    loadingHeldTransactions.value = true
    heldTransactionsError.value = null

    const request = (async () => {
      try {
        const result = await salesService.getSales({
          page: 1,
          per_page: 100,
          status: 'held',
        })

        if (!result || !Array.isArray(result.data)) {
          throw new Error('Format respons daftar transaksi tertahan tidak valid.')
        }
        heldTransactions.value = result.data
      } catch (error) {
        heldTransactionsError.value = error instanceof Error
          ? error.message
          : 'Gagal memuat transaksi tertahan.'
        throw error
      } finally {
        loadingHeldTransactions.value = false
        heldTransactionsRequest = null
      }
    })()

    heldTransactionsRequest = request
    return request
  }

  // =========================================================
  // HOLD CURRENT SALE
  // =========================================================

  async function holdCurrentSale(): Promise<Sale | null> {
    if (options.processing.value) return null

    if (options.cart.value.length === 0 && !options.currentSale.value) {
      throw new Error('Keranjang kosong. Tidak ada transaksi untuk ditahan.')
    }

    options.processing.value = true

    try {
      if (!options.currentSale.value) {
        await ensureSaleNumber()
        const payload = buildSalePayload()
        const createdSale = await salesService.createSale(payload)
        if (!Number.isSafeInteger(createdSale.id) || createdSale.id <= 0) {
          throw new Error('Server mengembalikan ID draft tidak valid untuk transaksi tertahan.')
        }
        options.currentSale.value = createdSale
        if (createdSale.status !== 'draft') {
          throw new Error('Draft tercatat tetapi status respons tidak sesuai. Periksa transaksi sebelum mencoba kembali.')
        }
        saleNumber.value = createdSale.sale_number ?? payload.sale_number
        options.isResumedSale.value = false
      }

      const activeSale = options.currentSale.value

      if (!activeSale || activeSale.status !== 'draft') {
        throw new Error('Hanya draft aktif yang dapat ditahan.')
      }

      let heldSale = await salesService.holdSale(activeSale.id)
      if (heldSale.status !== 'held') {
        // Verifikasi ulang agar respons yang tidak lengkap tidak membuat UI
        // menganggap transaksi tetap draft padahal server sudah menahannya.
        heldSale = await salesService.getSale(activeSale.id)
        if (heldSale.status !== 'held') {
          throw new Error('Server belum mengonfirmasi transaksi berhasil ditahan.')
        }
      }

      heldTransactions.value = [
        heldSale,
        ...heldTransactions.value.filter((item) => item.id !== heldSale.id),
      ]

      resetTransactionState()

      // Penahanan sudah berhasil. Kegagalan reservasi nomor berikutnya tidak
      // boleh dilaporkan sebagai kegagalan hold atau menghapus hasil hold.
      void loadSaleNumber(true).catch((error) => {
        console.error('Gagal mengambil nomor transaksi berikutnya:', error)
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

      if (!Array.isArray(detail.items) || detail.items.length === 0) {
        throw new Error('Detail item transaksi tertahan tidak tersedia. Transaksi belum dilanjutkan.')
      }

      const resumedSaleNumber = detail.sale_number
      if (!resumedSaleNumber) {
        throw new Error('Nomor transaksi tidak tersedia pada detail transaksi tertahan.')
      }

      // Siapkan dan validasi seluruh state lokal sebelum mengubah status di server.
      const restoredCart = detail.items.map((item: SaleItem): PosCartItem => ({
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

      const resumedSale = await salesService.resumeSale(id)
      if (resumedSale.status !== 'draft') {
        throw new Error('Transaksi gagal dilanjutkan.')
      }

      options.cart.value = restoredCart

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

      saleNumber.value = resumedSale.sale_number || resumedSaleNumber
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
    heldTransactionsError,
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
