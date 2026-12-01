import { onBeforeUnmount, onMounted } from 'vue'

interface UsePosLifecycleOptions {
  handleKeyboard: (event: KeyboardEvent) => void
  handleDenominationShortcut: (event: KeyboardEvent) => void

  loadHeldTransactions: () => Promise<unknown>
  loadSaleNumber: () => Promise<unknown>
  showError: (error: unknown) => void
  focusBarcode: () => void

  rememberOrganization: () => void
  syncOrganization: () => Promise<void>
  syncFullscreen: () => void

  hasUnsavedCart: () => boolean
}

export function usePosLifecycle(options: UsePosLifecycleOptions) {
  const onWindowFocus = (): void => {
    void options.syncOrganization()
  }

  const onBeforeUnload = (event: BeforeUnloadEvent): void => {
    if (!options.hasUnsavedCart()) return

    event.preventDefault()
    event.returnValue = ''
  }

  async function loadHeld(): Promise<void> {
    try {
      await options.loadHeldTransactions()
    } catch (error) {
      options.showError(error)
    }
  }

  onMounted(() => {
    window.addEventListener('keydown', options.handleKeyboard, true)
    window.addEventListener('keydown', options.handleDenominationShortcut)
    window.addEventListener('focus', onWindowFocus)
    window.addEventListener('beforeunload', onBeforeUnload)
    document.addEventListener('fullscreenchange', options.syncFullscreen)

    options.syncFullscreen()
    options.rememberOrganization()
    options.focusBarcode()

    void loadHeld()
    void options.loadSaleNumber().catch(options.showError)
  })

  onBeforeUnmount(() => {
    window.removeEventListener('keydown', options.handleKeyboard, true)
    window.removeEventListener('keydown', options.handleDenominationShortcut)
    window.removeEventListener('focus', onWindowFocus)
    window.removeEventListener('beforeunload', onBeforeUnload)
    document.removeEventListener('fullscreenchange', options.syncFullscreen)
  })
}
