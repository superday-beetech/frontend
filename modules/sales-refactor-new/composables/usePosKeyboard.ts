import type { PaymentMethod, SettlementMode } from '../types/sales'
import { POS_DENOMINATIONS } from '../utils/posDenominations'
import type { AdjustTab } from './usePosAdjustTabs'

interface UsePosKeyboardOptions {
  hostIsOpen: () => boolean
  isProcessing: () => boolean
  isPosted: () => boolean
  getSettlementMode: () => SettlementMode
  getPaymentMethod: () => PaymentMethod | null

  setShortcutHelp: (visible: boolean) => void

  focusBarcode: () => void
  focusCustomer: () => void
  focusCart: () => void
  focusPayment: () => void
  focusPaymentAmount: () => void

  openAdjustTab: (tab: AdjustTab) => Promise<void>

  handleResetPayment: () => void
  handleExactPayment: () => void
  handlePaymentAmount: (amount: number) => void

  handleHoldSale: () => void | Promise<void>
  handleNewTransaction: () => void | Promise<void>
  openTransactionModal: () => void
  handleF12: () => void | Promise<void>
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false

  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
}

function isAltShortcut(event: KeyboardEvent): boolean {
  return event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey
}

export function usePosKeyboard(options: UsePosKeyboardOptions) {
  function handleDenominationShortcut(event: KeyboardEvent): void {
    if (options.hostIsOpen() || isTypingTarget(event.target) || !isAltShortcut(event)) return

    const match = /^(?:Digit|Numpad)([0-8])$/.exec(event.code)
    if (!match) return

    if (options.isProcessing() || options.isPosted() || options.getSettlementMode() === 'receivable') {
      return
    }

    if ((options.getPaymentMethod() ?? 'cash') !== 'cash') return

    event.preventDefault()
    event.stopPropagation()

    const digit = Number(match[1])

    if (digit === 0) {
      options.handleResetPayment()
    } else if (digit === 8) {
      options.handleExactPayment()
    } else {
      options.handlePaymentAmount(POS_DENOMINATIONS[digit - 1])
    }
  }

  function handleKeyboard(event: KeyboardEvent): void {
    if (options.hostIsOpen()) return

    // Escape hanya untuk menutup bantuan; aksi operasional wajib memakai Alt.
    if (event.key === 'Escape') {
      options.setShortcutHelp(false)
      return
    }

    if (!isAltShortcut(event) || isTypingTarget(event.target)) return

    const key = event.key.toLowerCase()

    switch (key) {
      case 'b':
        event.preventDefault()
        options.focusBarcode()
        break

      case 'u':
        event.preventDefault()
        options.focusCustomer()
        break

      case 'k':
        event.preventDefault()
        options.focusCart()
        break

      case 'd':
        event.preventDefault()
        void options.openAdjustTab('discount')
        break

      case 'm':
        event.preventDefault()
        options.focusPayment()
        break

      case 'v':
        event.preventDefault()
        options.focusPaymentAmount()
        break

      case 'e':
        event.preventDefault()
        options.handleExactPayment()
        break

      case 'h':
        event.preventDefault()
        void options.handleHoldSale()
        break

      case 'n':
        event.preventDefault()
        void options.handleNewTransaction()
        break

      case 'r':
        event.preventDefault()
        void options.handleF12()
        break

      case '/':
        event.preventDefault()
        options.setShortcutHelp(true)
        break
    }
  }

  return {
    handleKeyboard,
    handleDenominationShortcut,
  }
}
