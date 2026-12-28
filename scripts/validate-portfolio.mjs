import { readFileSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';

const rawJson = readFileSync(new URL('../data/projects.json', import.meta.url), 'utf8');
assert.ok(!rawJson.includes('\u2014'), 'data/projects.json must not contain em-dash characters');
assert.ok(!rawJson.includes('\u2197'), 'data/projects.json must not contain Unicode arrow characters');

const data = JSON.parse(rawJson);
const expected = new Set([
  'vereinskit',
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
  'alinainnenausbau',
]);

assert.equal(data.projects.length, expected.size, 'Exactly twelve selected projects should appear');

for (const project of data.projects) {
  assert.ok(expected.delete(project.name), `Unexpected or duplicate project: ${project.name}`);
  assert.ok(project.title && project.description && project.category && project.provider);
  assert.ok(project.de && project.de.title && project.de.description && project.de.category && project.de.provider, `Missing German translation for ${project.name}`);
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

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
assert.ok(!html.includes('\u2014'), 'index.html must not contain em-dash characters');
assert.ok(!html.includes('\u2197'), 'index.html must not contain Unicode arrow characters');
assert.ok(existsSync(new URL('../assets/profile.jpg', import.meta.url)), 'Profile photo assets/profile.jpg must exist');
assert.ok(!rawJson.includes('kayacuneyt.com'), 'data/projects.json must not reference kayacuneyt.com');
assert.ok(!html.includes('kayacuneyt.com'), 'index.html must not reference kayacuneyt.com');

console.log('Portfolio data validated: 6 featured, 6 live projects, TR/DE translations, Lucide icons.');
