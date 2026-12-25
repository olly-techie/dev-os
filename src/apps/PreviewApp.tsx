import { type ReactNode, useState } from 'react';
import { ROOT_ID, type FsState, getChildren, getPath } from '../lib/fs';
import { useFsStore } from '../store/fs';
import { useWindowsStore } from '../store/windows';

interface PreviewAppProps {
  initialFileId?: string;
}

function flattenFiles(fs: FsState, parentId: string): { id: string; path: string }[] {
  return getChildren(fs, parentId).flatMap((node) =>
    node.type === 'folder'
      ? flattenFiles(fs, node.id)
      : [{ id: node.id, path: getPath(fs, node.id) }],
  );
}

function safeHref(url: string): string | null {
  return /^(https?:|mailto:)/i.test(url) ? url : null;
}

function renderInline(text: string): ReactNode[] {
  const tokens: ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) {
    if (match.index > last) tokens.push(text.slice(last, match.index));
    const part = match[0];
    if (part.startsWith('**')) {
      tokens.push(<strong key={match.index}>{part.slice(2, -2)}</strong>);
    } else if (part.startsWith('`')) {
      tokens.push(
        <code key={match.index} className="rounded-[2px] bg-surface px-1 font-mono text-[0.9em]">
          {part.slice(1, -1)}
        </code>,
      );
    } else if (part.startsWith('*')) {
      tokens.push(<em key={match.index}>{part.slice(1, -1)}</em>);
    } else {
      const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (link) {
        const href = safeHref(link[2]);
        tokens.push(
          href ? (
            <a
              key={match.index}
              href={href}
              target="_blank"
              rel="noreferrer"
              className="text-accent underline"
            >
              {link[1]}
            </a>
          ) : (
            link[1]
          ),
        );
      }
    }
    last = match.index + part.length;
  }
  if (last < text.length) tokens.push(text.slice(last));
  return tokens;
}

function renderMarkdown(text: string): ReactNode[] {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const blocks: ReactNode[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) {
      index += 1;
      continue;
    }
    if (line.startsWith('```')) {
      const language = line.slice(3).trim();
      const code: string[] = [];
      index += 1;
      while (index < lines.length && !lines[index].startsWith('```')) code.push(lines[index++]);
      index += 1;
      blocks.push(
        <pre
          key={blocks.length}
          className="my-3 overflow-auto rounded-[3px] border border-line bg-elevated p-3 font-mono text-xs"
        >
          {language && (
            <span className="mb-2 block text-[10px] uppercase text-muted">{language}</span>
          )}
          <code>{code.join('\n')}</code>
        </pre>,
      );
      continue;
    }
    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      const level = heading[1].length;
      const size = ['text-2xl', 'text-xl', 'text-lg', 'text-base', 'text-sm', 'text-xs'][level - 1];
      blocks.push(
        <div key={blocks.length} className={`${size} mt-4 mb-2 font-semibold text-ink`}>
          {renderInline(heading[2])}
        </div>,
      );
      index += 1;
      continue;
    }
    if (/^(-{3,}|\*{3,})$/.test(line.trim())) {
      blocks.push(<hr key={blocks.length} className="my-4 border-line" />);
      index += 1;
      continue;
    }
    if (line.startsWith('>')) {
      const quote: string[] = [];
      while (index < lines.length && lines[index].startsWith('>'))
        quote.push(lines[index++].slice(1).trim());
      blocks.push(
        <blockquote key={blocks.length} className="my-3 border-l-2 border-accent pl-3 text-muted">
          {quote.map((q, i) => (
            <p key={i}>{renderInline(q)}</p>
          ))}
        </blockquote>,
      );
      continue;
    }
    if (/^\s*([-*]|\d+\.)\s+/.test(line)) {
      const ordered = /^\s*\d+\./.test(line);
      const items: string[] = [];
      while (index < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[index])) {
        items.push(lines[index++].replace(/^\s*([-*]|\d+\.)\s+/, ''));
      }
      const ListTag = ordered ? 'ol' : 'ul';
      blocks.push(
        <ListTag
          key={blocks.length}
          className={`my-2 space-y-1 pl-5 ${ordered ? 'list-decimal' : 'list-disc'}`}
        >
          {items.map((item, i) => (
            <li key={i}>{renderInline(item)}</li>
          ))}
        </ListTag>,
      );
      continue;
    }
    const paragraph: string[] = [];
    while (
      index < lines.length &&
      lines[index].trim() &&
      !lines[index].startsWith('```') &&
      !/^(#{1,6})\s+/.test(lines[index]) &&
      !/^\s*([-*]|\d+\.)\s+/.test(lines[index]) &&
      !lines[index].startsWith('>')
    ) {
      paragraph.push(lines[index++]);
    }
    blocks.push(
      <p key={blocks.length} className="my-2 leading-relaxed">
        {renderInline(paragraph.join(' '))}
      </p>,
    );
  }
  return blocks;
}

export function PreviewApp({ initialFileId }: PreviewAppProps) {
  const nodes = useFsStore((s) => s.nodes);
  const openApp = useWindowsStore((s) => s.openApp);
  const files = flattenFiles({ nodes }, ROOT_ID);
  const [selectedId, setSelectedId] = useState<string | undefined>(() =>
    initialFileId && nodes[initialFileId]?.type === 'file' ? initialFileId : files[0]?.id,
  );
  const node = selectedId ? nodes[selectedId] : undefined;
  const content = node?.content ?? '';
  const isHtml = /\.(html?|svg)$/i.test(node?.name ?? '');
  const isMarkdown = /\.md$/i.test(node?.name ?? '');

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-2 border-b border-line bg-elevated px-2 py-1.5 font-mono text-xs">
        <label htmlFor="preview-file" className="text-muted">
          File
        </label>
        <select
          id="preview-file"
          value={selectedId ?? ''}
          onChange={(event) => setSelectedId(event.target.value)}
          className="min-w-0 flex-1 rounded-[2px] border border-line bg-base px-2 py-1 text-ink"
        >
          {files.map((file) => (
            <option key={file.id} value={file.id}>
              {file.path}
            </option>
          ))}
        </select>
        {node && (
          <button
            type="button"
            className="rounded-[2px] border border-line px-2 py-1 text-muted hover:border-line-strong hover:text-ink"
            onClick={() => openApp('editor', { fileId: node.id })}
          >
            Edit
          </button>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-auto p-4 text-sm">
        {!node ? (
          <p className="font-mono text-xs text-muted">No files to preview.</p>
        ) : isHtml ? (
          <iframe
            title={`Preview of ${node.name}`}
            sandbox=""
            srcDoc={content}
            className="h-full w-full rounded-[3px] border border-line bg-base"
          />
        ) : isMarkdown ? (
          <article className="max-w-3xl text-ink">{renderMarkdown(content)}</article>
        ) : (
          <pre className="font-mono text-xs text-ink">{content}</pre>
        )}
      </div>
    </div>
  );
}
