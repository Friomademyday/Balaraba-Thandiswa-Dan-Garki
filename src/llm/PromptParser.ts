import fs from 'fs';
import path from 'path';
import pino from 'pino';

const logger = pino({ name: 'prompt-parser' });

export class PromptParser {
  private baseDir: string;
  private cachedMasterPrompt: string | null = null;

  constructor(baseDir: string = path.join(process.cwd(), 'llm')) {
    this.baseDir = baseDir;
  }

  /**
   * Loads index.txt and recursively resolves all @import statements.
   */
  public getMasterPrompt(forceReload: boolean = false): string {
    if (this.cachedMasterPrompt && !forceReload) {
      return this.cachedMasterPrompt;
    }

    const indexPath = path.join(this.baseDir, 'index.txt');
    if (!fs.existsSync(indexPath)) {
      throw new Error(`Master index file not found at ${indexPath}`);
    }

    logger.info('Parsing llm/index.txt and resolving @import directives...');
    this.cachedMasterPrompt = this.resolveImports(indexPath);
    return this.cachedMasterPrompt;
  }

  private resolveImports(filePath: string): string {
    const fileContent = fs.readFileSync(filePath, 'utf-8');
    const lines = fileContent.split('\n');

    const resolvedLines = lines.map((line) => {
      const trimmed = line.trim();
      if (trimmed.startsWith('@import')) {
        const relativeImportPath = trimmed.replace('@import', '').trim();
        const fullImportPath = path.join(this.baseDir, relativeImportPath);

        if (fs.existsSync(fullImportPath)) {
          return this.resolveImports(fullImportPath);
        } else {
          logger.warn(`Import file not found: ${fullImportPath}`);
          return `\n<!-- Missing import: ${relativeImportPath} -->\n`;
        }
      }
      return line;
    });

    return resolvedLines.join('\n');
  }
}
