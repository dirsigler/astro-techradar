import { defineConfig } from 'astro/config';
import techradar from '../../../index.ts';

export default defineConfig({
  integrations: [
    techradar({
      name: 'Custom Radar',
      title: 'Platform Tech Radar',
      subtitle: 'Mounted under a sub-path with locked dark theme.',
      basePath: '/techradar',
      logo: '/logo.svg',
      footer: '<strong>Platform Team</strong>',
      theme: 'catppuccin-mocha',
      color: {
        toggle: false,
        mode: 'dark',
      },
      search: {
        enabled: false,
      },
      feed: false,
      editing: {
        enabled: true,
        baseUrl: 'https://github.com/example/radar/edit/main/segments',
      },
      socialLinks: [
        {
          label: 'Portal',
          href: 'https://example.com/portal',
        },
      ],
    }),
  ],
});
