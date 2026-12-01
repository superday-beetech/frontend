import ExpenseFormModal from '@/modules/pharmacy/finance/views/ExpenseFormModal.vue'
import financeService from '@/modules/pharmacy/finance/services/financeService'
import type { ExpensePayload } from '@/modules/pharmacy/finance/types/finance'
import { useModal } from '@/shared/composables/useModal'
import { useToast } from '@/shared/composables/useToast'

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
        const payload = value as ExpensePayload

        try {
          await financeService.createExpense(payload)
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
    switch (action) {
      case 'cash-out':
        openCashOut()
        break
      case 'promo':
        openPromo()
        break
      case 'price-check':
        openPriceCheck()
        break
      case 'open-shift':
        openShift()
        break
      case 'close-shift':
        closeShift()
        break
    }
  }

  return { handleQuickAction }
}
