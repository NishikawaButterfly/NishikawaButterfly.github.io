#!/usr/bin/env node
// Compares each project's version and release link in projects.json with
// the latest release of its repository on GitHub, and fails when the site
// is behind. It needs the network, so it runs on a schedule
// (.github/workflows/releases.yml) and not in the pull request checks.

"use strict";

const { loadData } = require("./build_projects.js");

const REPO = /^https:\/\/github\.com\/([^/]+)\/([^/]+)$/;

async function latestRelease(owner, name) {
  const headers = { Accept: "application/vnd.github+json" };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  const url = `https://api.github.com/repos/${owner}/${name}/releases/latest`;
  const response = await fetch(url, { headers });
  if (!response.ok) {
    throw new Error(`${owner}/${name}: ${response.status} from ${url}`);
  }
  return response.json();
}

async function main() {
  let failed = false;
  for (const p of loadData().projects) {
    const match = REPO.exec(p.links.repo);
    if (!match) {
      console.error(`check_releases: ${p.slug}: unexpected repo link ${p.links.repo}`);
      failed = true;
      continue;
    }
    const [, owner, name] = match;
    const { tag_name: latest, html_url: page } = await latestRelease(owner, name);
    if (latest === p.version) {
      console.log(`check_releases: ${p.slug} ${p.version} is the latest release`);
    } else {
      console.error(`check_releases: ${p.slug} shows ${p.version}, the latest release is ${latest}`);
      failed = true;
    }
    if (p.links.release !== page) {
      console.error(`check_releases: ${p.slug} links ${p.links.release}, the latest release is at ${page}`);
      failed = true;
    }
  }
  if (failed) {
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(`check_releases: ${error.message}`);
  process.exit(1);
});
