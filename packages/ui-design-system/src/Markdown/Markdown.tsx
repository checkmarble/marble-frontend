import {
  HoverCard,
  HoverCardArrow,
  HoverCardContent,
  HoverCardPortal,
  HoverCardTrigger,
} from '@radix-ui/react-hover-card';
import ReactMarkdown, { MarkdownToJSX } from 'markdown-to-jsx';
import { Code } from '../Code/Code';
import { ExternalLink } from '../ExternalLink/ExternalLink';

export type Components = MarkdownToJSX.Overrides;

// Only http(s) and relative URLs are safe link targets. This blocks
// `javascript:`/`data:`/etc. hrefs that could otherwise come from
// untrusted markdown (e.g. LLM output).
export function isSafeHref(href: string | undefined): href is string {
  if (!href) return false;
  const scheme = href.split(/[/?#]/, 1)[0] ?? '';
  if (!scheme.includes(':')) return true; // relative URL
  const protocol = scheme.toLowerCase();
  return protocol === 'http:' || protocol === 'https:';
}

export const defaultMarkdownComponents: Components = {
  // Images are never rendered as <img>: untrusted markdown (AI reviews, KYC
  // enrichment, comments) could embed `![](https://...)` and leak data via the
  // request URL the moment the panel renders. Render the alt text instead.
  img: ({ alt }) => (alt ? <span className="text-grey-secondary italic">{alt}</span> : null),
  a: ({ children, href, title }) => {
    if (!isSafeHref(href)) {
      return <span className="text-grey-primary">{children}</span>;
    }
    return (
      <HoverCard>
        <HoverCardTrigger>
          <ExternalLink
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-purple-primary hover:bg-purple-background hover:text-grey-secondary text-underline underline-offset-4 decoration-purple-primary"
          >
            {children}
          </ExternalLink>
        </HoverCardTrigger>
        <HoverCardPortal>
          <HoverCardContent
            side="top"
            align="start"
            alignOffset={-16}
            sideOffset={12}
            className="bg-surface-card p-md flex flex-col gap-sm items-center border border-grey-border rounded-sm shadow-md z-50"
          >
            <HoverCardArrow className="fill-grey-white" />

            <p className="text-m font-medium">{title}</p>
            <a href={href} target="_blank" rel="noopener noreferrer" className="text-s text-purple-primary">
              {href}
            </a>
          </HoverCardContent>
        </HoverCardPortal>
      </HoverCard>
    );
  },
  h1: ({ children }) => <div className="text-h1 font-bold mb-sm">{children}</div>,
  h2: ({ children }) => <div className="text-h2 font-bold mb-sm">{children}</div>,
  h3: ({ children }) => <div className="text-default font-bold mb-sm">{children}</div>,
  p: ({ children }) => <p className="not-last:mb-sm">{children}</p>,
  ul: ({ children }) => <ul className="mb-sm list-disc ps-md">{children}</ul>,
  ol: ({ children }) => <ul className="mb-sm list-decimal ps-md">{children}</ul>,
  code: ({ children }) => <Code className="font-mono">{children}</Code>,
  hr: () => <hr className="mb-sm bg-grey-border h-px border-0" />,
};

interface MarkdownProps {
  children: string;
  components?: Components;
}

export function Markdown({ children, components }: MarkdownProps) {
  return (
    <ReactMarkdown options={{ disableParsingRawHTML: true, overrides: components ?? defaultMarkdownComponents }}>
      {children}
    </ReactMarkdown>
  );
}
