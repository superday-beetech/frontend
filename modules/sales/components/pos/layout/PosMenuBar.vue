<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import PosIcon from './shared/PosIcon.vue'

type PosMenuItem = {
  id?: string
  label?: string
  shortcut?: string
  disabled?: boolean
  separator?: boolean
  checked?: boolean
}

type PosMenu = {
  id: string
  label: string
  items: PosMenuItem[]
}

const props = withDefaults(
  defineProps<{
    menus: PosMenu[]
    clock?: string
    greeting?: string
    cashier?: string
    cashierName?: string
    fullscreen?: boolean
    compact?: boolean
    workspace?: string
    userTitle?: string

    saleNumber?: string | null
    saleLoading?: string | null
    status?: string
    processing?: boolean
    loadingHeld?: boolean
    canHold?: boolean
    canNew?: boolean
    clockTime?: string
    soundEnabled?: boolean
  }>(),
  {
    canHold: true,
    canNew: true,
    soundEnabled: true,
  }
)

const emit = defineEmits<{
  action: [id: string]
  newTransaction: []
  holdTransaction: []
  refresh: []
  back: []
  toggleSound: []
  toggleShortcuts: []
}>()

const root = ref<HTMLElement | null>(null)
const openId = ref<string | null>(null)

/* const statusClass = computed(() => ({
  'is-done': props.status === 'Selesai',
  'is-draft': props.status === 'Draft',
  'is-new': props.status !== 'Selesai' && props.status !== 'Draft',
})) */

const displayedCashier = computed(() => props.cashierName || props.cashier)

function toggle(id: string): void {
  openId.value = openId.value === id ? null : id
}

function hover(id: string): void {
  if (openId.value) openId.value = id
}

function pick(item: PosMenuItem): void {
  if (item.disabled || !item.id) return

  openId.value = null
  emit('action', item.id)
}

function onDocumentDown(event: MouseEvent): void {
  if (openId.value && !root.value?.contains(event.target as Node)) {
    openId.value = null
  }
}

function onKeydown(event: KeyboardEvent): void {
  if (!openId.value) return

  if (event.key === 'Escape') {
    openId.value = null
    return
  }

  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
    const ids = props.menus.map((menu) => menu.id)
    const currentIndex = ids.indexOf(openId.value)
    const step = event.key === 'ArrowRight' ? 1 : -1

    if (ids.length > 0) {
      openId.value = ids[(currentIndex + step + ids.length) % ids.length]
    }
  }
}

onMounted(() => {
  document.addEventListener('mousedown', onDocumentDown)
  document.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('mousedown', onDocumentDown)
  document.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div class="pos-menubar-wrapper">
    <nav ref="root" class="pos-menubar" role="menubar" aria-label="Menu kasir">
      <!-- Menu utama -->
      <div v-for="menu in menus" :key="menu.id" class="pos-menu">
        <button
          type="button"
          class="pos-menu-btn"
          :class="{ 'is-open': openId === menu.id }"
          role="menuitem"
          aria-haspopup="true"
          :aria-expanded="openId === menu.id"
          @click="toggle(menu.id)"
          @mouseenter="hover(menu.id)"
        >
          {{ menu.label }}
        </button>

        <ul v-if="openId === menu.id" class="pos-menu-list" role="menu">
          <template v-for="(item, index) in menu.items" :key="index">
            <li v-if="item.separator" class="pos-menu-sep" role="separator" />

            <li v-else role="none">
              <button type="button" class="pos-menu-item" role="menuitem" :disabled="item.disabled" @click="pick(item)">
                <span class="pos-menu-check">
                  {{ item.checked ? '✓' : '' }}
                </span>

                <span class="pos-menu-label">
                  {{ item.label }}
                </span>

                <kbd v-if="item.shortcut">
                  {{ item.shortcut }}
                </kbd>
              </button>
            </li>
          </template>
        </ul>
      </div>

      <!-- Informasi transaksi -->
      <!--  <div class="pos-menubar-transaction">
        <div class="pos-menubar-trx">
          <small>Transaksi</small>

          <strong>
            {{ saleNumber || 'Transaksi baru' }}
          </strong>

          <span v-if="status" class="pos-chip" :class="statusClass">
            {{ status }}
          </span>
        </div>
      </div>
 -->
      <!-- Aksi dan informasi kanan -->
      <div class="pos-menubar-end">
        <!-- Jam -->
        <div v-if="clockTime" class="pos-clock">
          <strong>{{ clockTime }}</strong>
          <small v-if="greeting">{{ greeting }}</small>
        </div>

        <!-- Bantuan shortcut -->
        <button
          type="button"
          class="pos-icon-button"
          title="Bantuan shortcut"
          aria-label="Bantuan shortcut"
          @click="emit('toggleShortcuts')"
        >
          <PosIcon name="keyboard" />
        </button>

        <!-- Refresh transaksi tertahan -->
        <button
          type="button"
          class="pos-icon-button"
          title="Muat ulang transaksi tertahan"
          aria-label="Muat ulang transaksi tertahan"
          :disabled="loadingHeld"
          @click="emit('refresh')"
        >
          <PosIcon name="refresh-cw" :class="{ 'animate-spin': loadingHeld }" />
        </button>

        <!-- Toggle suara -->
        <button
          type="button"
          class="pos-icon-button"
          :title="soundEnabled ? 'Matikan suara' : 'Aktifkan suara'"
          :aria-label="soundEnabled ? 'Matikan suara' : 'Aktifkan suara'"
          :aria-pressed="soundEnabled"
          @click="emit('toggleSound')"
        >
          <PosIcon :name="soundEnabled ? 'volume-2' : 'volume-x'" />
        </button>

        <!-- Tahan transaksi -->
        <button type="button" class="pos-button" :disabled="processing || !canHold" @click="emit('holdTransaction')">
          <PosIcon name="pause" :size="16" />
          <!-- <span class="pos-button-label">Tahan</span> -->
          <kbd>F10</kbd>
        </button>

        <!-- Transaksi baru -->
        <button type="button" class="pos-button" :disabled="processing || !canNew" @click="emit('newTransaction')">
          <PosIcon name="plus" :size="16" />
          <!-- <span class="pos-button-label">Transaksi baru</span> -->
          <kbd>F11</kbd>
        </button>

        <!-- Jam tambahan -->
        <span v-if="clock" class="pos-menubar-clock" :title="greeting">
          <PosIcon name="clock-3" :size="15" />
          {{ clock }}
        </span>

        <!-- Mode ringkas -->
        <button
          type="button"
          class="pos-menubar-icon"
          :title="compact ? 'Tampilkan header' : 'Mode ringkas'"
          :aria-label="compact ? 'Tampilkan header' : 'Mode ringkas'"
          @click="emit('action', 'compact')"
        >
          <PosIcon :name="compact ? 'panel-top-open' : 'panel-top-close'" />
        </button>

        <!-- Fullscreen -->
        <button
          type="button"
          class="pos-menubar-icon"
          :title="fullscreen ? 'Keluar layar penuh' : 'Layar penuh'"
          :aria-label="fullscreen ? 'Keluar layar penuh' : 'Layar penuh'"
          @click="emit('action', 'fullscreen')"
        >
          <PosIcon :name="fullscreen ? 'minimize' : 'maximize'" />
        </button>

        <!-- Organisasi -->
        <span v-if="workspace" class="pos-menubar-workspace" title="Organisasi / unit aktif">
          <PosIcon name="building-2" :size="15" />
          {{ workspace }}
        </span>

        <!-- Kasir -->
        <span v-if="displayedCashier" class="pos-menubar-user" :title="userTitle || 'Kasir yang sedang aktif'">
          <PosIcon name="user-round" :size="15" />
          {{ displayedCashier }}
        </span>

        <!-- Kembali ke dashboard -->
        <button type="button" class="pos-icon-button" title="Kembali ke dashboard" aria-label="Kembali ke dashboard" @click="emit('back')">
          <PosIcon name="arrow-left" />
        </button>
      </div>
    </nav>
  </div>
</template>
