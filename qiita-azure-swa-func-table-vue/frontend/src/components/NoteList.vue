<script setup>
import NoteItem from './NoteItem.vue'

defineProps({
  notes: {
    type: Array,
    default: () => []
  },
  loading: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['update', 'remove'])

const onUpdate = (id, text) => {
  emit('update', id, text)
}

const onRemove = (id) => {
  emit('remove', id)
}
</script>

<template>
  <section data-testid="note-list">
    <p v-if="notes.length === 0" class="text-muted mb-0">No notes yet.</p>
    <NoteItem
      v-for="note in notes"
      :key="note.id"
      :note="note"
      :loading="loading"
      @update="onUpdate"
      @remove="onRemove"
    />
  </section>
</template>
