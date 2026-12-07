import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface Props {
  content: string;
  compact?: boolean;
}

const DIAGRAM_LINE_RE = /[─━│┃┌┐└┘├┤┬┴┼▶◀►◄→←]|-->|<--|\|---|\[\w+[\w\s/]+\]/;

/**
 * Wrap bare ASCII sequence diagrams in fenced code blocks so they render LTR
 * in monospace without being mangled by RTL paragraph wrapping.
 */
function preprocessMarkdown(raw: string): string {
  const lines = (raw || '').split('\n');
  const out: string[] = [];
  let inFence = false;
  let diagramBuf: string[] = [];

  const flushDiagram = () => {
    if (diagramBuf.length > 0) {
      out.push('```text', ...diagramBuf, '```');
      diagramBuf = [];
    }
  };

  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      flushDiagram();
      inFence = !inFence;
      out.push(line);
      continue;
    }
    if (!inFence && DIAGRAM_LINE_RE.test(line) && (line.includes('──') || line.includes('│') || line.includes('▶') || line.includes('-->') || line.includes('<--'))) {
      diagramBuf.push(line);
      continue;
    }
    flushDiagram();
    out.push(line);
  }
  flushDiagram();
  return out.join('\n');
}

export function MarkdownView({ content, compact = false }: Props) {
  const processed = preprocessMarkdown(content);
  return (
    <div className={`md-prose ${compact ? 'md-prose-compact' : ''}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noreferrer">
              {children}
            </a>
          ),
          table: ({ children }) => (
            <div className="md-table-wrap">
              <table>{children}</table>
            </div>
          ),
          pre: ({ children }) => (
            <pre className="md-pre" dir="ltr">
              {children}
            </pre>
          ),
          p: ({ children }) => <p dir="auto">{children}</p>,
          li: ({ children }) => <li dir="auto">{children}</li>,
        }}
      >
        {processed}
      </ReactMarkdown>
    </div>
  );
}
