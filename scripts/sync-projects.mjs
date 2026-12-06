#!/usr/bin/env node
// Syncs live deployments (Vercel + Netlify) and public GitHub repos into
// data/projects.json for the portfolio page. Requires Node >= 18.
//
// Env:
//   VERCEL_TOKEN   - Vercel personal access token (required for Vercel projects)
//   NETLIFY_TOKEN   - Netlify personal access token (required for Netlify sites)
//   GITHUB_TOKEN    - optional; raises GitHub API rate limits (Actions provides it)
//
// Resilience: if a provider fetch fails (missing token, API error), that
// provider's entries from the previous data/projects.json are kept instead,
// so a partial failure never wipes the page.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA_DIR = path.join(ROOT, "data");
const OUT_FILE = path.join(DATA_DIR, "projects.json");
const GITHUB_USER = "kayacuneyd";

const log = (...args) => console.log("[sync]", ...args);

async function readJson(file, fallback) {
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch {
    return fallback;
  }
}

async function api(url, headers) {
  const res = await fetch(url, { headers });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${res.statusText} — ${url}`);
  }
  return res;
}

function nextPageFromLinkHeader(res) {
  const link = res.headers.get("link") ?? "";
  const match = link.match(/<([^>]+)>;\s*rel="next"/);
  return match ? match[1] : null;
}

const exclude = await readJson(path.join(DATA_DIR, "exclude.json"), {});
const meta = await readJson(path.join(DATA_DIR, "meta.json"), {});
const previous = await readJson(OUT_FILE, null);

const excludedSites = new Set((exclude.sites ?? []).map((s) => s.toLowerCase()));
const excludedRepos = new Set((exclude.repos ?? []).map((s) => s.toLowerCase()));

// ---------------------------------------------------------------------------
// Vercel: list all projects, keep the ones with a READY deployment.
// ---------------------------------------------------------------------------
async function fetchVercelProjects() {
  const token = process.env.VERCEL_TOKEN;
  if (!token) throw new Error("VERCEL_TOKEN is not set");

  const headers = { Authorization: `Bearer ${token}` };
  const projects = [];
  let cursor = "";

  for (;;) {
    const url = new URL("https://api.vercel.com/v9/projects");
    url.searchParams.set("limit", "100");
    if (cursor) url.searchParams.set("from", cursor);

    const res = await api(url, headers);
    const body = await res.json();
    projects.push(...(body.projects ?? []));

    cursor = body.meta?.next ?? "";
    if (!cursor) break;
  }

  return projects
    .filter((p) => (p.latestDeployments ?? []).some((d) => d.readyState === "READY"))
    .filter((p) => !excludedSites.has(String(p.name).toLowerCase()))
    .map((p) => {
      const linked = p.link && p.link.type === "github" && p.link.repo
        ? `https://github.com/${p.link.org}/${p.link.repo}`
        : null;
      return {
        provider: "Vercel",
        name: p.name,
        url: `https://${String(p.name).toLowerCase()}.vercel.app`,
        repo: linked,
        createdAt: p.createdAt ?? null,
      };
    });
}

// ---------------------------------------------------------------------------
// Netlify: list all sites, keep the published ones.
// ---------------------------------------------------------------------------
async function fetchNetlifySites() {
  const token = process.env.NETLIFY_TOKEN;
  if (!token) throw new Error("NETLIFY_TOKEN is not set");

  const headers = { Authorization: `Bearer ${token}` };
  const sites = [];
  let next = "https://api.netlify.com/api/v1/sites?filter=all";

  while (next) {
    const res = await api(next, headers);
    sites.push(...(await res.json()));
    next = nextPageFromLinkHeader(res);
  }

  return sites
    .filter((s) => s.published_deploy !== null)
    .filter((s) => !excludedSites.has(String(s.name).toLowerCase()))
    .map((s) => ({
      provider: "Netlify",
      name: s.name,
      url: s.ssl_url ?? s.url,
      repo: s.build_settings?.repo_url ?? null,
      createdAt: s.created_at ?? null,
    }));
}

// ---------------------------------------------------------------------------
// GitHub: public, non-fork repos with a description, newest activity first.
// ---------------------------------------------------------------------------
async function fetchGithubRepos() {
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "kayacuneyd-portfolio-sync",
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  const repos = [];
  let next = `https://api.github.com/users/${GITHUB_USER}/repos?per_page=100&sort=pushed`;

  while (next) {
    const res = await api(next, headers);
    repos.push(...(await res.json()));
    next = nextPageFromLinkHeader(res);
  }

  return repos
    .filter((r) => !r.fork && !r.archived)
    .filter((r) => typeof r.description === "string" && r.description.trim() !== "")
    .filter((r) => !excludedRepos.has(String(r.name).toLowerCase()))
    .filter((r) => !excludedRepos.has(String(r.full_name).toLowerCase()))
    .map((r) => ({
      name: r.name,
      description: r.description.trim(),
      url: r.html_url,
      pushedAt: r.pushed_at ?? null,
    }))
    .sort((a, b) => String(b.pushedAt).localeCompare(String(a.pushedAt)));
}

function normalizeDate(value) {
  if (!value) return null;
  const asNumber = Number(value);
  const date = Number.isFinite(asNumber) && String(value).trim() !== ""
    ? new Date(asNumber)
    : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function keepPrevious(provider) {
  if (!previous) return [];
  const kept = (previous.projects ?? []).filter(
    (p) => String(p.provider).toLowerCase() === provider,
  );
  log(`${provider}: API call failed, keeping ${kept.length} previous entries`);
  return kept;
}

let vercelProjects = [];
let netlifySites = [];
let repos = [];

try {
  vercelProjects = await fetchVercelProjects();
  log(`Vercel: ${vercelProjects.length} live projects`);
} catch (err) {
  log(`Vercel fetch failed: ${err.message}`);
  vercelProjects = keepPrevious("vercel");
}

try {
  netlifySites = await fetchNetlifySites();
  log(`Netlify: ${netlifySites.length} live sites`);
} catch (err) {
  log(`Netlify fetch failed: ${err.message}`);
  netlifySites = keepPrevious("netlify");
}

try {
  repos = await fetchGithubRepos();
  log(`GitHub: ${repos.length} public repos`);
} catch (err) {
  log(`GitHub fetch failed: ${err.message}`);
  repos = previous?.repos ?? [];
}

// Merge providers, dedupe by URL, newest project first.
const seenUrls = new Set();
const projects = [...vercelProjects, ...netlifySites]
  .filter((p) => p.url)
  .map((p) => ({ ...p, createdAt: normalizeDate(p.createdAt) }))
  .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
  .filter((p) => {
    const key = String(p.url).replace(/^https?:\/\//, "").replace(/\/$/, "").toLowerCase();
    if (seenUrls.has(key)) return false;
    seenUrls.add(key);
    return true;
  });

// Hide repos that already appear as the source of a live project card,
// so the open-source section stays a list of standalone tools.
const liveRepoUrls = new Set(
  projects.map((p) => (p.repo ?? "").toLowerCase().replace(/\/$/, "")).filter(Boolean),
);
repos = repos.filter((r) => !liveRepoUrls.has(String(r.url).toLowerCase().replace(/\/$/, "")));

const out = {
  generatedAt: new Date().toISOString(),
  projects: projects.map((p) => {
    const override = meta[String(p.name).toLowerCase()] ?? {};
    return {
      provider: p.provider,
      name: p.name,
      title: override.title ?? p.name,
      category: override.category ?? "WEB PROJESİ",
      description: override.description ?? "Canlı dağıtım.",
      url: p.url,
      repo: p.repo,
      createdAt: p.createdAt,
    };
  }),
  repos: repos.map((r) => ({
    name: r.name,
    description: r.description,
    url: r.url,
  })),
};

await mkdir(DATA_DIR, { recursive: true });

// Keep previous generatedAt when nothing else changed, so no-op sync runs
// do not create timestamp-only diffs and empty commits.
const fingerprint = (o) => JSON.stringify({ projects: o.projects, repos: o.repos });
if (previous && fingerprint(previous) === fingerprint(out)) {
  out.generatedAt = previous.generatedAt;
}

await writeFile(OUT_FILE, JSON.stringify(out, null, 2) + "\n");

log(
  `wrote ${path.relative(ROOT, OUT_FILE)}: ` +
  `${out.projects.length} projects, ${out.repos.length} repos`,
);
