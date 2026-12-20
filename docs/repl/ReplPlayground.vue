<script setup>
import { ref } from 'vue'
import Repl from '../components/Repl.vue'

const repl = ref(null)
const showOptions = ref(false)

function clearDb() {
  showOptions.value = false
  repl.value?.restart()
}
</script>

<template>
  <div class="repl-playground" :class="{ 'show-options': showOptions }">
    <div class="sidebar">
      <div class="top">
        <h1>wysql Playground REPL</h1>
        <p>
          A REPL that you can use to try out wysql, with a MySQL server running
          in this page.
        </p>
        <p>
          The database is kept in memory: it is gone when you reload or leave
          the page.
        </p>
        <p>
          <b>Tip:</b> Press <code>Enter</code> to run a statement; the up and
          down keys go through the history. Try <code>SHOW TABLES</code> or
          <code>DESCRIBE</code>; there is autocomplete based on your schema.
        </p>
      </div>
      <div class="bottom">
        <button class="btn-clear" @click="clearDb()">
          Clear Playground Database
        </button>
      </div>
    </div>
    <div class="main" @click="showOptions = false">
      <Repl ref="repl" class="repl" autostart :demo="false" />
    </div>
  </div>

  <teleport to=".VPNavBar .content-body">
    <button
      class="repl-option-link"
      :class="{ active: showOptions }"
      @click="showOptions = !showOptions"
    >
      REPL Options
    </button>
  </teleport>
</template>

<style>
:is(html, body):has(.page-repl-playground) {
  height: 100vh;
  overflow: hidden;
}

@media (max-width: 768px) {
  body:has(.page-repl-playground) {
    touch-action: none;
  }
}

.page-repl-playground .VPNav {
  position: fixed !important;
}

.page-repl-playground .VPContent {
  padding-top: var(--vp-nav-height) !important;
}

.page-repl-playground.Layout {
  display: flex;
  flex-direction: column;
  height: 100vh;
}
.page-repl-playground .VPContent,
.page-repl-playground .VPPage,
.page-repl-playground .VPPage > div,
.page-repl-playground .VPPage > div > div {
  display: flex;
  flex-direction: column;
  height: 100%;
}
.page-repl-playground .VPPage,
.page-repl-playground .VPPage > div,
.page-repl-playground .VPPage > div > div {
  flex-grow: 1;
}
</style>

<style scoped>
.repl-playground {
  display: flex;
  flex-direction: row;
  height: 100%;
  max-height: 100%;
  flex-grow: 1;
}

.sidebar {
  width: 300px;
  display: flex;
  flex-direction: column;
  max-height: 100%;
  font-size: 14.5px;
}

.sidebar .top {
  padding: 1rem;
  border-bottom: 1px solid #000;
  height: 100%;
  overflow-y: auto;
}

.sidebar .bottom {
  padding: 14.5px 1rem;
  display: flex;
  justify-content: center;
  align-items: center;
}

.main {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  background-color: rgb(22, 22, 24);
}

.repl {
  flex: 1;
  max-height: 100%;
  border-radius: 0;
}

.btn-clear {
  border-color: var(--vp-button-alt-border);
  color: var(--vp-button-alt-text);
  background-color: var(--vp-button-alt-bg);
  padding: 0.25rem 1rem;
  border-radius: 0.25rem;
  transition:
    color 0.25s,
    border-color 0.25s,
    background-color 0.25s;
  font-size: 14.5px;
}

.btn-clear:hover {
  border-color: var(--vp-button-alt-hover-border);
  background-color: var(--vp-button-alt-hover-bg);
}

h1 {
  font-weight: bold;
  font-size: 14.5px;
  margin-bottom: 0.5rem;
  color: var(--vp-c-brand-1);
}

p {
  font-size: 14.5px;
  margin: 0.5rem 0;
}

p code {
  background-color: #000;
  color: var(--vp-c-brand-1);
  padding: 0.2rem 0.4rem;
  border-radius: 0.25rem;
}

.repl-option-link {
  display: none;
}
.repl-option-link:hover,
.repl-option-link.active {
  color: var(--vp-c-brand-1);
}

@media (max-width: 768px) {
  .repl-option-link {
    order: -1;
    display: flex;
    align-items: center;
    padding: 0 12px;
    line-height: var(--vp-nav-height);
    font-size: 14.5px;
    font-weight: 500;
    color: var(--vp-c-text-1);
    transition: color 0.25s;
  }
  .sidebar {
    width: 300px;
  }
  .main {
    width: 100vw;
  }
  .repl-playground {
    width: calc(100vw + 300px);
    position: relative;
    left: -300px;
    transition: transform 0.15s ease;
  }
  .repl-playground.show-options {
    transform: translateX(300px);
  }
}
</style>
