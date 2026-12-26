import { readFileSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';

const data = JSON.parse(readFileSync(new URL('../data/projects.json', import.meta.url), 'utf8'));
const expected = new Set([
  'ckcss',
  'kayacms',
  'resume-builder',
  'bugun-ne-giyeyim',
  'kunstrasenfussball',
  'bunlar.online',
  'tsv-werdohl-demo',
  'tuerk-kulturzentrum-kornwestheim',
  'bonusnakliyat',
  'nextjs-xpatly',
  'kayacuneyt.com',
  'quickmail',
]);

assert.equal(data.projects.length, expected.size, 'Exactly twelve selected projects should appear');

for (const project of data.projects) {
  assert.ok(expected.delete(project.name), `Unexpected or duplicate project: ${project.name}`);
  assert.ok(project.title && project.description && project.category && project.provider);
  assert.ok(['featured', 'live'].includes(project.group));
  if (project.repo) {
    assert.equal(new URL(project.repo).origin, 'https://github.com');
    assert.equal(new URL(project.repo).pathname, `/kayacuneyd/${project.name}`);
  }
  if (project.url) {
    assert.equal(new URL(project.url).protocol, 'https:');
  }
  assert.ok(project.url || project.repo, `Project ${project.name} must have a live URL or public repo`);
}

assert.equal(expected.size, 0, 'A selected project is missing');
assert.equal(data.projects.filter((p) => p.group === 'featured').length, 6);
assert.equal(data.projects.filter((p) => p.group === 'live').length, 6);
assert.ok(data.projects.filter((p) => p.group === 'featured').every((p) => p.repo));
assert.ok(data.projects.filter((p) => p.group === 'live').every((p) => p.url));

assert.ok(Array.isArray(data.roadmap) && data.roadmap.length >= 3, 'Roadmap ideas should be present');
for (const idea of data.roadmap) {
  assert.ok(idea.name && idea.title && idea.category && idea.status && idea.description);
}

assert.ok(existsSync(new URL('../assets/profile.jpg', import.meta.url)), 'Profile photo assets/profile.jpg must exist');

console.log(`Portfolio data validated: 6 featured, 6 live projects, ${data.roadmap.length} roadmap ideas.`);
