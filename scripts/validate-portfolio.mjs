import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const data = JSON.parse(readFileSync(new URL('../data/projects.json', import.meta.url), 'utf8'));
const expected = new Set(['ckcss', 'kayacms', 'resume-builder', 'bugun-ne-giyeyim', 'kunstrasenfussball', 'bunlar.online', 'kayacuneyt.com', 'reactmailto', 'bonusnakliyat', 'nextjs-xpatly']);
assert.equal(data.projects.length, expected.size, 'Exactly ten selected projects should appear');
for (const project of data.projects) {
  assert.ok(expected.delete(project.name), `Unexpected or duplicate project: ${project.name}`);
  assert.ok(project.title && project.description && project.category && project.provider);
  assert.ok(['featured', 'live'].includes(project.group));
  if (project.repo) {
    assert.equal(new URL(project.repo).origin, 'https://github.com');
    assert.equal(new URL(project.repo).pathname, `/kayacuneyd/${project.name}`);
  } else {
    assert.equal(project.name, 'nextjs-xpatly', 'Only the private Xpatly source may omit a code link');
  }
  if (project.url) assert.equal(new URL(project.url).protocol, 'https:');
}
assert.equal(expected.size, 0, 'A selected project is missing');
assert.equal(data.projects.filter(p => p.group === 'featured').length, 5);
assert.equal(data.projects.filter(p => p.group === 'live').length, 5);
assert.ok(data.projects.filter(p => p.group === 'live').every(p => p.url));
console.log('Portfolio data validated: 5 featured, 5 additional live projects.');
