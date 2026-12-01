import { computed } from 'vue'
import type { SettlementMode } from '../types/sales'
import type { DockState } from './usePosDock'

export interface MenuEntry {
  id?: string
  label?: string
  checked?: boolean
  disabled?: boolean
  separator?: boolean
}
export interface MenuGroup {
  id: string
  label: string
  items: MenuEntry[]
}

/** Tipe bersama untuk item dock — dipakai PosDock.vue & PosView.vue. */
export interface DockItem {
  id: string
  icon: string
  label: string
  shortcut?: string
  disabled?: boolean
  badge?: string | number
}

interface UsePosMenusOptions {
  dock: DockState
  isSoundEnabled: () => boolean
  isFullscreen: () => boolean
  isCompact: () => boolean
  cashierName: () => string
  settlementMode: () => SettlementMode
  isDraft: () => boolean
  isPosted: () => boolean
  isProcessing: () => boolean
  hasCart: () => boolean
}

/** Menu bar dan dock POS. Eksekusi aksi ditangani usePosMenuActions. */
export function usePosMenus(options: UsePosMenusOptions) {
  const pageMenuItems = computed<MenuEntry[]>(() => [
    { id: 'page-dashboard', label: 'Dashboard' },
    { id: 'page-sales', label: 'Laporan Penjualan' },
  ])

  const menus = computed<MenuGroup[]>(() => [
    {
      id: 'sales',
      label: 'Penjualan',
      items: [
        { id: 'sound', label: 'Suara', checked: options.isSoundEnabled() },
        { separator: true },
        { id: 'dock-visible', label: 'Toolbar melayang', checked: options.dock.visible },
        { id: 'dock-edge-right', label: 'Posisi toolbar: kanan', checked: options.dock.edge === 'right' },
        { id: 'dock-edge-left', label: 'Posisi toolbar: kiri', checked: options.dock.edge === 'left' },
        { id: 'dock-edge-top', label: 'Posisi toolbar: atas', checked: options.dock.edge === 'top' },
        { id: 'dock-edge-bottom', label: 'Posisi toolbar: bawah', checked: options.dock.edge === 'bottom' },
        { id: 'dock-corner-top-left', label: 'Posisi toolbar: pojok kiri atas', checked: options.dock.position === 'top-left' },
        { id: 'dock-corner-top-right', label: 'Posisi toolbar: pojok kanan atas', checked: options.dock.position === 'top-right' },
        { id: 'dock-corner-bottom-left', label: 'Posisi toolbar: pojok kiri bawah', checked: options.dock.position === 'bottom-left' },
        { id: 'dock-corner-bottom-right', label: 'Posisi toolbar: pojok kanan bawah', checked: options.dock.position === 'bottom-right' },
      ],
    },
    {
      id: 'pages',
      label: 'Halaman',
      items: pageMenuItems.value.length ? pageMenuItems.value : [{ label: 'Tidak ada halaman', disabled: true }],
    },
    {
      id: 'settings',
      label: 'Pengaturan',
      items: [
        { id: 'settings-printer', label: 'Printer & struk' },
        { id: 'settings-pos', label: 'Pengaturan POS' },
        { id: 'settings-payment', label: 'Integrasi pembayaran' },
      ],
    },
    {
      id: 'view',
      label: 'Tampilan',
      items: [
        { id: 'fullscreen', label: 'Layar penuh', checked: options.isFullscreen() },
        { id: 'compact', label: 'Mode ringkas', checked: options.isCompact() },
      ],
    },
    {
      id: 'account',
      label: 'Akun',
      items: [
        { label: `Kasir: ${options.cashierName() || '-'}`, disabled: true },
        { separator: true },
        { id: 'logout', label: 'Keluar (logout)' },
      ],
    },
    {
      id: 'help',
      label: 'Bantuan',
      items: [{ id: 'shortcuts', label: 'Daftar shortcut keyboard' }, { separator: true }, { id: 'about', label: 'Tentang' }],
    },
  ])

  const dockItems = computed<DockItem[]>(() => [
    { id: 'search', icon: 'barcode', label: 'Cari produk', shortcut: 'Alt+B' },
    { id: 'customer', icon: 'user', label: 'Pelanggan', shortcut: 'Alt+U' },
    { id: 'discount', icon: 'badge-percent', label: 'Diskon', shortcut: 'Alt+D' },
    { id: 'exact', icon: 'check', label: 'Uang pas', shortcut: 'Alt+E', disabled: options.settlementMode() !== 'paid' },
    { id: 'hold', icon: 'pause', label: 'Tahan', shortcut: 'Alt+H', disabled: options.isProcessing() || options.isPosted() || !options.hasCart() },
    { id: 'new', icon: 'plus', label: 'Transaksi baru', shortcut: 'Alt+N', disabled: options.isProcessing() || options.isDraft() },
    {
      id: 'process',
      icon: 'save',
      label: options.isDraft() ? 'Proses transaksi' : 'Buat draft',
      shortcut: 'Alt+R',
      disabled: options.isPosted() || options.isProcessing(),
    },
    { id: 'shortcuts', icon: 'keyboard', label: 'Bantuan shortcut' },
  ])

  return { menus, dockItems }
}
