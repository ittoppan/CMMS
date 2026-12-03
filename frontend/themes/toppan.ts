// Copyright (c) Meta Platforms, Inc. and affiliates. — adapted for CMMS-TOPPAN

/**
 * TOPPAN Theme — custom Astryx theme
 *
 * Extends the neutral theme (grayscale spine + status colors) and overrides
 * only what differs: accent = TOPPAN blue (#0068B5) and typography = Sarabun.
 *
 * Sarabun is self-hosted via @font-face in app/globals.css, so no `url` is
 * needed here — just the family name + fallback stack.
 */

import {defineTheme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral';

export const toppanTheme = defineTheme({
  name: 'toppan',

  extends: neutralTheme,

  color: {
    accent: '#0068B5',
    neutralStyle: 'cool',
  },

  typography: {
    scale: {base: 14, ratio: 1.2},
    body: {
      family: 'Sarabun',
      fallbacks:
        '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
    },
    heading: {
      family: 'Sarabun',
      fallbacks:
        '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
      weights: {3: 'bold', 4: 'bold'},
    },
    code: {
      family: 'ui-monospace',
      fallbacks:
        '"SF Mono", Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
    },
  },

  // Override accent-related tokens to TOPPAN blue (light / dark).
  // Neutral theme's accent is near-black; replace with brand blue.
  tokens: {
    '--color-accent': ['#0068B5', '#3385c4'],
    '--color-accent-muted': ['rgba(0, 104, 181, 0.12)', 'rgba(51, 133, 196, 0.20)'],
    '--color-text-accent': ['#00508C', '#66a3d4'],
    '--color-icon-accent': ['#0068B5', '#66a3d4'],
    '--color-border-blue': ['#0068B5', '#66a3d4'],
    '--color-text-blue': ['#00508C', '#c7d3ff'],
  },
});

export default toppanTheme;
