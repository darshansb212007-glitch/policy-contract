import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

const VIRTUAL_REPO_ID = 'virtual:python-repo-files';
const RESOLVED_VIRTUAL_REPO_ID = '\0' + VIRTUAL_REPO_ID;

const REPO_FILE_SPECS = [
  {
    path: 'app.py',
    language: 'python',
    description:
      'Streamlit UI + pypdf extraction + overlapping chunker + local FAISS IndexFlatIP + two-stage Gemini 3.5 Flash Lite RAG',
  },
  {
    path: 'evaluate.py',
    language: 'python',
    description:
      '15-question automated evaluation harness (10 answerable across 3 PDFs + 5 out-of-scope) with accuracy and hallucination rate reporting',
  },
  {
    path: 'requirements.txt',
    language: 'text',
    description: 'Pinned Python dependencies for reproducible local and container builds',
  },
  {
    path: '.env.example',
    language: 'dotenv',
    description: 'Environment variable template for GEMINI_API_KEY',
  },
  {
    path: '.gitignore',
    language: 'gitignore',
    description: 'Protects .env secrets, venv/, __pycache__/, and build artifacts from commits',
  },
  {
    path: 'Dockerfile',
    language: 'dockerfile',
    description: 'Hardened non-root Python 3.11-slim container with pre-cached all-MiniLM-L6-v2 weights',
  },
  {
    path: '.streamlit/config.toml',
    language: 'toml',
    description: 'Production Streamlit server configuration (XSRF, headless, telemetry disabled)',
  },
  {
    path: 'README.md',
    language: 'markdown',
    description: 'Architecture, tech-stack reasoning, design choices, security coverage, and setup guide',
  },
];

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'python-repo-virtual-module',
        resolveId(id: string) {
          if (id === VIRTUAL_REPO_ID) {
            return RESOLVED_VIRTUAL_REPO_ID;
          }
          return null;
        },
        load(id: string) {
          if (id !== RESOLVED_VIRTUAL_REPO_ID) {
            return null;
          }
          const files = REPO_FILE_SPECS.map((spec) => {
            const fullPath = path.resolve(__dirname, spec.path);
            const content = fs.existsSync(fullPath) ? fs.readFileSync(fullPath, 'utf-8') : '';
            return {
              path: spec.path,
              language: spec.language,
              description: spec.description,
              lineCount: content.split('\n').length,
              sizeBytes: Buffer.byteLength(content, 'utf-8'),
              content,
            };
          });
          return `export const REPO_FILES = ${JSON.stringify(files)};`;
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
