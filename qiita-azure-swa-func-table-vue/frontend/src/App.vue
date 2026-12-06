<script setup>
import { onMounted, ref } from 'vue'
import { createNote, deleteNote, getCurrentUser, getNotes, updateNote } from './api/notesApi'
import AuthPanel from './components/AuthPanel.vue'
import NoteEditor from './components/NoteEditor.vue'
import NoteList from './components/NoteList.vue'

const user = ref(null)
const notes = ref([])
const loading = ref(false)
const errorMessage = ref('')

const setError = (error) => {
  if (!error) {
    errorMessage.value = ''
    return
  }

  errorMessage.value = error instanceof Error ? error.message : String(error)
}

const fetchNotesForCurrentUser = async () => {
  if (!user.value) {
    notes.value = []
    return
  }

  notes.value = await getNotes()
}

const runWithLoading = async (callback) => {
  loading.value = true
  setError('')

  try {
    await callback()
  } catch (error) {
    setError(error)
  } finally {
    loading.value = false
  }
}

const initialize = async () => {
  await runWithLoading(async () => {
    user.value = await getCurrentUser()
    await fetchNotesForCurrentUser()
  })
}

const addNote = async (text) => {
  await runWithLoading(async () => {
    await createNote({ text })
    await fetchNotesForCurrentUser()
  })
}

const saveNote = async (id, text) => {
  await runWithLoading(async () => {
    await updateNote(id, { text })
    await fetchNotesForCurrentUser()
  })
}

const removeNote = async (id) => {
  await runWithLoading(async () => {
    await deleteNote(id)
    await fetchNotesForCurrentUser()
  })
}

onMounted(() => {
  initialize()
})
</script>

<template>
  <main class="container py-4" data-testid="app-root">
    <header class="card mb-3">
      <div class="card-body">
        <h1 class="h3 mb-0">Notes Sample</h1>
      </div>
    </header>

    <div v-if="errorMessage" class="alert alert-danger" role="alert" data-testid="error-message">
      {{ errorMessage }}
    </div>

    <AuthPanel :user="user" />

    <section v-if="user" class="card" data-testid="notes-section">
      <div class="card-body">
        <h2 class="h5 card-title">Notes</h2>
        <NoteEditor :loading="loading" @add="addNote" />
        <NoteList :notes="notes" :loading="loading" @update="saveNote" @remove="removeNote" />
      </div>
    </section>
  </main>
</template>
