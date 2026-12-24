import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    projects: [
      'packages/*',
      'apps/web',
      {
        root: 'apps/api',
        test: { name: '@payroll/api', include: ['test/**/*.test.ts'], exclude: ['test/db/**'] },
      },
      {
        root: 'apps/api',
        test: {
          name: 'database',
          include: ['test/db/**/*.test.ts'],
          globalSetup: ['test/db/global-setup.ts'],
        },
      },
    ],
  },
})
