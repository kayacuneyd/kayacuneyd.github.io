import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const data = JSON.parse(readFileSync(new URL('../data/projects.json', import.meta.url), 'utf8'));
const expected = new Set(['ckcss', 'kayacms', 'resume-builder', 'bugun-ne-giyeyim']);
assert.equal(data.projects.length, expected.size, 'Only the four curated projects should appear');
for (const project of data.projects) {
  assert.ok(expected.delete(project.name), `Unexpected or duplicate project: ${project.name}`);
  assert.ok(project.title && project.description && project.category && project.provider);
  assert.equal(new URL(project.repo).origin, 'https://github.com');
  assert.equal(new URL(project.repo).pathname, `/kayacuneyd/${project.name}`);
  if (project.url) assert.equal(new URL(project.url).protocol, 'https:');
}
assert.equal(expected.size, 0, 'A selected project is missing');
console.log('Portfolio data validated: 4 curated projects, 4 public source links.');
