import { vi } from 'bun:test';

// Bun test imports the poster without the app's build-time image metadata.
await vi.mock('@/app/hero.webp', () => ({
  default: {
    blurDataURL: 'data:image/webp;base64,UklGRg==',
    height: 464,
    src: '/_next/static/media/hero.mock.webp',
    width: 832,
  },
}));
