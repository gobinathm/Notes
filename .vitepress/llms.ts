import { createContentLoader } from 'vitepress'

const VENDORS: Record<string, string> = {
  aws: 'AWS',
  azure: 'Microsoft',
  github: 'GitHub',
  'google-cloud': 'Google Cloud',
}

/** The text of /llms.txt: a plain list of the study pages, grouped by vendor (https://llmstxt.org). */
export async function buildLlmsTxt(hostname: string): Promise<string> {
  const pages = (await createContentLoader('certifications/**/*.md').load())
    // Skip the redirect page and pages still holding the template's [PLACEHOLDER] text
    .filter((p) => p.frontmatter.description && !/^\[/.test(p.frontmatter.title))
    .map((p) => ({
      vendor: p.url.split('/')[2],
      url: p.url.replace(/\.html$/, ''),
      title: p.frontmatter.title as string,
      description: p.frontmatter.description as string,
    }))
    .sort((a, b) => a.url.localeCompare(b.url, 'en', { numeric: true }))

  const vendors = [...new Set(pages.map((p) => p.vendor))].sort()
  const sections = vendors.map((v) => [
    `## ${VENDORS[v] ?? v}`,
    '',
    ...pages.filter((p) => p.vendor === v).map((p) => `- [${p.title}](${hostname}${p.url}): ${p.description}`),
  ].join('\n'))

  return `# Tech Certification Study Notes

> Free study notes, cheat sheets and exam tips for AWS, Microsoft, GitHub and Google Cloud certifications, written by Gobinath while studying for each exam.

These are personal notes, not official exam material. Check exam details with the vendor before booking.

${sections.join('\n\n')}

## More

- [Exam Playbook](${hostname}/resources/exam-prep-guide): Study strategies and exam day tactics
- [AI Disclaimer](${hostname}/ai-disclaimer): How AI is used on this site
- [About Gobinath](https://gobinath.com): The author's website
`
}
