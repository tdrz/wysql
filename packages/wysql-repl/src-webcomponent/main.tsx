import { createRoot } from 'react-dom/client'
import {
  Repl,
  defaultLightThemeInit,
  defaultLightTheme,
  defaultDarkThemeInit,
  defaultDarkTheme,
} from '../src/Repl.js'
import type { ReplProps, ReplTheme } from '../src/Repl.js'
import type { WySQLInterface } from '@tdrz/wysql'
import type { Extension } from '@uiw/react-codemirror'

// @ts-ignore uses CSS loader
import css from '../src/Repl.css?raw'

export type { ReplProps, ReplTheme }

export {
  defaultLightThemeInit,
  defaultLightTheme,
  defaultDarkThemeInit,
  defaultDarkTheme,
}

export class WySQLREPL extends HTMLElement {
  #mountPoint: HTMLDivElement
  #root: ReturnType<typeof createRoot>
  #db?: WySQLInterface
  #lightTheme?: Extension
  #darkTheme?: Extension

  constructor() {
    super()
    this.#mountPoint = document.createElement('div')
    this.#mountPoint.classList.add('WySQLRepl-root')
    const shadowRoot = this.attachShadow({ mode: 'open' })
    const style = document.createElement('style')
    style.textContent = css
    shadowRoot.appendChild(style)
    shadowRoot.appendChild(this.#mountPoint)
    this.#root = createRoot(this.#mountPoint)
  }

  static get observedAttributes() {
    return ['border', 'theme', 'show-time', 'disable-update-schema']
  }

  connectedCallback() {
    this.render()
  }

  attributeChangedCallback(
    _name: string,
    oldValue: unknown,
    newValue: unknown,
  ) {
    if (oldValue !== newValue) {
      this.render()
    }
  }

  disconnectedCallback() {
    this.#root?.unmount()
  }

  get db() {
    return this.#db
  }

  set db(db: WySQLInterface | undefined) {
    this.#db = db
    this.render()
  }

  get lightTheme() {
    return this.#lightTheme
  }

  set lightTheme(lightTheme: Extension | undefined) {
    this.#lightTheme = lightTheme
    this.render()
  }

  get darkTheme() {
    return this.#darkTheme
  }

  set darkTheme(darkTheme: Extension | undefined) {
    this.#darkTheme = darkTheme
    this.render()
  }

  render() {
    const border = this.hasAttribute('border')
      ? this.getAttribute('border') !== 'false'
      : undefined
    const theme = this.getAttribute('theme')
    const showTime = this.hasAttribute('show-time')
      ? this.getAttribute('show-time') !== 'false'
      : undefined
    const disableUpdateSchema = this.hasAttribute('disable-update-schema')
      ? this.getAttribute('disable-update-schema') !== 'false'
      : undefined

    const props: ReplProps = {
      db: this.#db!,
      border,
      lightTheme: this.#lightTheme,
      darkTheme: this.#darkTheme,
      theme: (theme as ReplTheme | null) || 'auto',
      showTime,
      disableUpdateSchema,
    }

    this.#root.render(
      <>
        {this.#db ? (
          <Repl {...props} />
        ) : (
          <div>wysql instance not provided</div>
        )}
      </>,
    )
  }
}

customElements.define('wysql-repl', WySQLREPL)
