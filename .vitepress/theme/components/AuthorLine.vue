<script setup lang="ts">
// Who wrote these notes, in one line under the title. AuthorNote tells the longer version at the end.
// No call to action (gobinath.com docs/DESIGN.md §1). The link keeps the referrer so visits can be credited.
</script>

<template>
  <p class="author-line">
    Written by Gobi around a full-time job and
    <a
      href="https://gobinath.com/#w-0515"
      target="_blank"
      rel="noopener"
      data-umami-event="author-line-to-home"
    >5:15 AM training</a>.
  </p>
</template>

<style scoped>
.author-line {
  margin: 0.75rem 0 1.25rem;
  font-size: 1rem;
  line-height: 1.5;
  color: var(--vp-c-text-2);
}

.author-line a {
  color: inherit;
}
</style>
