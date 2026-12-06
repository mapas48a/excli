import { format } from 'prettier';

function parserFor(path: string): string | undefined {
  if (/\.tsx?$/.test(path)) return 'typescript';
  if (/\.(?:m?js|cjs)$/.test(path)) return 'babel';
  if (/\.json$/.test(path)) return 'json';
  if (/\.ya?ml$/.test(path)) return 'yaml';
  if (/\.md$/.test(path)) return 'markdown';
  return undefined;
}

export async function formatGeneratedFile(path: string, content: string): Promise<string> {
  const parser = parserFor(path);
  if (!parser) return content;
  try {
    return await format(content, {
      parser,
      endOfLine: content.includes('\r\n') ? 'crlf' : 'lf',
      printWidth: 100,
      semi: true,
      singleQuote: true,
    });
  } catch (error) {
    throw new Error(`Cannot format generated file ${path}`, { cause: error });
  }
}

export async function formatGeneratedFiles(files: Map<string, string>): Promise<void> {
  for (const [path, content] of files) {
    files.set(path, await formatGeneratedFile(path, content));
  }
}
