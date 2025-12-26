import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    port: 3000,
    open: true,
    cors: true,
  },
  optimizeDeps: {
    include: [
      '@cornerstonejs/core',
      '@cornerstonejs/tools',
      '@cornerstonejs/dicom-image-loader',
      '@cornerstonejs/nifti-volume-loader',
      '@cornerstonejs/polymorphic-segmentation',
    ],
  },
  build: {
    target: 'esnext',
    outDir: 'dist',
    assetsDir: 'assets',
    rollupOptions: {
      output: {
        manualChunks: {
          'cornerstone-core': ['@cornerstonejs/core'],
          'cornerstone-tools': ['@cornerstonejs/tools'],
          'cornerstone-loaders': [
            '@cornerstonejs/dicom-image-loader',
            '@cornerstonejs/nifti-volume-loader',
          ],
        },
      },
    },
  },
});
