interface HeldSale {
  id: number
  sale_number: string
}

interface UsePosTransactionActionsOptions {
  hasUnsupportedDraftValues: () => boolean
  isProcessing: () => boolean
  canPostSale: () => boolean
  isPaymentValid: () => boolean
  isPosted: () => boolean

  createDraft: () => Promise<unknown>
  postCurrentSale: () => Promise<unknown>
  holdCurrentSale: () => Promise<unknown>
  resumeHeldTransaction: (saleId: number) => Promise<unknown>
  loadHeldTransactions: () => Promise<unknown>
  newTransaction: (discardUnsaved?: boolean) => Promise<void>
  hasUnsavedCart: () => boolean
  confirmDiscardUnsaved: () => Promise<boolean>

  clearMessages: () => void
  setErrorMessage: (message: string) => void
  showSuccess: (message: string) => void
  showError: (error: unknown, duration?: number) => void

  playTransactionSound: () => void
  focusBarcode: () => void
  isDraft: () => boolean
  checkoutCurrentSale: () => Promise<unknown>
  cancelCurrentSale: () => Promise<unknown>
}

export function usePosTransactionActions(options: UsePosTransactionActionsOptions) {
  let newTransactionPending = false
  async function handleCreateDraft(): Promise<boolean> {
    if (options.isProcessing()) return false

    options.clearMessages()

    try {
      await options.createDraft()
      options.showSuccess('Draft penjualan berhasil dibuat.')
      options.focusBarcode()
      return true
    } catch (error) {
      options.showError(error)
      return false
    }
  }

  async function handlePostSale(): Promise<boolean> {
    if (options.isProcessing()) return false

    options.clearMessages()

    if (options.hasUnsupportedDraftValues()) {
      options.setErrorMessage('Draft berisi nilai yang belum didukung. Periksa kembali penyesuaian transaksi sebelum memproses.')
      return false
    }

    if (!options.canPostSale() || !options.isPaymentValid()) {
      options.setErrorMessage('Pembayaran belum valid. Periksa metode, nominal, jatuh tempo, dan konfirmasi pembayaran.')
      return false
    }

    try {
      await options.postCurrentSale()

      options.playTransactionSound()
      options.showSuccess('Penjualan berhasil diposting.')

      await options.loadHeldTransactions().catch(() => undefined)
      options.focusBarcode()

      return true
    } catch (error) {
      options.showError(error)
      return false
    }
  }

  async function handleCheckout(): Promise<boolean> {
    if (options.isProcessing()) return false

    options.clearMessages()

    if (options.hasUnsupportedDraftValues()) {
      options.setErrorMessage('Transaksi berisi nilai yang belum didukung. Periksa kembali sebelum memproses.')
      return false
    }

    if (!options.isPaymentValid()) {
      options.setErrorMessage('Pembayaran belum valid. Periksa metode, nominal, jatuh tempo, dan konfirmasi pembayaran.')
      return false
    }

    try {
      await options.checkoutCurrentSale()

      options.playTransactionSound()
      options.showSuccess('Penjualan berhasil diposting.')

      await options.loadHeldTransactions().catch(() => undefined)
      options.focusBarcode()

      return true
    } catch (error) {
      options.showError(error, 0)
      return false
    }
  }

  async function handleCancelDraft(): Promise<boolean> {
    if (options.isProcessing()) return false

    if (!options.isDraft()) return false

    options.clearMessages()

    try {
      await options.cancelCurrentSale()
      options.showSuccess('Draft dibatalkan.')
      options.focusBarcode()
      return true
    } catch (error) {
      options.showError(error)
      return false
    }
  }

  async function handleHoldSale(): Promise<boolean> {
    if (options.isProcessing()) return false

    if (options.isPosted()) return false

    options.clearMessages()

    try {
      await options.holdCurrentSale()
      await options.loadHeldTransactions().catch(() => undefined)

      options.showSuccess('Transaksi berhasil ditahan.')
      options.focusBarcode()

      return true
    } catch (error) {
      options.showError(error)
      return false
    }
  }

  async function handleProcessSale(): Promise<boolean> {
    if (options.isDraft()) {
      return await handlePostSale()
    }

    if (!options.isPosted()) {
      return await handleCheckout()
    }

    return false
  }

  async function handleResumeSale(sale: HeldSale): Promise<boolean> {
    if (options.isProcessing()) return false

    options.clearMessages()

    try {
      await options.resumeHeldTransaction(sale.id)
      options.showSuccess(`Transaksi ${sale.sale_number} berhasil dilanjutkan.`)
      return true
    } catch (error) {
      options.showError(error)
      return false
    }
  }

  async function handleNewTransaction(): Promise<boolean> {
    if (options.isProcessing() || newTransactionPending) return false

    newTransactionPending = true

    try {
      const discardUnsaved = options.hasUnsavedCart()

      if (discardUnsaved) {
        const confirmed = await options.confirmDiscardUnsaved()
        if (!confirmed) return false
      }

      await options.newTransaction(discardUnsaved)
      options.clearMessages()
      options.focusBarcode()
      return true
    } catch (error) {
      options.showError(error)
      return false
    } finally {
      newTransactionPending = false
    }
  }

  async function handleRefreshHeld(): Promise<boolean> {
    if (options.isProcessing()) return false

    try {
      await options.loadHeldTransactions()
      return true
    } catch (error) {
      options.showError(error)
      return false
    }
  }

  return {
    handleCreateDraft,
    handlePostSale,
    handleHoldSale,
    handleResumeSale,
    handleNewTransaction,
    handleRefreshHeld,
    handleProcessSale,
    handleCheckout,
    handleCancelDraft,
  }
}
