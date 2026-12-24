import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { defineConfig } from 'vitepress'
import { buildLlmsTxt } from './llms'

const hostname = 'https://notes.gobinath.com'

export default defineConfig({
  title: "Tech Certification Study Notes",
  // Short ending so titles fit in search results; scripts/smoke-check.mjs enforces 70 characters
  titleTemplate: ':title | Study Notes',
  description: "Comprehensive study notes for various technology certifications",

  // Dark by default for every visitor, with the toggle to switch to light (docs/DESIGN.md §3 on gobinath.com)
  appearance: 'dark',

  // Render pages dark so the site is dark without JavaScript too; the head script removes it for light.
  transformHtml(code) {
    return code.replace(/<html(\s[^>]*)?>/, (tag) =>
      /class="/.test(tag) ? tag.replace('class="', 'class="dark ') : tag.replace('<html', '<html class="dark"'))
  },

  vite: {
    build: {
      target: 'esnext'
    }
  },

  // Exclude repository files from VitePress processing
  srcExclude: ['**/README.md', '**/CONTRIBUTING.md', '**/ADDING_CERTIFICATIONS.md', '.templates/**/*.md'],

  // Clean URLs without .html extension
  cleanUrls: true,

  // SEO: Enable sitemap generation
  sitemap: {
    hostname
  },

  // List the study pages for AI tools at /llms.txt, built from each page's title and description
  async buildEnd({ outDir }) {
    await writeFile(join(outDir, 'llms.txt'), await buildLlmsTxt(hostname))
  },

  // SEO: Add canonical URL, Schema, and OG Images per page
  transformPageData(pageData) {
    const canonicalUrl = `${hostname}/${pageData.relativePath}`
      .replace(/index\.md$/, '')
      .replace(/\.md$/, '')

    pageData.frontmatter.head ??= []
    pageData.frontmatter.head.push([
      'link',
      { rel: 'canonical', href: canonicalUrl }
    ])

    // Dynamic OG Image Logic
    let ogImage = 'https://notes.gobinath.com/og-image.png'; // Default

    if (pageData.relativePath.includes('certifications/')) {
      const certDir = pageData.relativePath.split('/').slice(0, -1).join('/');
      // Construct specific OG image URL
      // We assume the user creates og-image.png in the cert folder.
      ogImage = `https://notes.gobinath.com/${certDir.replace('index.md', '')}/og-image.png`.replace('//og', '/og');

      // Describe each certification's overview page. LearningResource, not Course: these are free notes,
      // and Course expects class dates and prices. certifications/index.md is only a redirect.
      if (pageData.relativePath.endsWith('/index.md') && pageData.relativePath !== 'certifications/index.md') {
        const notesSchema = {
          "@context": "https://schema.org",
          "@type": "LearningResource",
          "name": pageData.title,
          "description": pageData.description,
          "url": canonicalUrl,
          "learningResourceType": "Study notes",
          "inLanguage": "en",
          "isAccessibleForFree": true,
          "author": {
            "@type": "Person",
            "name": "Gobinath",
            "url": "https://gobinath.com"
          }
        };
        pageData.frontmatter.head.push([
          'script',
          { type: 'application/ld+json' },
          JSON.stringify(notesSchema)
        ]);
      }
    }

    // Inject the decided OG Image (prevents duplicates from global config)
    pageData.frontmatter.head.push(
      ['meta', { property: 'og:image', content: ogImage }],
      ['meta', { name: 'twitter:image', content: ogImage }]
    );
  },

  // Head tags for SEO
  head: [
    // GitHub Pages does not apply Cloudflare's _headers file. Meta CSP covers documents.
    ['meta', { 'http-equiv': 'Content-Security-Policy', content: "default-src 'self'; script-src 'self' 'unsafe-inline' https://cloud.umami.is https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; connect-src 'self' https://gemini-proxy.gobinathm.workers.dev https://gateway.umami.is https://cloud.umami.is https://challenges.cloudflare.com; img-src 'self' data: https:; font-src 'self' data:; media-src 'self' blob:; object-src 'none'; frame-src https://challenges.cloudflare.com https://open.spotify.com https://creators.spotify.com; base-uri 'self'; form-action 'self'" }],
    ['meta', { name: 'referrer', content: 'strict-origin-when-cross-origin' }],
    ['link', { rel: 'icon', href: '/favicon.ico' }],
    ['meta', { name: 'robots', content: 'index, follow' }],
    ['meta', { name: 'theme-color', content: '#0b0b0a' }],
    // Theme: dark by default for every visitor (gobinath.com docs/DESIGN.md §3). The <html> is rendered
    // with class="dark" (see transformHtml) so it is dark without JavaScript; this removes it before
    // paint only if the visitor chose light.
    ['script', {}, `;(function(){try{var p=localStorage.getItem('vitepress-theme-appearance');var l=p==='light'||(p==='auto'&&!matchMedia('(prefers-color-scheme: dark)').matches);if(l){document.documentElement.classList.remove('dark');document.querySelector('meta[name="theme-color"]').content='#f7f6f0'}}catch(e){}})()`],
    ['meta', { property: 'og:type', content: 'website' }],
    ['meta', { property: 'og:locale', content: 'en' }],
    ['meta', { property: 'og:site_name', content: 'Tech Certification Study Notes' }],
    // Global OG Image handled dynamically in transformPageData to allow overrides
    ['meta', { property: 'og:image:width', content: '1200' }],
    ['meta', { property: 'og:image:height', content: '630' }],
    ['meta', { property: 'og:image:alt', content: 'Tech Certification Study Notes - Your journey to certification success' }],
    ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
    ['meta', { name: 'twitter:image:alt', content: 'Tech Certification Study Notes - Your journey to certification success' }],

    // Website Schema (Global)
    ['script', { type: 'application/ld+json' }, JSON.stringify({
      "@context": "https://schema.org",
      "@type": "WebSite",
      "name": "Tech Certification Study Notes",
      "url": "https://notes.gobinath.com/"
    })],

    // Fonts: Archivo, Newsreader, JetBrains Mono, self-hosted through Fontsource (imported in theme/index.ts)

    // Umami Analytics (Privacy-First)
    ['link', { rel: 'preconnect', href: 'https://gateway.umami.is' }],
    ['script', {
      defer: '',
      src: 'https://cloud.umami.is/script.js',
      'data-website-id': '52b95d7a-5cf9-4278-a601-63b61c782c1f'
    }]
  ],

  themeConfig: {
    // Logo and site title
    logo: '/logo.svg',
    siteTitle: 'Study Notes',
    hostname,

    // Navigation
    nav: [
      // rel: VitePress defaults to noreferrer, which hides from gobinath.com that a visit came from here
      { text: 'Home', link: 'https://gobinath.com', rel: 'noopener' },
      { text: 'Thoughts', link: 'https://thoughts.gobinath.com', rel: 'noopener' },
      {
        text: 'Microsoft',
        items: [
          {
            text: 'Azure',
            items: [
              { text: 'AB-100: Agentic AI Business Solutions Architect', link: '/certifications/azure/ab-100/' },
              { text: 'AB-730: AI Business Professional', link: '/certifications/azure/ab-730/' },
              { text: 'AB-731: AI Transformation Leader', link: '/certifications/azure/ab-731/' },
              { text: 'AI-900: Azure AI Fundamentals', link: '/certifications/azure/ai-900/' },
              { text: 'AI-102: Azure AI Engineer Associate', link: '/certifications/azure/ai-102/' },
              { text: 'DP-800: SQL AI Developer Associate (beta)', link: '/certifications/azure/dp-800/' },
            ]
          },
          {
            text: 'GitHub',
            items: [
              { text: 'GH-900: Fundamentals', link: '/certifications/github/gh-900/' },
              { text: 'GH-100: Administration', link: '/certifications/github/gh-100/' },
              { text: 'GH-200: Actions', link: '/certifications/github/gh-actions/' },
              { text: 'GH-300: Copilot', link: '/certifications/github/gh-300/' },
              { text: 'GH-500: Advanced Security', link: '/certifications/github/gh-500/' },
            ]
          }
        ]
      },
      {
        text: 'AWS',
        items: [
          { text: 'AIP-C01: GenAI Developer Professional', link: '/certifications/aws/aip-c01/' },
          { text: 'MLA-C01: Machine Learning Engineer', link: '/certifications/aws/mla-c01/' },
          { text: 'AIF-C01: AI Practitioner', link: '/certifications/aws/aif-c01/' },
          { text: 'CLF-C02: Cloud Practitioner', link: '/certifications/aws/clf-c02/' }
        ]
      },
      {
        text: 'Google Cloud',
        items: [
          { text: 'GCP-GAIL: Generative AI Leader', link: '/certifications/google-cloud/gen-ai-leader/' }
        ]
      },
      { text: 'Exam Playbook', link: '/resources/exam-prep-guide' }
    ],

    // Sidebar navigation
    sidebar: {
      '/certifications/': [
        {
          text: '🔷 Microsoft Certifications',
          collapsed: true,
          items: [
            {
              text: 'AB-100: Agentic AI Business Solutions Architect',
              collapsed: true,
              items: [
                { text: 'Overview', link: '/certifications/azure/ab-100/' },
                { text: 'Domain 1: Plan AI-powered Business Solutions', link: '/certifications/azure/ab-100/domain-1' },
                { text: 'Domain 2: Design AI-powered Business Solutions', link: '/certifications/azure/ab-100/domain-2' },
                { text: 'Domain 3: Deploy AI-powered Business Solutions', link: '/certifications/azure/ab-100/domain-3' },
                { text: 'Exam Guide', link: '/certifications/azure/ab-100/exam-guide' },
                { text: 'Cheatsheet', link: '/certifications/azure/ab-100/cheatsheet' }
              ]
            },
            {
              text: 'AB-730: AI Business Professional',
              collapsed: true,
              items: [
                { text: 'Overview', link: '/certifications/azure/ab-730/' },
                { text: 'Domain 1: Fundamentals', link: '/certifications/azure/ab-730/domain-1' },
                { text: 'Domain 2: Prompts', link: '/certifications/azure/ab-730/domain-2' },
                { text: 'Domain 3: Content', link: '/certifications/azure/ab-730/domain-3' },
                { text: 'Exam Guide', link: '/certifications/azure/ab-730/exam-guide' },
                { text: 'Cheatsheet', link: '/certifications/azure/ab-730/cheatsheet' }
              ]
            },
            {
              text: 'AB-731: AI Transformation Leader',
              collapsed: true,
              items: [
                { text: 'Overview', link: '/certifications/azure/ab-731/' },
                { text: 'Domain 1: Business Value', link: '/certifications/azure/ab-731/domain-1' },
                { text: 'Domain 2: MS AI Solutions', link: '/certifications/azure/ab-731/domain-2' },
                { text: 'Domain 3: Adoption', link: '/certifications/azure/ab-731/domain-3' },
                { text: 'Exam Guide', link: '/certifications/azure/ab-731/exam-guide' },
                { text: 'Cheatsheet', link: '/certifications/azure/ab-731/cheatsheet' }
              ]
            },
            {
              text: 'AI-900: Azure AI Fundamentals',
              collapsed: true,
              items: [
                { text: 'Overview', link: '/certifications/azure/ai-900/' },
                { text: 'Domain 1: AI Workloads', link: '/certifications/azure/ai-900/domain-1' },
                { text: 'Domain 2: Machine Learning', link: '/certifications/azure/ai-900/domain-2' },
                { text: 'Domain 3: Computer Vision', link: '/certifications/azure/ai-900/domain-3' },
                { text: 'Domain 4: NLP Workloads', link: '/certifications/azure/ai-900/domain-4' },
                { text: 'Domain 5: Generative AI', link: '/certifications/azure/ai-900/domain-5' },
                { text: 'Exam Guide', link: '/certifications/azure/ai-900/exam-guide' },
                { text: 'Cheatsheet', link: '/certifications/azure/ai-900/cheatsheet' },
                { text: 'Exam Tips', link: '/certifications/azure/ai-900/exam-tips' }
              ]
            },
            {
              text: 'AI-102: Azure AI Engineer Associate',
              collapsed: true,
              items: [
                { text: 'Overview', link: '/certifications/azure/ai-102/' },
                { text: 'Domain 1: Plan & Manage', link: '/certifications/azure/ai-102/domain-1' },
                { text: 'Domain 2: Content Moderation', link: '/certifications/azure/ai-102/domain-2' },
                { text: 'Domain 3: Computer Vision', link: '/certifications/azure/ai-102/domain-3' },
                { text: 'Domain 4: NLP Solutions', link: '/certifications/azure/ai-102/domain-4' },
                { text: 'Domain 5: Generative AI', link: '/certifications/azure/ai-102/domain-5' },
                { text: 'Domain 6: Doc Intelligence', link: '/certifications/azure/ai-102/domain-6' },
                { text: 'Exam Guide', link: '/certifications/azure/ai-102/exam-guide' },
                { text: 'Cheatsheet', link: '/certifications/azure/ai-102/cheatsheet' }
              ]
            },
            {
              text: 'DP-800: SQL AI Developer Associate (beta)',
              collapsed: true,
              items: [
                { text: 'Overview', link: '/certifications/azure/dp-800/' },
                { text: 'Domain 1: Design & Develop', link: '/certifications/azure/dp-800/domain-1' },
                { text: 'Domain 2: Secure, Optimize & Deploy', link: '/certifications/azure/dp-800/domain-2' },
                { text: 'Domain 3: AI Capabilities', link: '/certifications/azure/dp-800/domain-3' },
                { text: 'Exam Guide', link: '/certifications/azure/dp-800/exam-guide' },
                { text: 'Cheatsheet', link: '/certifications/azure/dp-800/cheatsheet' }
              ]
            },
            {
              text: 'GH-900: GitHub Foundations',
              collapsed: true,
              items: [
                { text: 'Overview', link: '/certifications/github/gh-900/' },
                { text: 'Domain 1: Intro to Git & GitHub', link: '/certifications/github/gh-900/domain-1' },
                { text: 'Domain 2: Repositories', link: '/certifications/github/gh-900/domain-2' },
                { text: 'Domain 3: Collaboration', link: '/certifications/github/gh-900/domain-3' },
                { text: 'Domain 4: Modern Development', link: '/certifications/github/gh-900/domain-4' },
                { text: 'Domain 5: Project Management', link: '/certifications/github/gh-900/domain-5' },
                { text: 'Domain 6: Security & Admin', link: '/certifications/github/gh-900/domain-6' },
                { text: 'Domain 7: GitHub Community', link: '/certifications/github/gh-900/domain-7' },
                { text: 'Exam Guide', link: '/certifications/github/gh-900/exam-guide' },
                { text: 'Cheatsheet', link: '/certifications/github/gh-900/cheatsheet' },
                { text: 'Exam Tips', link: '/certifications/github/gh-900/exam-tips' }
              ]
            },
            {
              text: 'GH-100: GitHub Administration',
              collapsed: true,
              items: [
                { text: 'Overview', link: '/certifications/github/gh-100/' },
                { text: 'Domain 1: Support GitHub Enterprise', link: '/certifications/github/gh-100/domain-1' },
                { text: 'Domain 2: User Identities & Auth', link: '/certifications/github/gh-100/domain-2' },
                { text: 'Domain 3: Deployment & Licensing', link: '/certifications/github/gh-100/domain-3' },
                { text: 'Domain 4: Access & Permissions', link: '/certifications/github/gh-100/domain-4' },
                { text: 'Domain 5: Secure Development', link: '/certifications/github/gh-100/domain-5' },
                { text: 'Domain 6: GitHub Actions', link: '/certifications/github/gh-100/domain-6' },
                { text: 'Exam Guide', link: '/certifications/github/gh-100/exam-guide' },
                { text: 'Cheatsheet', link: '/certifications/github/gh-100/cheatsheet' },
                { text: 'Exam Tips', link: '/certifications/github/gh-100/exam-tips' }
              ]
            },
            {
              text: 'GH-200: GitHub Actions',
              collapsed: true,
              items: [
                { text: 'Overview', link: '/certifications/github/gh-actions/' },
                { text: 'Exam Objectives', link: '/certifications/github/gh-actions/objectives' },
                { text: 'Study Notes', link: '/certifications/github/gh-actions/notes' },
                { text: 'Quick Refresher', link: '/certifications/github/gh-actions/quick-refresher' },
                { text: 'Exam Tips', link: '/certifications/github/gh-actions/exam-tips' }
              ]
            },
            {
              text: 'GH-300: GitHub Copilot',
              collapsed: true,
              items: [
                { text: 'Overview', link: '/certifications/github/gh-300/' },
                { text: 'Domain 1: Use Copilot Responsibly', link: '/certifications/github/gh-300/domain-1' },
                { text: 'Domain 2: Copilot Features', link: '/certifications/github/gh-300/domain-2' },
                { text: 'Domain 3: Data & Architecture', link: '/certifications/github/gh-300/domain-3' },
                { text: 'Domain 4: Prompt Engineering', link: '/certifications/github/gh-300/domain-4' },
                { text: 'Domain 5: Developer Productivity', link: '/certifications/github/gh-300/domain-5' },
                { text: 'Domain 6: Privacy & Safeguards', link: '/certifications/github/gh-300/domain-6' },
                { text: 'Exam Guide', link: '/certifications/github/gh-300/exam-guide' },
                { text: 'Cheatsheet', link: '/certifications/github/gh-300/cheatsheet' },
                { text: 'Exam Tips', link: '/certifications/github/gh-300/exam-tips' }
              ]
            },
            {
              text: 'GH-500: GitHub Advanced Security',
              collapsed: true,
              items: [
                { text: 'Overview', link: '/certifications/github/gh-500/' },
                { text: 'Domain 1: Describe the GHAS security features and functionality (10%)', link: '/certifications/github/gh-500/domain-1' },
                { text: 'Domain 2: Configure and use secret scanning (10%)', link: '/certifications/github/gh-500/domain-2' },
                { text: 'Domain 3: Configure and use dependency management (15%)', link: '/certifications/github/gh-500/domain-3' },
                { text: 'Domain 4: Configure and use code scanning (15%)', link: '/certifications/github/gh-500/domain-4' },
                { text: 'Domain 5: Use code scanning with CodeQL (20%)', link: '/certifications/github/gh-500/domain-5' },
                { text: 'Domain 6: Describe GitHub Advanced Security best practices (20%)', link: '/certifications/github/gh-500/domain-6' },
                { text: 'Domain 7: Configure GitHub Advanced Security tools in GitHub Enterprise (10%)', link: '/certifications/github/gh-500/domain-7' },
                { text: 'Exam Guide', link: '/certifications/github/gh-500/exam-guide' },
                { text: 'Cheatsheet', link: '/certifications/github/gh-500/cheatsheet' },
                { text: 'Exam Tips', link: '/certifications/github/gh-500/exam-tips' }
              ]
            }
          ]
        },
        {
          text: '☁️ AWS Certifications',
          collapsed: true,
          items: [
            {
              text: 'AIP-C01: GenAI Developer Professional',
              collapsed: true,
              items: [
                { text: 'Overview', link: '/certifications/aws/aip-c01/' },
                { text: 'Exam Objectives', link: '/certifications/aws/aip-c01/objectives' },
                { text: 'Domain 1: FM Integration, Data Management, and Compliance', link: '/certifications/aws/aip-c01/domain-1' },
                { text: 'Domain 2: Implementation and Integration', link: '/certifications/aws/aip-c01/domain-2' },
                { text: 'Domain 3: AI Safety, Security, and Governance', link: '/certifications/aws/aip-c01/domain-3' },
                { text: 'Domain 4: Operational Efficiency and Optimization', link: '/certifications/aws/aip-c01/domain-4' },
                { text: 'Domain 5: Testing, Validation, and Troubleshooting', link: '/certifications/aws/aip-c01/domain-5' },
                { text: 'Exam Guide', link: '/certifications/aws/aip-c01/exam-guide' },
                { text: 'Cheatsheet', link: '/certifications/aws/aip-c01/cheatsheet' },
                { text: 'Visual Study Kit', link: '/certifications/aws/aip-c01/visual-cheatsheet' },
                { text: 'Quick Refresher', link: '/certifications/aws/aip-c01/quick-refresher' },
                { text: 'Exam Tips', link: '/certifications/aws/aip-c01/exam-tips' }
              ]
            },
            {
              text: 'CLF-C02: Cloud Practitioner',
              collapsed: true,
              items: [
                { text: 'Overview', link: '/certifications/aws/clf-c02/' },
                { text: 'Exam Objectives', link: '/certifications/aws/clf-c02/objectives' },
                { text: 'Study Notes', link: '/certifications/aws/clf-c02/notes' },
                { text: 'Exam Tips', link: '/certifications/aws/clf-c02/exam-tips' }
              ]
            },
            {
              text: 'AIF-C01: AI Practitioner',
              collapsed: true,
              items: [
                { text: 'Overview', link: '/certifications/aws/aif-c01/' },
                { text: 'Domain 1: AI & ML Fundamentals', link: '/certifications/aws/aif-c01/domain-1' },
                { text: 'Domain 2: Generative AI', link: '/certifications/aws/aif-c01/domain-2' },
                { text: 'Domain 3: Foundation Models', link: '/certifications/aws/aif-c01/domain-3' },
                { text: 'Domain 4: Responsible AI', link: '/certifications/aws/aif-c01/domain-4' },
                { text: 'Domain 5: Security & Governance', link: '/certifications/aws/aif-c01/domain-5' },
                { text: 'Exam Guide', link: '/certifications/aws/aif-c01/exam-guide' },
                { text: 'Cheatsheet', link: '/certifications/aws/aif-c01/cheatsheet' },
                { text: 'Exam Tips', link: '/certifications/aws/aif-c01/exam-tips' }
              ]
            },
            {
              text: 'MLA-C01: ML Engineer Associate',
              collapsed: true,
              items: [
                { text: 'Overview', link: '/certifications/aws/mla-c01/' },
                { text: 'Exam Objectives', link: '/certifications/aws/mla-c01/objectives' },
                { text: 'Study Notes', link: '/certifications/aws/mla-c01/notes' },
                { text: 'Quick Refresher', link: '/certifications/aws/mla-c01/quick-refresher' },
                { text: 'Exam Tips', link: '/certifications/aws/mla-c01/exam-tips' },
                { text: 'Resources', link: '/certifications/aws/mla-c01/resources' }
              ]
            },
          ]
        },
        {
          text: '🌈 Google Cloud Certifications',
          collapsed: true,
          items: [
            {
              text: 'GCP-GAIL: Generative AI Leader',
              collapsed: true,
              items: [
                { text: 'Overview', link: '/certifications/google-cloud/gen-ai-leader/' },
                { text: 'Domain 1: Vertex AI Architecture', link: '/certifications/google-cloud/gen-ai-leader/domain-1' },
                { text: 'Domain 2: Data & RAG', link: '/certifications/google-cloud/gen-ai-leader/domain-2' },
                { text: 'Domain 3: Model Customization', link: '/certifications/google-cloud/gen-ai-leader/domain-3' },
                { text: 'Domain 4: GenAIOps', link: '/certifications/google-cloud/gen-ai-leader/domain-4' },
                { text: 'Exam Guide', link: '/certifications/google-cloud/gen-ai-leader/exam-guide' },
                { text: 'Cheatsheet', link: '/certifications/google-cloud/gen-ai-leader/cheatsheet' },
                { text: 'Exam Tips', link: '/certifications/google-cloud/gen-ai-leader/exam-tips' }
              ]
            }
          ]
        }
      ],
      '/resources/': [
        {
          text: 'Exam Playbook',
          items: [
            { text: 'Overview', link: '/resources/exam-prep-guide' }
          ]
        }
      ]
    },

    // Social links
    socialLinks: [
      { icon: 'github', link: 'https://github.com/gobinathm/Notes' }
    ],

    // Footer
    footer: {
      message: 'Happy Studying! 🚀 • Privacy-friendly analytics — no cookies, no personal data<br><a href="/privacy">Privacy Policy</a> • <a href="/ai-disclaimer">AI Disclaimer</a> • <a href="https://github.com/gobinathm/Notes/issues" target="_blank">Report an issue</a>',
      copyright: '<span class="cursive-text">Made with ❤️ and too much ☕ by <a href="https://gobinath.com" rel="noopener" data-umami-event="footer-to-home"><span class="gradient-text">Gobi</span></a></span>'
    },

    // Search
    search: {
      provider: 'local',
      options: {
        detailedView: true
      }
    },

    // Edit link
    editLink: {
      pattern: 'https://github.com/gobinathm/Notes/edit/main/:path',
      text: 'Edit this page on GitHub'
    },

  },

  // Markdown configuration
  markdown: {
    lineNumbers: true,
    theme: {
      light: 'github-light',
      dark: 'github-dark'
    }
  },

  // Vue configuration - prevent processing of GitHub Actions syntax
  vue: {
    template: {
      compilerOptions: {
        isCustomElement: (tag) => tag.includes('${{')
      }
    }
  }
})
