import { ref } from 'vue'

export function useSettingsUiState() {
  const editingName = ref<string | null>(null)
  const editValue = ref('')
  const showCreateForm = ref(false)
  const errorMessage = ref('')
  const successMessage = ref('')

  function startEdit(name: string, currentValue: string | null) {
    errorMessage.value = ''
    successMessage.value = ''
    showCreateForm.value = false
    editingName.value = name
    editValue.value = currentValue ?? ''
  }

  function cancelEdit() {
    editingName.value = null
    editValue.value = ''
  }

  function setError(msg: string) {
    successMessage.value = ''
    errorMessage.value = msg
  }

  function setSuccess(msg: string) {
    errorMessage.value = ''
    successMessage.value = msg
  }

  return {
    editingName,
    editValue,
    showCreateForm,
    errorMessage,
    successMessage,
    startEdit,
    cancelEdit,
    setError,
    setSuccess,
  }
}
