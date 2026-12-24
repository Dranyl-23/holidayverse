<script setup lang="ts">
import { useId } from 'vue';

withDefaults(
  defineProps<{
    size?: number;
  }>(),
  {
    size: 32,
  },
);

const uid = useId();
</script>

<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 512 512"
    class="hv-brand-mark"
    aria-hidden="true"
  >
    <defs>
      <radialGradient :id="`bg-${uid}`" cx="32%" cy="24%" r="82%">
        <stop offset="0%" stop-color="#0a5230" />
        <stop offset="52%" stop-color="#03311c" />
        <stop offset="100%" stop-color="#021f12" />
      </radialGradient>
      <radialGradient :id="`aura-${uid}`" cx="50%" cy="50%" r="48%">
        <stop offset="0%" stop-color="#ff7a24" stop-opacity="0.34" />
        <stop offset="55%" stop-color="#ff4310" stop-opacity="0.1" />
        <stop offset="100%" stop-color="#ff4310" stop-opacity="0" />
      </radialGradient>
      <linearGradient :id="`glass-${uid}`" x1="18%" y1="12%" x2="84%" y2="88%">
        <stop offset="0%" stop-color="#ffb129" />
        <stop offset="44%" stop-color="#ff5314" />
        <stop offset="100%" stop-color="#cf2300" />
      </linearGradient>
      <linearGradient :id="`gloss-${uid}`" x1="20%" y1="0%" x2="72%" y2="100%">
        <stop offset="0%" stop-color="#fff4db" stop-opacity="0.72" />
        <stop offset="48%" stop-color="#ffd08a" stop-opacity="0.16" />
        <stop offset="100%" stop-color="#ffffff" stop-opacity="0" />
      </linearGradient>
      <radialGradient :id="`core-${uid}`" cx="42%" cy="38%" r="60%">
        <stop offset="0%" stop-color="#fffdf8" />
        <stop offset="72%" stop-color="#f8efe0" />
        <stop offset="100%" stop-color="#ebd5b5" />
      </radialGradient>
    </defs>

    <rect x="12" y="12" width="488" height="488" rx="116" :fill="`url(#bg-${uid})`" />
    <rect
      x="22"
      y="22"
      width="468"
      height="468"
      rx="106"
      fill="none"
      stroke="#e8c67a"
      stroke-opacity="0.3"
      stroke-width="5"
    />
    <circle cx="256" cy="256" r="196" :fill="`url(#aura-${uid})`" />
    <path
      d="M396 96 L402 114 L420 120 L402 126 L396 144 L390 126 L372 120 L390 114 Z"
      fill="#fff6e3"
      fill-opacity="0.85"
    />
    <circle cx="118" cy="396" r="10" fill="#f0c76e" fill-opacity="0.68" />

    <g transform="translate(256 256) rotate(-12)">
      <g :fill="`url(#glass-${uid})`">
        <rect x="-38" y="-158" width="76" height="316" rx="38" />
        <rect x="-38" y="-158" width="76" height="316" rx="38" transform="rotate(60)" />
        <rect x="-38" y="-158" width="76" height="316" rx="38" transform="rotate(120)" />
      </g>
      <rect x="-22" y="-142" width="22" height="106" rx="11" :fill="`url(#gloss-${uid})`" />
      <rect
        x="-22"
        y="-142"
        width="20"
        height="96"
        rx="10"
        :fill="`url(#gloss-${uid})`"
        transform="rotate(-60)"
        opacity="0.7"
      />
      <rect
        x="-22"
        y="-142"
        width="20"
        height="92"
        rx="10"
        :fill="`url(#gloss-${uid})`"
        transform="rotate(60)"
        opacity="0.55"
      />
      <circle cx="0" cy="0" r="44" :fill="`url(#core-${uid})`" />
    </g>
  </svg>
</template>

<style scoped>
.hv-brand-mark {
  display: block;
  flex-shrink: 0;
  filter: drop-shadow(0 4px 10px rgba(3, 40, 23, 0.16));
}
</style>
