<script setup>
import { ref, shallowRef, watch, onBeforeUnmount } from 'vue'
import '@tdrz/wysql-repl/webcomponent'
import { defaultDarkThemeInit } from '@tdrz/wysql-repl/webcomponent'
import { WySQL } from '@tdrz/wysql'

const props = defineProps({
  // Start the server right away. Otherwise wait for a click: starting
  // downloads the WASM build of MySQL, which is not small.
  autostart: { type: Boolean, default: false },
  // Type a first query into the REPL once it is ready.
  demo: { type: Boolean, default: true },
})

// The instance is kept out of Vue's reactivity (a proxy cannot reach the
// private fields of the class).
const db = shallowRef(null)
const error = ref(null)
const repl = ref(null)

function start() {
  if (db.value) return
  error.value = null
  const instance = new WySQL()
  instance.waitReady.catch((e) => {
    if (db.value === instance) {
      db.value = null
      error.value = e?.message ?? String(e)
    }
  })
  db.value = instance
}

/** Closes the running server and starts a new, empty one. */
async function restart() {
  const instance = db.value
  db.value = null
  if (instance) await instance.close().catch(() => {})
  start()
}

defineExpose({ start, restart })

let stopAnimation = !props.demo
let isAnimating = false
let observer = null

let pausePromise
let resume

function createPausePromise() {
  pausePromise = new Promise((resolve) => {
    resume = resolve
  })
}

const rootStyle = window.getComputedStyle(document.body)
const codeStyles = Object.fromEntries(
  [
    '--vp-code-line-height',
    '--vp-code-font-size',
    '--vp-code-font-family',
    '--vp-code-block-bg',
    '--vp-code-line-highlight-color',
    '--vp-c-brand-1',
  ].map((prop) => [prop, rootStyle.getPropertyValue(prop)]),
)
const theme = defaultDarkThemeInit({
  settings: {
    fontFamily: codeStyles['--vp-code-font-family'],
    background: codeStyles['--vp-code-block-bg'],
    lineHighlight: codeStyles['--vp-code-line-highlight-color'],
    caret: codeStyles['--vp-c-brand-1'],
  },
})

watch(
  () => repl.value,
  async (el) => {
    if (observer) {
      observer.disconnect()
      observer = null
    }
    if (el && el.shadowRoot) {
      // the input becomes editable once the server is ready
      let inputEl
      while (!inputEl) {
        if (repl.value !== el) return
        inputEl = el.shadowRoot.querySelector(
          '.cm-content[contenteditable="true"]',
        )
        await new Promise((resolve) => setTimeout(resolve, 50))
      }

      const replRootEl = el.shadowRoot.querySelector('.WySQLRepl-root')
      replRootEl.setAttribute('style', `--WySQLRepl-font-size: 14.5px;`)

      const styleEl = document.createElement('style')
      styleEl.innerHTML = `
        .cm-cursor {
          border-left-width: 0.5em !important;
        }
        .cm-scroller {
          line-height: 1.4 !important;
        }
      `
      el.shadowRoot.insertBefore(styleEl, el.shadowRoot.firstChild)

      if (stopAnimation) {
        inputEl.focus({ preventScroll: true })
        return
      }

      inputEl.addEventListener('focus', () => {
        if (!stopAnimation) {
          stopAnimation = true
          inputEl.innerText = ''
        }
      })

      // Setup Intersection Observer to pause/resume animation based on full visibility
      observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.intersectionRatio === 1) {
              if (!isAnimating) {
                isAnimating = true
                if (resume) resume()
              }
            } else {
              isAnimating = false
              createPausePromise()
            }
          })
        },
        { threshold: 1.0 },
      )

      observer.observe(el)
      createPausePromise() // Initialize pausePromise
      animateInput(inputEl)
    }
  },
)

onBeforeUnmount(() => {
  if (observer) {
    observer.disconnect()
  }
  stopAnimation = true
  const instance = db.value
  db.value = null
  if (instance) instance.close().catch(() => {})
})

const queries = ['SELECT version(), now();']

async function animateInput(inputEl) {
  await sleep(1000)
  for (const query of queries) {
    let value = ''
    for (const c of query) {
      value += c
      if (stopAnimation) {
        return
      }
      if (!isAnimating) {
        await pausePromise
      }
      inputEl.innerText = value
      await sleep(50)
    }
    dispatchEnterEvent(inputEl)
    await sleep(400)
  }
  stopAnimation = true
  inputEl.focus({ preventScroll: true })
}

async function sleep(time) {
  return new Promise((resolve) => setTimeout(resolve, time))
}

function dispatchEnterEvent(el) {
  const event = new KeyboardEvent('keydown', {
    code: 'Enter',
    key: 'Enter',
    charCode: 13,
    keyCode: 13,
    view: window,
    bubbles: true,
  })
  el.dispatchEvent(event)
}

if (props.autostart) start()
</script>

<template>
  <wysql-repl
    v-if="db"
    ref="repl"
    class="repl"
    :db="db"
    :darkTheme="theme"
    theme="dark"
  />
  <div v-else class="repl repl-idle">
    <p v-if="error" class="repl-error">{{ error }}</p>
    <button class="repl-start" @click="start()">
      {{ error ? 'Try again' : 'Start MySQL' }}
    </button>
    <p class="repl-note">
      Starting downloads the WASM build of MySQL (about 14 MB compressed). It
      needs a current Chrome or Firefox.
    </p>
  </div>
</template>

<style scoped>
.repl {
  display: flex;
  align-items: stretch;
  border-radius: 12px;
  overflow: hidden;
  font-size: 1rem;
}

.repl-idle {
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  padding: 1.5rem;
  text-align: center;
  background-color: var(--vp-code-block-bg);
}

.repl-idle p {
  margin: 0;
  max-width: 420px;
  font-size: 14.5px;
  line-height: 1.5;
}

.repl-note {
  color: var(--vp-c-text-3);
}

.repl-error {
  color: var(--vp-c-danger-1);
  overflow-wrap: anywhere;
}

.repl-start {
  border-radius: 20px;
  padding: 0 20px;
  line-height: 38px;
  font-size: 14.5px;
  font-weight: 600;
  color: var(--vp-c-gray-3);
  border: 1px solid var(--vp-button-brand-border);
  background-color: var(--vp-button-brand-bg);
  transition:
    color 0.25s,
    border-color 0.25s,
    background-color 0.25s;
}

.repl-start:hover {
  border-color: var(--vp-button-brand-hover-border);
  background-color: var(--vp-button-brand-hover-bg);
}
</style>
