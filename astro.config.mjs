// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import starlightLlmsTxt from 'starlight-llms-txt';
import { unified } from '@astrojs/markdown-remark';
import { rehypeBaseLinks } from './plugins/rehype-base-links.mjs';

// The site is served from GitHub Pages at https://docs.ponchopay.com/ (public/CNAME). The agent
// prompt and llms.txt use this URL, so keep it the public address. To build for another host,
// such as the GitHub Pages URL https://ponchocare.github.io/ponchopay-api-docs/, set SITE_URL and
// BASE_PATH ("/ponchopay-api-docs").
const site = process.env.SITE_URL ?? 'https://docs.ponchopay.com';
const base = process.env.BASE_PATH ?? '/';

export default defineConfig({
  site,
  base,
  trailingSlash: 'always',
  markdown: {
    // Lets content use root-relative links ("/endpoints/initiate-payment/") whatever the base is.
    processor: unified({ rehypePlugins: [[rehypeBaseLinks, { base }]] }),
  },
  integrations: [
    starlight({
      title: 'PonchoPay Docs',
      description:
        'Integrate PonchoPay payments, recurring payments and webhooks: Card, Tax-Free Childcare and Childcare Vouchers in one checkout.',
      logo: {
        light: './src/assets/logo-light.svg',
        dark: './src/assets/logo-dark.svg',
        alt: 'PonchoPay',
        replacesTitle: true,
      },
      favicon: '/favicon.svg',
      customCss: ['./src/styles/fonts.css', './src/styles/theme.css'],
      head: [
        // Gellix comes from pay.ponchopay.com (see src/styles/fonts.css): connect early.
        { tag: 'link', attrs: { rel: 'preconnect', href: 'https://pay.ponchopay.com', crossorigin: '' } },
      ],
      social: [
        { icon: 'github', label: 'GitHub', href: 'https://github.com/ponchocare' },
        { icon: 'email', label: 'Email support', href: 'mailto:support@ponchopay.com' },
      ],
      editLink: {
        baseUrl: 'https://github.com/ponchocare/ponchopay-api-docs/edit/main/',
      },
      lastUpdated: true,
      // /llms.txt, /llms-full.txt and /llms-small.txt for AI coding agents.
      // See /getting-started/ai-agents/.
      plugins: [
        starlightLlmsTxt({
          projectName: 'PonchoPay Developer Docs',
          details: [
            'PonchoPay takes UK childcare payments (Card, Pay by Bank, Tax-Free Childcare, Childcare Vouchers) in one hosted checkout.',
            '',
            '- Build against demo (https://demo.ponchopay.com/) before production (https://pay.ponchopay.com/).',
            '- Amounts are integers in pence.',
            '- Change order state only from signed webhooks, never from redirects.',
            '- Webhook signatures are URL-safe Base64 HMAC-SHA256 of the raw body, without padding.',
          ].join('\n'),
          // The agent prompt is for people to copy, not for agents reading the docs to follow.
          customSelectors: { all: ['.pp-agent-prompt'] },
          // Keep <details> in llms-small.txt: nested parameters (child schemas) are inside them.
          minify: { details: false },
          promote: ['index*', 'getting-started/**'],
          demote: ['objects/**'],
        }),
      ],
      sidebar: [
        {
          label: 'Get started',
          items: [
            { label: 'Introduction', slug: 'getting-started/introduction' },
            { label: 'Integrate with an AI agent', slug: 'getting-started/ai-agents' },
            { label: 'Authentication', slug: 'getting-started/authentication' },
            { label: 'Payment lifecycle', slug: 'getting-started/payment-lifecycle' },
            { label: 'Subscription lifecycle', slug: 'getting-started/subscription-lifecycle' },
            { label: 'Testing', slug: 'getting-started/testing' },
          ],
        },
        {
          label: 'SDKs',
          items: [{ autogenerate: { directory: 'sdks' } }],
        },
        {
          label: 'Endpoints',
          items: [{ autogenerate: { directory: 'endpoints' } }],
        },
        {
          label: 'Webhooks',
          items: [
            { label: 'Overview', slug: 'webhooks/overview' },
            { autogenerate: { directory: 'webhooks/events' } },
          ],
        },
        {
          label: 'Redirects',
          items: [{ autogenerate: { directory: 'redirects' } }],
        },
        {
          label: 'Objects',
          collapsed: true,
          items: [{ autogenerate: { directory: 'objects' } }],
        },
      ],
    }),
  ],
});
