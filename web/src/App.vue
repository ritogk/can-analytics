<script setup lang="ts">
import { ref, provide } from 'vue'
import { RouterView, RouterLink, useRouter } from 'vue-router'
import { api } from '@/api'

const router = useRouter()
const fileInput = ref<HTMLInputElement>()
const uploading = ref(false)
const fileName = ref('trace.asc')

// Provide a reload trigger so child views can react to file changes
const reloadKey = ref(0)
provide('reloadKey', reloadKey)

async function onFileSelect(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  uploading.value = true
  try {
    const info = await api.uploadTrace(file)
    fileName.value = info.fileName || file.name
    reloadKey.value++
    // Navigate to player to see the new data
    router.push('/')
  } finally {
    uploading.value = false
    input.value = ''
  }
}
</script>

<template>
  <div id="app">
    <header>
      <h1>CAN Analytics</h1>
      <nav>
        <RouterLink to="/">Player</RouterLink>
        <RouterLink to="/dashboard">Dashboard</RouterLink>
      </nav>
      <div class="file-section">
        <span class="file-name">{{ fileName }}</span>
        <button class="file-btn" :disabled="uploading" @click="fileInput?.click()">
          {{ uploading ? 'Loading...' : 'Open .asc' }}
        </button>
        <input ref="fileInput" type="file" accept=".asc,.ASC" hidden @change="onFileSelect" />
      </div>
    </header>
    <RouterView :key="reloadKey" />
  </div>
</template>

<style>
:root {
  --bg: #0f1117;
  --bg-card: #1a1d27;
  --border: #2a2d3a;
  --text: #e1e4ed;
  --text-muted: #8b8fa3;
  --accent: #4f8ff7;
  --accent-dim: #2a4a8a;
  --green: #4caf50;
  --orange: #ff9800;
}

* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  background: var(--bg);
  color: var(--text);
  font-family: 'JetBrains Mono', 'Fira Code', monospace;
  font-size: 14px;
}

#app {
  min-height: 100vh;
  padding: 16px 24px;
}

header {
  display: flex;
  align-items: center;
  gap: 24px;
  margin-bottom: 16px;
}

header h1 {
  font-size: 18px;
  font-weight: 600;
  color: var(--accent);
}

nav {
  display: flex;
  gap: 12px;
}

nav a {
  color: var(--text-muted);
  text-decoration: none;
  font-size: 13px;
  padding: 4px 12px;
  border: 1px solid var(--border);
  border-radius: 4px;
  transition: all 0.15s;
}

nav a:hover {
  color: var(--text);
  border-color: var(--accent);
}

nav a.router-link-active {
  color: var(--accent);
  background: var(--accent-dim);
  border-color: var(--accent);
}

.file-section {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-left: auto;
}

.file-name {
  font-size: 12px;
  color: var(--text-muted);
  max-width: 200px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.file-btn {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: 4px;
  color: var(--text);
  font-size: 12px;
  font-family: inherit;
  padding: 5px 12px;
  cursor: pointer;
  transition: all 0.15s;
}

.file-btn:hover {
  border-color: var(--accent);
  color: var(--accent);
}

.file-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
