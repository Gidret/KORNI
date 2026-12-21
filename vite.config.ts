import { casePages } from './src/cases/template.ts'
import { projects } from './src/data/projects.ts'
import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
  plugins: [
    casePages(),
    {
      name: 'preserve-scene-on-return',
      apply: 'build',
      // Vite replaces the entry script, dropping its render blocker. The
      // home scene must be restored before Chrome snapshots the incoming page.
      transformIndexHtml(html, ctx) {
        if (ctx.path !== '/index.html') return
        return html.replace('<script type="module"', '<script type="module" blocking="render"')
      },
    },
  ],
  server: {
    host: '127.0.0.1',
    fs: { deny: ['**/.env*', '**/*.{crt,pem}', '**/.git/**', '**/reference/**', '**/tests/**'] },
  },
  preview: { host: '127.0.0.1' },
  build: {
    target: 'es2022',
    modulePreload: false,
    rolldownOptions: {
      input: ['index.html', ...projects.map((p) => 'projects/' + p.id + '/index.html')],
    },
  },
})
