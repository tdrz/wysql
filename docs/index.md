---
# https://vitepress.dev/reference/default-theme-home-page
layout: home

hero:
  name: 'wysql'
  text: 'Embeddable MySQL'
  tagline: 'Run a real MySQL server locally in WASM, in Node.js and in the browser.<span class="hero-disclaimer">*Not affiliated with or endorsed by Oracle. MySQL is a trademark of Oracle Corporation.</span>'
  image:
    src: /img/brand/icon.svg
    alt: wysql
  actions:
    - theme: brand
      text: Get Started
      link: /docs/
    - theme: alt
      text: GitHub
      link: https://github.com/tdrz/wysql
    - theme: alt
      text: NPM
      link: https://www.npmjs.com/package/@tdrz/wysql

features:
  - title: Real MySQL
    details: A WASM build of the MySQL server itself, with InnoDB, transactions, JSON and the rest of its SQL.
  - title: Nothing to install
    details: One NPM package. No native binary, no container and no network connection to a server.
  - title: Familiar API
    details: Modelled on PGlite, with query, exec, transactions and data directory dumps.
---

<script setup>
import { onMounted } from 'vue'
import { defineClientComponent } from 'vitepress'
import { data as initialStarCount } from './count.data.ts'
import { data as initialDownloadCount } from './downloadCount.data.ts'
import { starCount, downloadCount } from './components/starCount.ts'
import { GITHUB_URL, NPM_URL } from './components/site.ts'

const Repl = defineClientComponent(() => {
  return import('./components/Repl.vue')
})

function toShortDecimal(x) {
  return x.toLocaleString('en-US', {
      // add suffixes for thousands, millions, and billions
      // the maximum number of decimal places to use
      maximumFractionDigits: 1,
      // specify the abbreviations to use for the suffixes
      notation: 'compact',
      compactDisplay: 'short'
    });
}

// Adds the icon and the counter to one of the hero buttons. Nothing is added
// for a count of 0, which is also what a failed lookup gives (the repository
// or the package is not public yet): the button stays a plain link.
async function renderCount({ href, iconClass, initialCount, getCount, format }) {
  const linkEl = document.querySelector(`.action a[href="${href}"]`)
  if (!linkEl) return

  const count = await getCount(initialCount)
  if (!(count > 0)) return

  let countEl = linkEl.querySelector('.count')

  if (!countEl) {
    countEl = document.createElement('span')
    countEl.classList.add('count')

    const icon = document.createElement('span')
    icon.classList.add(iconClass)
    linkEl.prepend(icon)

    Array.from(linkEl.childNodes)
      .filter(n => n.nodeType === Node.TEXT_NODE && n.textContent.trim())
      .forEach(n => {
        const span = document.createElement('span')
        span.classList.add('action-text')
        span.textContent = n.textContent
        n.replaceWith(span)
      })

    linkEl.append(countEl)
    linkEl.classList.add('with-count')
  }

  let currentCount = Math.max(count - 15, initialCount, 0)
  countEl.innerText = format(currentCount)
  const animateCount = () => {
    currentCount += 1;
    if (currentCount >= count) {
      currentCount = count;
      clearInterval(intervalId);
    }

    countEl.innerText = format(currentCount);
  };
  const intervalId = setInterval(animateCount, 64);
}

onMounted(async () => {
  if (typeof window !== 'undefined' && document.querySelector) {
    renderCount({
      href: GITHUB_URL,
      iconClass: 'vpi-social-github',
      initialCount: initialStarCount,
      getCount: starCount,
      format: (count) => `( ☆ ${toShortDecimal(count)} )`,
    })
    renderCount({
      href: NPM_URL,
      iconClass: 'vpi-social-npm',
      initialCount: initialDownloadCount,
      getCount: downloadCount,
      format: (count) => `( ⤓ ${toShortDecimal(count)}/wk )`,
    })
  }
});

</script>

<style>
  .actions a.with-count {
    display: flex;
    align-items: center;
  }
  .actions a.with-count :is(.vpi-social-github, .vpi-social-npm) {
    display: block;
    width: 1.22rem;
    height: 1.22rem;
    margin: 0 0.3rem 0 0;
    position: relative;
  }
  .actions a.with-count .count {
    margin-left: 0.25rem;
    min-width: 45px;
  }

  @media (max-width: 575px) {
    .actions a.with-count .action-text {
      display: none;
    }
    .actions {
      flex-wrap: nowrap !important;
      gap: 6px !important;
    }
    .actions .action .VPButton {
      padding: 0 12px !important;
      font-size: 13px !important;
    }
    .actions a.with-count .count {
      margin-left: 0.15rem;
      min-width: auto;
    }
  }
</style>

<style scoped>

  .try-it-now {
    margin-top: 3rem;
    display: flex;
    flex-direction: column;
  }

  .try-it-now .repl {
    width: 100%;
    margin-bottom: 1rem;
    height: 350px;
  }

  .info {
    text-align: center;
  }

  .link-btn {
    border-color: var(--vp-button-alt-border);
    color: var(--vp-button-alt-text);
    background-color: var(--vp-button-alt-bg);
    border-radius: 20px;
    padding: 0 20px;
    line-height: 38px;
    font-size: 14.5px;
    display: inline-block;
    border: 1px solid transparent;
    text-align: center;
    font-weight: 600;
    white-space: nowrap;
    transition: color 0.25s, border-color 0.25s, background-color 0.25s;
    text-decoration: none;
    margin-left: auto;
    margin-right: auto;
  }

  @media (min-width: 1000px) {
    .try-it-now .repl {
      height: auto;
      aspect-ratio: 1616 / 1080;
    }
  }
</style>

<div>
  <div class="try-it-now">
    <div class="info">
      <h3>Try wysql Now</h3>
      <p>
        This is a full MySQL server running in your browser.
        <br class="hide-xs" />
        Nothing you type leaves the page.
      </p>
    </div>
    <ClientOnly>
      <Repl class="repl" />
    </ClientOnly>
    <a class="link-btn" href="/repl/">
      Open the full page playground</a>
  </div>
</div>
