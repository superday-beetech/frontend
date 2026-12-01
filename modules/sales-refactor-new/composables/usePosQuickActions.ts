import { useModal } from '@/shared/composables/useModal'
import { useToast } from '@/shared/composables/useToast'
import financeService from '@/modules/pharmacy/finance/services/financeService'
import type { ExpensePayload } from '@/modules/pharmacy/finance/types/finance'

import ExpenseFormModal from '@/modules/pharmacy/finance/views/ExpenseFormModal.vue'

import PosPriceCheckModal from '../components/pos/quick-actions/PosPriceCheckModal.vue'
import PosPromoModal from '../components/pos/quick-actions/PosPromoModal.vue'
import PosOpenShiftModal from '../components/pos/quick-actions/PosOpenShiftModal.vue'
import PosCloseShiftModal from '../components/pos/quick-actions/PosCloseShiftModal.vue'

export type PosShortcut = 'cash-out' | 'promo' | 'price-check' | 'open-shift' | 'close-shift'

export function usePosQuickActions() {
  const modalStore = useModal()
  const toast = useToast()

  function openCashOut(): void {
    const expenseNumber = `EXP-${new Date()
      .toISOString()
      .replace(/[-:TZ.]/g, '')
      .slice(0, 14)}`

    modalStore.open({
      title: 'Catat Kas Keluar',
      component: ExpenseFormModal,
      size: 'lg',
      centered: true,
      props: { expenseNumber },
      onSelect: async (value: unknown) => {
        try {
          await financeService.createExpense(value as ExpensePayload)
          toast.success('Pengeluaran berhasil dicatat.')
        } catch (error) {
          console.error('[POS] Create expense failed:', error)
          toast.error('Gagal mencatat pengeluaran.')
        }
      },
    })
  }

  function openPriceCheck(): void {
    modalStore.open({
      title: 'Cek Harga Produk',
      component: PosPriceCheckModal,
      size: 'xl',
      centered: true,
    })
  }

  function openPromo(): void {
    modalStore.open({
      title: 'Promo',
      component: PosPromoModal,
      size: 'lg',
      centered: true,
    })
  }

  function openShift(): void {
    modalStore.open({
      title: 'Buka Shift Kasir',
      component: PosOpenShiftModal,
      size: 'lg',
      centered: true,
    })
  }

  function closeShift(): void {
    modalStore.open({
      title: 'Tutup Shift Kasir',
      component: PosCloseShiftModal,
      size: 'lg',
      centered: true,
    })
  }

  function handleQuickAction(action: PosShortcut): void {
    const actions: Record<PosShortcut, () => void> = {
      'cash-out': openCashOut,
      promo: openPromo,
      'price-check': openPriceCheck,
      'open-shift': openShift,
      'close-shift': closeShift,
    }

    actions[action]()
  }

  return { handleQuickAction }
}
