<script setup>
import { computed, ref } from 'vue'

const props = defineProps({
  loading: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['add'])

const text = ref('')

const canSubmit = computed(() => !props.loading && text.value.trim() !== '')

const onSubmit = () => {
  if (!canSubmit.value) {
    return
  }

  emit('add', text.value.trim())
  text.value = ''
}
</script>

<template>
  <form class="mb-3" @submit.prevent="onSubmit" data-testid="note-editor">
    <div class="mb-2">
      <input
        v-model="text"
        type="text"
        class="form-control"
        placeholder="text"
        :disabled="loading"
        data-testid="note-input"
      />
    </div>
    <button type="submit" class="btn btn-primary" :disabled="!canSubmit" data-testid="add-button">
      Add
    </button>
    <span v-if="loading" class="ms-2 text-muted">Loading...</span>
  </form>
</template>
