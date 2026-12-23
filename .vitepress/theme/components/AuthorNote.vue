<script setup lang="ts">
// Who wrote these notes, shown once at the end of each study page. One quiet link, no call to
// action (gobinath.com docs/DESIGN.md §1). The link keeps the referrer so visits can be credited.
</script>

<template>
  <aside class="author-note" aria-label="About the author">
    <p>
      I’m Gobi, and these are my study notes. I earned thirteen certifications in ten months, around
      a full-time job and 5:15 AM training.
      <a
        href="https://gobinath.com/#w-0515"
        target="_blank"
        rel="noopener"
        data-umami-event="author-note-to-home"
      >Here’s a normal day</a>.
    </p>
  </aside>
</template>

<style scoped>
.author-note {
  margin-top: 2.5rem;
  padding: 0.25rem 0 0.25rem 1.25rem;
  border-left: 3px solid var(--vp-c-brand-1);
}

.author-note p {
  margin: 0;
  max-width: 34em;
  font-size: 1.0625rem;
  line-height: 1.6;
  color: var(--vp-c-text-1);
}

.author-note a {
  color: inherit;
  text-decoration: underline;
  text-decoration-color: var(--vp-c-brand-1);
  text-decoration-thickness: 2px;
  text-underline-offset: 4px;
}
</style>
