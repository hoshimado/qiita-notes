<script setup>
import { computed, ref } from 'vue'

const props = defineProps({
  note: {
    type: Object,
    required: true
  },
  loading: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['update', 'remove'])

const editing = ref(false)
const editingText = ref('')

const canSave = computed(() => !props.loading && editingText.value.trim() !== '')

const toJstString = (epochSeconds) => {
  if (typeof epochSeconds !== 'number') {
    return '-'
  }

  const date = new Date(epochSeconds * 1000)
  const formatted = new Intl.DateTimeFormat('ja-JP', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).format(date)

  return formatted.replace(/\//g, '-').replace(',', '')
}

const startEdit = () => {
  editing.value = true
  editingText.value = props.note.text
}

const cancelEdit = () => {
  editing.value = false
  editingText.value = props.note.text
}

const save = () => {
  if (!canSave.value) {
    return
  }

  emit('update', props.note.id, editingText.value.trim())
  editing.value = false
}

const remove = () => {
  emit('remove', props.note.id)
}
</script>

<template>
  <article class="border-top pt-3 mt-3" :data-testid="`note-item-${note.id}`">
    <template v-if="editing">
      <p class="text-muted mb-2">編集中</p>
      <div class="mb-2">
        <input
          v-model="editingText"
          type="text"
          class="form-control"
          :disabled="loading"
          data-testid="edit-input"
        />
      </div>
      <div class="d-flex gap-2">
        <button type="button" class="btn btn-primary" :disabled="!canSave" @click="save" data-testid="save-button">
          Save
        </button>
        <button type="button" class="btn btn-outline-secondary" :disabled="loading" @click="cancelEdit" data-testid="cancel-button">
          Cancel
        </button>
      </div>
    </template>

    <template v-else>
      <p class="mb-3">{{ note.text }}</p>
      <p class="mb-1">
        <strong>Created:</strong><br />
        {{ toJstString(note.createdAt) }}
      </p>
      <p class="mb-3">
        <strong>Updated:</strong><br />
        {{ toJstString(note.updatedAt) }}
      </p>
      <div class="d-flex gap-2">
        <button type="button" class="btn btn-outline-secondary" :disabled="loading" @click="startEdit" data-testid="edit-button">
          Edit
        </button>
        <button type="button" class="btn btn-outline-danger" :disabled="loading" @click="remove" data-testid="delete-button">
          Delete
        </button>
      </div>
    </template>
  </article>
</template>
