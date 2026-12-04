<script setup>
import { onBeforeUnmount, ref } from 'vue'

const container = ref(null)
const sitekey = import.meta.env.VITE_TURNSTILE_SITE_KEY
let widget
let pending
let timer
let disposed = false
let loader

function finish(error, token) {
  clearTimeout(timer)
  if (!pending) return
  const { resolve, reject } = pending
  pending = null
  error ? reject(new Error(error)) : resolve(token)
}

async function load() {
  if (window.turnstile) return
  if (!loader) loader = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    script.async = true
    const timeout = setTimeout(() => { script.remove(); reject(new Error('Verification could not load.')) }, 15000)
    script.onload = () => { clearTimeout(timeout); resolve() }
    script.onerror = () => { clearTimeout(timeout); script.remove(); reject(new Error('Verification could not load.')) }
    document.head.append(script)
  }).catch(error => { loader = null; throw error })
  await loader
}

async function getToken() {
  if (!sitekey) throw new Error('The AI assistant is temporarily unavailable.')
  if (pending) throw new Error('Verification is already running.')
  await load()
  if (disposed || !container.value) throw new Error('Please reopen the AI assistant.')
  return new Promise((resolve, reject) => {
    pending = { resolve, reject }
    timer = setTimeout(() => finish('Verification timed out. Please try again.'), 120000)
    try {
      if (widget !== undefined) window.turnstile.remove(widget)
      widget = window.turnstile.render(container.value, {
        sitekey, action: 'study-assistant', execution: 'execute', appearance: 'interaction-only',
        callback: token => finish(null, token),
        'error-callback': () => { finish('Verification failed. Please try again.'); return true },
        'expired-callback': () => finish('Verification expired. Please try again.'),
        'timeout-callback': () => finish('Verification timed out. Please try again.'),
      })
      window.turnstile.execute(widget)
    } catch { finish('Verification could not start. Please try again.') }
  })
}

onBeforeUnmount(() => {
  disposed = true
  finish('Verification cancelled.')
  if (widget !== undefined) window.turnstile?.remove(widget)
})
defineExpose({ getToken })
</script>

<template>
  <div ref="container" aria-label="AI assistant verification"></div>
</template>
