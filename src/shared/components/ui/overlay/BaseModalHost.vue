<script setup lang="ts">
import { computed, unref } from 'vue'

import { useModal } from '@/shared/composables/useModal'
import BaseModal from './BaseModal.vue'

const { state, close, handleSelect } = useModal()

/**
 * Resolve Ref / ComputedRef menjadi nilai aktual.
 * Perubahan sumber data tetap memicu pembaruan props modal.
 */
const resolvedProps = computed<Record<string, unknown>>(() => {
  return Object.fromEntries(Object.entries(state.props).map(([key, value]) => [key, unref(value)]))
})

async function onSelect(value?: unknown): Promise<void> {
  await handleSelect(value)
}
</script>

<template>
  <BaseModal
    :open="state.open"
    :title="state.title"
    :max-width="state.maxWidth"
    :centered="state.centered"
    :scrollable="state.scrollable"
    @close="close"
  >
    <component :is="state.component" v-if="state.component" v-bind="resolvedProps" @select="onSelect" @close="close" />
  </BaseModal>
</template>
