import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'TraceMark — Forensic PDF Protection',
    short_name: 'TraceMark',
    description: 'Automated forensic PDF watermarking and leak tracing.',
    start_url: '/dashboard',
    display: 'standalone',
    background_color: '#141627',
    theme_color: '#141627',
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  };
}
