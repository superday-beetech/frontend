<script setup lang="ts">
import PosIcon from "./PosIcon.vue"
defineProps<{ visible: boolean }>()
const emit = defineEmits<{ close: [] }>()
const shortcuts = [
  { key: "Alt+B", label: "Cari produk / scan barcode" },
  { key: "Alt+U", label: "Fokus pelanggan" },
  { key: "Alt+K", label: "Fokus keranjang" },
  { key: "Alt+D", label: "Diskon transaksi" },
  { key: "Alt+M", label: "Fokus pembayaran" },
  { key: "Alt+V", label: "Fokus nominal pembayaran" },
  { key: "Alt+E", label: "Uang pas" },
  { key: "Alt+H", label: "Tahan transaksi" },
  { key: "Alt+N", label: "Transaksi baru" },
  { key: "Alt+R", label: "Buka / proses pembayaran" },
  { key: "Alt+0…8", label: "Nominal cepat pembayaran tunai" },
  { key: "Alt+/", label: "Bantuan shortcut" },
  { key: "ESC", label: "Tutup bantuan" },
]
</script>

<template>
  <section v-if="visible" class="pos-shortcut-panel" aria-label="Bantuan keyboard shortcut">
    <div class="pos-shortcut-head">
      <div><h6 class="mb-0 font-bold">Keyboard shortcut</h6><small>Gunakan tombol berikut untuk mempercepat kasir.</small></div>
      <button type="button" class="pos-icon-button" aria-label="Tutup bantuan shortcut" @click="emit('close')"><PosIcon name="x" /></button>
    </div>
    <div class="pos-shortcut-grid">
      <span v-for="shortcut in shortcuts" :key="shortcut.key"><kbd>{{ shortcut.key }}</kbd>{{ shortcut.label }}</span>
    </div>
  </section>
</template>
