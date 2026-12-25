<script setup lang="ts">
import { ArrowLeft, Compass, Home, Sparkles } from '@lucide/vue';
import { RouterLink, useRouter } from 'vue-router';
import HvBrandMark from '@/components/ui/HvBrandMark.vue';

const router = useRouter();

function goBackSafely(): void {
  if (typeof window !== 'undefined' && window.history.length > 1) {
    router.back();
  } else {
    void router.push('/');
  }
}
</script>

<template>
  <div class="hv-404-page">
    <header class="hv-404-nav">
      <RouterLink to="/" class="hv-wordmark">
        <HvBrandMark :size="34" />
        <span class="hv-wordmark-text">
          <span class="hv-wordmark-serif">HolidayVerse</span>
        </span>
      </RouterLink>

      <RouterLink to="/" class="hv-pill-btn hv-pill-btn--primary">
        <Home :size="16" aria-hidden="true" />
        <span>Return to Village</span>
      </RouterLink>
    </header>

    <main class="hv-404-main">
      <section class="hv-404-card" aria-labelledby="not-found-heading">
        <div class="hv-404-stars" aria-hidden="true" />

        <div class="hv-404-badge">
          <Compass :size="15" aria-hidden="true" />
          <span>PAGE NOT FOUND</span>
        </div>

        <p class="hv-404-code" aria-hidden="true">404</p>

        <h1 id="not-found-heading" class="hv-404-title">
          Looks Like You Wandered Off the Snowy Path
        </h1>

        <p class="hv-404-copy">
          We couldn’t find the page you were looking for. It may have moved, or the link might have
          a small typo — let’s bring you back to the warmth of the village.
        </p>

        <div class="hv-404-actions">
          <RouterLink to="/" class="hv-pill-btn hv-pill-btn--accent">
            <Sparkles :size="16" aria-hidden="true" />
            <span>Back to Christmas Village</span>
          </RouterLink>

          <button type="button" class="hv-pill-btn hv-pill-btn--ghost" @click="goBackSafely">
            <ArrowLeft :size="16" aria-hidden="true" />
            <span>Go Back</span>
          </button>
        </div>
      </section>
    </main>

    <footer class="hv-404-footer">
      <span>HolidayVerse 2026 · Christmas &amp; New Year Village</span>
    </footer>
  </div>
</template>

<style scoped>
.hv-404-page {
  min-height: 100dvh;
  background-color: var(--hv-bg-cream);
  color: var(--hv-ink-body);
  display: flex;
  flex-direction: column;
}

.hv-404-nav {
  width: 100%;
  max-width: var(--hv-container-max);
  margin: 0 auto;
  padding: 1.25rem var(--hv-space-5);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.hv-wordmark {
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  color: var(--hv-ink-primary);
  text-decoration: none;
}

.hv-wordmark:hover {
  text-decoration: none;
}

.hv-wordmark-text {
  display: inline-flex;
  align-items: baseline;
  gap: 0.16rem;
}

.hv-wordmark-serif {
  font-family: var(--hv-font-editorial);
  font-size: clamp(1.38rem, 4.3vw, 1.9rem);
  line-height: 1;
  color: var(--hv-ink-primary);
  white-space: nowrap;
}

.hv-404-main {
  flex: 1;
  display: grid;
  place-items: center;
  padding: clamp(1.5rem, 4vw, 3rem) var(--hv-space-5);
}

.hv-404-card {
  position: relative;
  overflow: hidden;
  width: 100%;
  max-width: 720px;
  border-radius: var(--hv-radius-xl);
  padding: clamp(2.5rem, 6vw, 4.25rem) clamp(1.5rem, 5vw, 3.5rem);
  background:
    radial-gradient(circle at 20% 15%, rgba(0, 184, 101, 0.24), transparent 46%),
    radial-gradient(circle at 82% 88%, rgba(255, 67, 16, 0.16), transparent 48%),
    linear-gradient(145deg, var(--hv-bg-emerald-deep) 0%, var(--hv-bg-emerald-mid) 100%);
  color: var(--hv-ink-on-dark);
  box-shadow: var(--hv-shadow-elevated);
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 1.15rem;
}

.hv-404-stars {
  position: absolute;
  inset: 0;
  background-image:
    radial-gradient(2px 2px at 14% 22%, rgba(255, 248, 232, 0.7), transparent),
    radial-gradient(2px 2px at 84% 18%, rgba(255, 248, 232, 0.65), transparent),
    radial-gradient(1.5px 1.5px at 72% 36%, rgba(168, 242, 207, 0.65), transparent),
    radial-gradient(1.5px 1.5px at 26% 74%, rgba(255, 248, 232, 0.5), transparent),
    radial-gradient(2px 2px at 88% 72%, rgba(255, 212, 148, 0.55), transparent);
  pointer-events: none;
}

.hv-404-badge {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.38rem 0.95rem;
  border-radius: var(--hv-radius-pill);
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.18);
  color: var(--hv-brand-emerald-bright);
  font-size: var(--hv-text-xs);
  font-weight: 700;
  letter-spacing: 0.1em;
}

.hv-404-code {
  position: relative;
  font-family: var(--hv-font-editorial);
  font-size: clamp(4.75rem, 13vw, 7.5rem);
  line-height: 0.92;
  color: var(--hv-bg-cream);
  letter-spacing: -0.02em;
}

.hv-404-title {
  position: relative;
  font-size: clamp(1.65rem, 3.4vw, 2.35rem);
  color: var(--hv-ink-on-dark);
  max-width: 520px;
}

.hv-404-copy {
  position: relative;
  font-size: var(--hv-text-base);
  color: var(--hv-ink-on-dark-muted);
  max-width: 480px;
  line-height: 1.65;
}

.hv-404-actions {
  position: relative;
  margin-top: 0.5rem;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.75rem;
}

.hv-pill-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  min-height: 44px;
  padding: 0.65rem 1.35rem;
  border-radius: var(--hv-radius-pill);
  border: 1px solid transparent;
  font-size: var(--hv-text-sm);
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
  flex-shrink: 0;
  text-decoration: none;
  transition:
    background-color 160ms ease,
    border-color 160ms ease;
}

.hv-pill-btn:hover {
  text-decoration: none;
}

.hv-pill-btn--primary {
  background: var(--hv-brand-green);
  color: var(--hv-ink-on-brand);
}

.hv-pill-btn--primary:hover {
  background: var(--hv-brand-green-hover);
}

.hv-pill-btn--accent {
  background: var(--hv-accent-vermilion);
  color: #ffffff;
}

.hv-pill-btn--accent:hover {
  background: #e6390b;
}

.hv-pill-btn--ghost {
  background: rgba(255, 255, 255, 0.08);
  border-color: rgba(255, 255, 255, 0.28);
  color: var(--hv-ink-on-dark);
}

.hv-pill-btn--ghost:hover {
  background: rgba(255, 255, 255, 0.16);
}

.hv-404-footer {
  padding: 1.25rem var(--hv-space-5) max(1.75rem, env(safe-area-inset-bottom));
  text-align: center;
  font-size: var(--hv-text-xs);
  color: var(--hv-ink-muted);
}

@media (max-width: 600px) {
  .hv-404-nav {
    padding: 0.85rem 1rem;
    gap: 0.65rem;
  }

  .hv-404-nav :deep(.hv-brand-mark) {
    width: 28px;
    height: 28px;
  }

  .hv-404-nav .hv-pill-btn {
    min-height: 40px;
    padding: 0.48rem 0.9rem;
    font-size: 0.8rem;
  }

  .hv-404-main {
    padding: 1.25rem 1rem;
  }

  .hv-404-actions {
    flex-direction: column;
    align-items: stretch;
    width: 100%;
  }

  .hv-404-actions .hv-pill-btn {
    width: 100%;
    min-height: 46px;
  }
}
</style>
