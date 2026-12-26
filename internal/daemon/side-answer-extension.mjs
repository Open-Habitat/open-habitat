// The side answer's own reading tools and provider policy (ADR 0055).
//
// Pi's built-in read, grep, find and ls follow links and can open pipes,
// devices and procfs; a sibling process's input pipe is one such file. These
// replacements resolve a path first and accept only an ordinary file or
// directory whose resolved target is not under /proc, /sys or /dev. The same
// extension tells the Claude bridge's carried patch that this run has no
// web tools, which also takes them off the native provider path.
import {
  createFindToolDefinition,
  createGrepToolDefinition,
  createLsToolDefinition,
  createReadToolDefinition,
  DEFAULT_MAX_BYTES,
  formatSize,
  truncateHead,
  truncateLine,
} from '@earendil-works/pi-coding-agent';
import { constants as fsConstants } from 'node:fs';
import { lstat, open, readdir, readFile, realpath } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';

const FORBIDDEN = ['/proc', '/sys', '/dev'];
const GREP_MAX_LINE_LENGTH = 500;

function resolveInput(input, cwd) {
  let p = typeof input === 'string' && input !== '' ? input : '.';
  if (p.startsWith('@')) p = p.slice(1);
  p = p.replace(/[\u00a0\u202f]/g, ' ');
  if (p === '~') p = homedir();
  else if (p.startsWith('~/')) p = path.join(homedir(), p.slice(2));
  return path.resolve(cwd, p);
}

function assertAllowedPath(resolved, original) {
  const clean = path.resolve(resolved);
  for (const root of FORBIDDEN) {
    if (clean === root || clean.startsWith(root + '/')) {
      throw new Error(`Refused: ${original} resolves under ${root}, which a side answer may not read`);
    }
  }
}

async function resolveTarget(input, cwd) {
  const candidate = resolveInput(input, cwd);
  assertAllowedPath(candidate, candidate);
  let real;
  try {
    real = await realpath(candidate);
  } catch (error) {
    if (error?.code === 'ENOENT') {
      let linked = false;
      try {
        linked = (await lstat(candidate)).isSymbolicLink();
      } catch {}
      if (linked) throw new Error(`Refused: ${candidate} does not resolve to an ordinary file or directory`);
      throw new Error(`Path not found: ${candidate}`);
    }
    if (error?.code === 'ELOOP') throw new Error(`Refused: ${candidate} has a link loop`);
    throw error;
  }
  assertAllowedPath(real, candidate);
  const info = await lstat(real);
  if (!info.isFile() && !info.isDirectory()) {
    throw new Error(`Refused: ${candidate} is not an ordinary file or directory`);
  }
  return { candidate, real, info };
}

async function openAllowedFile(input, cwd) {
  const { candidate, real, info } = await resolveTarget(input, cwd);
  if (!info.isFile()) throw new Error(`Refused: ${candidate} is not an ordinary file`);
  const handle = await open(real, fsConstants.O_RDONLY | fsConstants.O_NOFOLLOW | fsConstants.O_CLOEXEC);
  try {
    const opened = await handle.stat();
    if (!opened.isFile() || opened.dev !== info.dev || opened.ino !== info.ino) {
      throw new Error(`Refused: ${candidate} changed while it was being opened`);
    }
    return handle;
  } catch (error) {
    await handle.close().catch(() => {});
    throw error;
  }
}

function imageMime(buffer) {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return buffer[3] === 0xf7 ? null : 'image/jpeg';
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47 &&
    buffer[4] === 0x0d && buffer[5] === 0x0a && buffer[6] === 0x1a && buffer[7] === 0x0a
  ) return 'image/png';
  if (buffer.length >= 6) {
    const head = buffer.subarray(0, 6).toString('ascii');
    if (head === 'GIF87a' || head === 'GIF89a') return 'image/gif';
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) return 'image/webp';
  if (buffer.length >= 2 && buffer[0] === 0x42 && buffer[1] === 0x4d) return 'image/bmp';
  return null;
}

function readOperations(cwd) {
  return {
    async access(p) {
      const handle = await openAllowedFile(p, cwd);
      await handle.close();
    },
    async readFile(p) {
      const handle = await openAllowedFile(p, cwd);
      try {
        return await handle.readFile();
      } finally {
        await handle.close();
      }
    },
    async detectImageMimeType(p) {
      const handle = await openAllowedFile(p, cwd);
      try {
        const buffer = Buffer.alloc(4100);
        const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
        return imageMime(buffer.subarray(0, bytesRead));
      } finally {
        await handle.close();
      }
    },
    async *createReadStream(p, { signal } = {}) {
      const handle = await openAllowedFile(p, cwd);
      const stream = handle.createReadStream({ autoClose: true });
      try {
        for await (const chunk of stream) {
          if (signal?.aborted) throw new Error('Operation aborted');
          yield chunk;
        }
      } finally {
        stream.destroy();
        await handle.close().catch(() => {});
      }
    },
  };
}

function lsOperations(cwd) {
  return {
    async exists(p) {
      try {
        await resolveTarget(p, cwd);
        return true;
      } catch {
        return false;
      }
    },
    async stat(p) {
      const { info } = await resolveTarget(p, cwd);
      return info;
    },
    async readdir(p) {
      const { candidate, real, info } = await resolveTarget(p, cwd);
      if (!info.isDirectory()) throw new Error(`Refused: ${candidate} is not an ordinary directory`);
      return readdir(real);
    },
  };
}

function globToRegExp(pattern) {
  const p = pattern.replace(/\\/g, '/').replace(/^(?:\.\/)+/, '');
  let re = '^';
  for (let i = 0; i < p.length; i++) {
    const c = p[i];
    if (c === '*') {
      if (p[i + 1] === '*') {
        while (p[i + 1] === '*') i++;
        if (p[i + 1] === '/') {
          i++;
          re += '(?:[^/]+/)*';
        } else {
          re += '.*';
        }
      } else {
        re += '[^/]*';
      }
    } else if (c === '?') {
      re += '[^/]';
    } else if (c === '[') {
      const end = p.indexOf(']', i + 1);
      if (end > i + 1) {
        let cls = p.slice(i + 1, end);
        if (cls.startsWith('!')) cls = '^' + cls.slice(1);
        re += `[${cls.replace(/\\/g, '\\\\')}]`;
        i = end;
      } else {
        re += '\\[';
      }
    } else {
      re += c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }
  }
  return new RegExp(re + '$');
}

function globMatcher(pattern) {
  const clean = pattern.replace(/\\/g, '/').replace(/^(?:\.\/)+/, '');
  const re = globToRegExp(clean);
  const byName = !clean.includes('/');
  return (rel, name) => re.test(byName ? name : rel);
}

function findOperations(cwd) {
  return {
    async exists(p) {
      try {
        await resolveTarget(p, cwd);
        return true;
      } catch {
        return false;
      }
    },
    async glob(pattern, searchPath, { ignore = [], limit }) {
      const target = await resolveTarget(searchPath, cwd);
      const matcher = globMatcher(pattern);
      const ignoreMatchers = ignore.map(globMatcher);
      const ignored = (rel, name, isDir) => ignoreMatchers.some((m) => m(rel, name) || (isDir && m(rel + '/', name)));
      const results = [];
      const visit = async (realDir, relDir) => {
        if (results.length >= limit) return;
        let entries;
        try {
          entries = await readdir(realDir, { withFileTypes: true });
        } catch {
          return;
        }
        entries.sort((a, b) => a.name.localeCompare(b.name));
        for (const entry of entries) {
          if (results.length >= limit) return;
          const rel = relDir ? `${relDir}/${entry.name}` : entry.name;
          const real = path.join(realDir, entry.name);
          const display = path.join(searchPath, rel);
          let info;
          try {
            info = await lstat(real);
          } catch {
            continue;
          }
          if (info.isSymbolicLink()) {
            let resolved;
            try {
              resolved = await resolveTarget(display, cwd);
            } catch {
              continue;
            }
            if (resolved.info.isDirectory()) continue;
            info = resolved.info;
          }
          if (info.isDirectory()) {
            if (ignored(rel, entry.name, true) || entry.isSymbolicLink()) continue;
            await visit(real, rel);
            continue;
          }
          if (!info.isFile() || ignored(rel, entry.name, false)) continue;
          if (matcher(rel, entry.name)) {
            results.push(display);
            if (results.length >= limit) return;
          }
        }
      };
      if (target.info.isDirectory()) {
        await visit(target.real, '');
      } else if (target.info.isFile()) {
        const name = path.basename(target.real);
        if (matcher(name, name) && !ignored(name, name, false)) results.push(searchPath);
      }
      return results;
    },
  };
}

function ignoreRule(raw) {
  let pattern = raw.trim();
  if (!pattern || pattern.startsWith('#')) return null;
  let negated = false;
  if (pattern.startsWith('!')) {
    negated = true;
    pattern = pattern.slice(1);
  }
  pattern = pattern.replace(/\/$/, '');
  const anchored = pattern.startsWith('/');
  pattern = pattern.replace(/^\//, '');
  if (!pattern) return null;
  const match = globMatcher(pattern);
  const byName = !pattern.includes('/') && !anchored;
  return (rel, name) => (byName ? match(name, name) : match(rel, name)) ? (negated ? -1 : 1) : 0;
}

async function directoryIgnore(realDir) {
  let text;
  try {
    text = await readFile(path.join(realDir, '.gitignore'), 'utf8');
  } catch {
    return [];
  }
  return text.split(/\r?\n/).map(ignoreRule).filter(Boolean);
}

function isIgnored(rules, rel, name, isDir) {
  let result = 0;
  for (const rule of rules) {
    const matched = rule(rel, name, isDir);
    if (matched !== 0) result = matched;
  }
  return result > 0;
}

function grepDefinition(base, cwd) {
  return {
    ...base,
    async execute(_toolCallId, params, signal, _onUpdate, ctx) {
      if (signal?.aborted) throw new Error('Operation aborted');
      const { pattern, path: searchInput, glob, ignoreCase, literal, context, limit } = params;
      const searchText = searchInput || '.';
      const currentCwd = ctx?.cwd || cwd;
      const target = await resolveTarget(searchText, currentCwd);
      const isDirectory = target.info.isDirectory();
      const flags = ignoreCase ? 'i' : '';
      const source = literal ? pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : pattern;
      const re = new RegExp(source, flags);
      const globMatcherFn = glob ? globMatcher(glob) : undefined;
      const contextLines = context && context > 0 ? Math.min(Math.floor(context), Number.MAX_SAFE_INTEGER) : 0;
      const effectiveLimit = Math.max(1, Math.floor(limit ?? 100));
      const outputLines = [];
      let outputBytes = 0;
      let outputLineCount = 0;
      let matchCount = 0;
      let matchLimitReached = false;
      let linesTruncated = false;
      let stopped = false;
      const displayPath = (rel) => {
        if (isDirectory) return rel.replace(/\\/g, '/');
        return path.basename(target.candidate);
      };
      const pushLine = (rel, lineNumber, lineText, isMatch) => {
        const { text, wasTruncated } = truncateLine(lineText, GREP_MAX_LINE_LENGTH);
        if (wasTruncated) linesTruncated = true;
        const pathText = displayPath(rel);
        const line = isMatch
          ? `${pathText}:${lineNumber}: ${text}`
          : `${pathText}-${lineNumber}- ${text}`;
        if (outputBytes - 1 <= DEFAULT_MAX_BYTES) outputLines.push(line);
        outputBytes += Buffer.byteLength(line, 'utf-8') + 1;
        outputLineCount++;
      };
      const searchFile = async (realFile, rel, displayInput) => {
        if (stopped || signal?.aborted) {
          if (signal?.aborted) throw new Error('Operation aborted');
          return;
        }
        const handle = await openAllowedFile(displayInput, currentCwd);
        let data;
        try {
          data = await handle.readFile();
        } finally {
          await handle.close();
        }
        if (data.subarray(0, 8000).includes(0)) return;
        const text = data.toString('utf8');
        const rows = text.split('\n');
        if (rows.length > 1 && rows[rows.length - 1] === '') rows.pop();
        const matched = [];
        for (let i = 0; i < rows.length; i++) {
          re.lastIndex = 0;
          if (re.test(rows[i])) matched.push(i);
        }
        if (!matched.length) return;
        const ranges = [];
        let currentStart = -1;
        let currentEnd = -1;
        for (const index of matched) {
          const start = Math.max(0, index - contextLines);
          const end = Math.min(rows.length - 1, index + contextLines);
          if (currentStart < 0 || start > currentEnd + 1) {
            if (currentStart >= 0) ranges.push([currentStart, currentEnd]);
            currentStart = start;
            currentEnd = end;
          } else {
            currentEnd = Math.max(currentEnd, end);
          }
        }
        if (currentStart >= 0) ranges.push([currentStart, currentEnd]);
        const matchSet = new Set(matched);
        for (const [start, end] of ranges) {
          for (let lineIndex = start; lineIndex <= end; lineIndex++) {
            if (stopped || signal?.aborted) break;
            const isMatch = matchSet.has(lineIndex);
            if (isMatch) {
              matchCount++;
              pushLine(rel, lineIndex + 1, rows[lineIndex], true);
              if (matchCount >= effectiveLimit) {
                matchLimitReached = true;
                stopped = true;
                break;
              }
            } else {
              pushLine(rel, lineIndex + 1, rows[lineIndex], false);
            }
          }
          if (stopped) break;
        }
      };
      const visit = async (realDir, relDir, inherited) => {
        if (stopped || signal?.aborted) return;
        const rules = [...inherited, ...(await directoryIgnore(realDir))];
        let entries;
        try {
          entries = await readdir(realDir, { withFileTypes: true });
        } catch {
          return;
        }
        entries.sort((a, b) => a.name.localeCompare(b.name));
        for (const entry of entries) {
          if (stopped || signal?.aborted) return;
          if (entry.name === '.git') continue;
          const rel = relDir ? `${relDir}/${entry.name}` : entry.name;
          const real = path.join(realDir, entry.name);
          const display = path.join(searchPathOf(target, searchText, relDir), entry.name);
          let info;
          try {
            info = await lstat(real);
          } catch {
            continue;
          }
          if (info.isSymbolicLink()) {
            let resolved;
            try {
              resolved = await resolveTarget(display, cwd);
            } catch {
              continue;
            }
            if (resolved.info.isDirectory()) continue;
            info = resolved.info;
          }
          if (info.isDirectory()) {
            if (isIgnored(rules, rel, entry.name, true) || entry.isSymbolicLink()) continue;
            await visit(real, rel, rules);
            continue;
          }
          if (!info.isFile() || isIgnored(rules, rel, entry.name, false)) continue;
          if (globMatcherFn && !globMatcherFn(rel, entry.name)) continue;
          await searchFile(real, rel, display);
          if (stopped) return;
        }
      };
      const searchPathOf = (resolvedTarget, originalInput, relDir) => {
        const base = path.resolve(originalInput === '.' ? currentCwd : resolveInput(originalInput, currentCwd));
        return relDir ? path.join(base, relDir) : base;
      };
      if (isDirectory) {
        await visit(target.real, '', []);
      } else if (target.info.isFile()) {
        await searchFile(target.real, '', searchText);
      }
      if (signal?.aborted) throw new Error('Operation aborted');
      if (matchCount === 0) {
        return { content: [{ type: 'text', text: 'No matches found' }], details: undefined };
      }
      const rawOutput = outputLines.join('\n');
      const truncation = {
        ...truncateHead(rawOutput, { maxLines: Number.MAX_SAFE_INTEGER }),
        totalLines: outputLineCount,
        totalBytes: outputBytes - 1,
      };
      let output = truncation.content;
      const details = {};
      const notices = [];
      if (matchLimitReached) {
        notices.push(`${effectiveLimit} matches limit reached. Use limit=${effectiveLimit * 2} for more, or refine pattern`);
        details.matchLimitReached = effectiveLimit;
      }
      if (truncation.truncated) {
        notices.push(`${formatSize(DEFAULT_MAX_BYTES)} limit reached`);
        details.truncation = truncation;
      }
      if (linesTruncated) {
        notices.push(`Some lines truncated to ${GREP_MAX_LINE_LENGTH} chars. Use read tool to see full lines`);
        details.linesTruncated = true;
      }
      if (notices.length > 0) output += `\n\n[${notices.join('. ')}]`;
      return {
        content: [{ type: 'text', text: output }],
        details: Object.keys(details).length > 0 ? details : undefined,
      };
    },
  };
}

export default function sideAnswerPolicy(pi) {
  // The carried bridge patch reads this symbol per provider query; false
  // takes WebSearch and WebFetch off Claude Code's native path.
  globalThis[Symbol.for('open-habitat.turn-mode')] = Object.freeze({ webTools: () => false });
  const cwd = process.cwd();
  const read = createReadToolDefinition(cwd, { operations: readOperations(cwd) });
  const ls = createLsToolDefinition(cwd, { operations: lsOperations(cwd) });
  const find = createFindToolDefinition(cwd, { operations: findOperations(cwd) });
  const grep = grepDefinition(createGrepToolDefinition(cwd), cwd);
  pi.registerTool(read);
  pi.registerTool(grep);
  pi.registerTool(find);
  pi.registerTool(ls);
}
