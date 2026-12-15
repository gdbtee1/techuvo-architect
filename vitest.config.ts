import { defineConfig, configDefaults } from 'vitest/config';

export default defineConfig({
  test: {
    exclude: [
      ...configDefaults.exclude,
      '**/backups/**',
      '**/dist/**',
      '**/node_modules/**',
    ],
  },
});
