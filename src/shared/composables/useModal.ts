import { markRaw, reactive, type Component } from 'vue'

export type ModalSize = 'sm' | 'default' | 'md' | 'lg' | 'xl' | 'full'

export interface ModalOptions {
  title: string
  component: Component
  props?: Record<string, unknown>
  size?: ModalSize
  centered?: boolean
  scrollable?: boolean
  onSelect?: (value?: unknown) => void | Promise<void>
}

type ModalWidth = 'sm' | 'md' | 'lg' | 'xl' | 'full'

interface ModalState {
  open: boolean
  title: string
  component: Component | null
  props: Record<string, unknown>
  maxWidth: ModalWidth
  centered: boolean
  scrollable: boolean
  onSelect: ModalOptions['onSelect']
}

const state = reactive<ModalState>({
  open: false,
  title: '',
  component: null,
  props: {},
  maxWidth: 'md',
  centered: false,
  scrollable: true,
  onSelect: undefined,
})

function resolveSize(size?: ModalSize): ModalWidth {
  switch (size) {
    case 'sm':
    case 'lg':
    case 'xl':
    case 'full':
      return size
    case 'default':
    case 'md':
    default:
      return 'md'
  }
}

export function useModal() {
  function open(options: ModalOptions): void {
    state.open = false

    state.title = options.title
    state.component = markRaw(options.component)
    state.props = options.props ?? {}
    state.maxWidth = resolveSize(options.size)
    state.centered = options.centered ?? false
    state.scrollable = options.scrollable ?? true
    state.onSelect = options.onSelect

    state.open = true
  }

  function close(): void {
    state.open = false
    state.component = null
    state.props = {}
    state.onSelect = undefined
    state.title = ''
    state.maxWidth = 'md'
    state.centered = false
    state.scrollable = true
  }

  async function handleSelect(value?: unknown): Promise<void> {
    const callback = state.onSelect

    if (!callback) return

    await callback(value)
  }

  return {
    state,
    open,
    close,
    handleSelect,
  }
}
