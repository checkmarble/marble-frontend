// Fails when agent configuration has drifted between Claude, Cursor and Codex. Run by CI (check.yaml).
import { existsSync, readdirSync, readFileSync } from 'node:fs';

const read = (path) => readFileSync(path, 'utf8');
const errors = [];

const frontmatter = (path) => read(path).match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '';
const sameSet = (a, b) => a.length === b.length && a.every((item) => b.includes(item));

// Cursor can't read .claude/rules, so each rule needs a wrapper with the same globs that points at it.
const rules = readdirSync('.claude/rules').filter((file) => file.endsWith('.md'));
for (const rule of rules) {
  const name = rule.slice(0, -3);
  const wrapper = `.cursor/rules/${name}.mdc`;
  if (!existsSync(wrapper)) {
    errors.push(`${wrapper} is missing for .claude/rules/${rule}`);
    continue;
  }
  const paths = [...frontmatter(`.claude/rules/${rule}`).matchAll(/^\s+- "(.+)"$/gm)].map((m) => m[1]);
  const globs = (frontmatter(wrapper).match(/^globs: (.+)$/m)?.[1] ?? '').split(',').map((glob) => glob.trim());
  if (!sameSet(paths, globs)) errors.push(`${wrapper} globs differ from the paths of .claude/rules/${rule}`);
  if (!read(wrapper).includes(`.claude/rules/${rule}`)) errors.push(`${wrapper} doesn't point at .claude/rules/${rule}`);
}
for (const wrapper of readdirSync('.cursor/rules')) {
  if (!rules.includes(wrapper.replace(/\.mdc$/, '.md'))) errors.push(`.cursor/rules/${wrapper} has no .claude/rules source`);
}

// Codex runs the Claude hook scripts directly, so both must list the same ones.
const hookScripts = (path) => [...new Set([...read(path).matchAll(/\.claude\/hooks\/([\w-]+\.sh)/g)].map((m) => m[1]))].sort();
const claude = hookScripts('.claude/settings.json');
const codex = hookScripts('.codex/hooks.json');
if (!sameSet(claude, codex)) errors.push(`.claude/settings.json runs [${claude}] but .codex/hooks.json runs [${codex}]`);

// Cursor adapters wrap the Claude stop check and generated-file guard instead of copying them.
const cursorHooks = read('.cursor/hooks.json');
for (const [adapter, shared] of [
  ['run-checks.sh', 'stop-check.sh'],
  ['block-generated-edits.sh', 'block-generated-edits.sh'],
]) {
  if (!cursorHooks.includes(`.cursor/hooks/${adapter}`)) errors.push(`.cursor/hooks.json doesn't run ${adapter}`);
  else if (!read(`.cursor/hooks/${adapter}`).includes(`.claude/hooks/${shared}`))
    errors.push(`.cursor/hooks/${adapter} doesn't call .claude/hooks/${shared}`);
}

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
