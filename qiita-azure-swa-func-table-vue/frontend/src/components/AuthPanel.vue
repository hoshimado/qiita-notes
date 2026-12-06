<script setup>
defineProps({
  user: {
    type: Object,
    default: null
  }
})

const signIn = () => {
  window.location.href = '/.auth/login/aad'
}

const signOut = () => {
  window.location.href = '/.auth/logout'
}
</script>

<template>
  <section class="card mb-3" data-testid="auth-panel">
    <div class="card-body">
      <h2 class="h5 card-title">サインイン状態</h2>

      <template v-if="user">
        <p class="mb-2">Signed in</p>
        <dl class="mb-3">
          <dt>Name</dt>
          <dd>{{ user.name || '-' }}</dd>
          <dt>User</dt>
          <dd>{{ user.user || '-' }}</dd>
          <dt>User ID</dt>
          <dd class="text-break">{{ user.userId }}</dd>
        </dl>
        <button type="button" class="btn btn-outline-secondary" @click="signOut">Sign out</button>
      </template>

      <template v-else>
        <p class="mb-3">Not signed in</p>
        <button type="button" class="btn btn-primary" @click="signIn">Sign in with Microsoft</button>
      </template>
    </div>
  </section>
</template>
