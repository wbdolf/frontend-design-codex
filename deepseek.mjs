import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export const name = 'frontend-design-fusion'
export const inject = ['skills']

export function apply(ctx) {
  const dir = new URL('./skills/frontend-design-fusion/', import.meta.url)
  const source = readFileSync(new URL('SKILL.md', dir), 'utf8').replaceAll('\r\n', '\n')
  const match = /^---\nname: frontend-design-fusion\ndescription: ([^\n]+)\n---\n+([\s\S]+)$/.exec(source)
  if (!match) throw new Error('Invalid frontend-design-fusion SKILL.md header')
  const [, description, content] = match
  const skill = {
    name, description, source: 'bundled', provider: name,
    invocation: { modelInvocable: true, userInvocable: true },
    resourceBase: { kind: 'directory', path: fileURLToPath(dir) },
  }
  // Prefer project and user copies when both installation methods are present.
  ctx.skills.registerProvider(() => ({
    name,
    async list() { return [{ ...skill, rank: 600, locator: name }] },
    async get() { return { ...skill, content } },
  }))
}
