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
    fill="none"
    class="hv-brand-mark"
    aria-hidden="true"
  >
    <defs>
      <radialGradient :id="`tile-${uid}`" cx="32%" cy="24%" r="86%">
        <stop offset="0%" stop-color="#0B5A34" />
        <stop offset="56%" stop-color="#032C19" />
        <stop offset="100%" stop-color="#021A0F" />
      </radialGradient>
      <radialGradient :id="`aura-${uid}`" cx="50%" cy="52%" r="48%">
        <stop offset="0%" stop-color="#F7DF9C" stop-opacity="0.14" />
        <stop offset="100%" stop-color="#F7DF9C" stop-opacity="0" />
      </radialGradient>
      <linearGradient :id="`paper-${uid}`" x1="80" y1="128" x2="424" y2="384" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#FFFDF8" />
        <stop offset="100%" stop-color="#EDE2CE" />
      </linearGradient>
      <linearGradient :id="`flap-${uid}`" x1="256" y1="136" x2="256" y2="296" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#FFFFFF" />
        <stop offset="100%" stop-color="#F2E7D3" />
      </linearGradient>
      <radialGradient :id="`wax-${uid}`" cx="38%" cy="32%" r="68%">
        <stop offset="0%" stop-color="#FF8138" />
        <stop offset="48%" stop-color="#FF4310" />
        <stop offset="100%" stop-color="#B81E00" />
      </radialGradient>
    </defs>

    <!-- Deep Editorial Evergreen Squircle Tile -->
    <rect x="16" y="16" width="480" height="480" rx="112" :fill="`url(#tile-${uid})`" />
    <rect
      x="32"
      y="32"
      width="448"
      height="448"
      rx="96"
      stroke="#E8C67A"
      stroke-opacity="0.3"
      stroke-width="6"
    />
    <circle cx="256" cy="264" r="196" :fill="`url(#aura-${uid})`" />

    <!-- Subtle Winter Starlight Accents -->
    <path
      d="M396 70 L403 91 L424 98 L403 105 L396 126 L389 105 L368 98 L389 91 Z"
      fill="#F7DF9C"
    />
    <circle cx="112" cy="412" r="6" fill="#F7DF9C" fill-opacity="0.52" />

    <!-- Soft Grounded Envelope Shadow -->
    <rect x="84" y="148" width="344" height="246" rx="40" fill="#01120A" fill-opacity="0.32" />

    <!-- Warm Linen Envelope ("Letters You Needed") -->
    <rect x="80" y="136" width="352" height="248" rx="40" :fill="`url(#paper-${uid})`" />
    <path
      d="M92 372 L216 264 M420 372 L296 264"
      stroke="#D7C8AF"
      stroke-width="8"
      stroke-linecap="round"
    />
    <path
      d="M88 164 L256 296 L424 164"
      fill="none"
      stroke="#032817"
      stroke-opacity="0.14"
      stroke-width="20"
      stroke-linejoin="round"
    />
    <path
      d="M96 140 H416 C424 140 428 148 422 156 L270 278 C262 284.4 250 284.4 242 278 L90 156 C84 148 88 140 96 140 Z"
      :fill="`url(#flap-${uid})`"
      stroke="#E3D5BD"
      stroke-width="4.8"
    />

    <!-- Sculpted Electric Holly-Vermilion Wax Seal -->
    <circle cx="256" cy="272" r="74" fill="#032817" fill-opacity="0.18" />
    <circle cx="256" cy="264" r="72" :fill="`url(#wax-${uid})`" />
    <circle cx="256" cy="264" r="54" stroke="#FFBE8A" stroke-opacity="0.54" stroke-width="5.6" />

    <!-- Stamped 4-Point North Star -->
    <path
      d="M256 226 L265.2 254.8 L294 264 L265.2 273.2 L256 302 L246.8 273.2 L218 264 L246.8 254.8 Z"
      fill="#FFF9EC"
    />
  </svg>
</template>

<style scoped>
.hv-brand-mark {
  display: block;
  flex-shrink: 0;
  filter: drop-shadow(0 4px 10px rgba(3, 40, 23, 0.16));
}
</style>
