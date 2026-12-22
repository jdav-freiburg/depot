/**
 * Version picker for the docs published on GitHub Pages.
 *
 * How docs versions work
 * ----------------------
 * Every version is a separate, complete build of this site, published into
 * its own folder of the `gh-pages` branch by .github/workflows/docs.yml:
 *
 *   /depot/                    latest = branch `main` (stable link)
 *   /depot/<tag>/              frozen snapshot of each `v*` git tag
 *   /depot/pr-preview/pr-<N>/  preview of pull request N, removed on close
 *   /depot/versions.json       list of published tags, written by
 *                              scripts/update-versions.mjs on each tag push
 *
 * This picker fetches /depot/versions.json in the browser, so every build,
 * including old ones, always lists all versions, even those released later.
 *
 * Why not Docusaurus' built-in docs versioning?
 * ---------------------------------------------
 * `docusaurus docs:version` copies all docs into `versioned_docs/` and builds
 * every version into one site. We decided against it (2026-12-21) because:
 *   - PR previews need separately built folders anyway; building per git ref
 *     gives versions and previews one shared mechanism.
 *   - An old version stays exactly as it was built and released. Native
 *     versioning rebuilds old snapshots with today's theme, plugins and
 *     config, which can change or break them.
 *   - The repo holds no full copies of the docs per version; git tags are
 *     the snapshots.
 * The cost is this small component plus the versions.json script, and that
 * switching versions lands on the version's start page rather than the
 * same page in the other version.
 */
import React, { useEffect, useState } from "react";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import DropdownNavbarItem from "@theme/NavbarItem/DropdownNavbarItem";

type Props = {
  mobile?: boolean;
  position?: "left" | "right";
};

type VersionsFile = { versions?: unknown };

export default function VersionPicker({ mobile, position }: Props) {
  const { siteConfig } = useDocusaurusContext();
  const siteRoot = siteConfig.customFields?.siteRoot as string;
  const versionLabel = siteConfig.customFields?.versionLabel as string;
  const [versions, setVersions] = useState<string[]>([]);

  useEffect(() => {
    // Missing file (local dev, before the first tag) just means no tags.
    fetch(`${siteRoot}versions.json`)
      .then((res) => (res.ok ? (res.json() as Promise<VersionsFile>) : {}))
      .then((data: VersionsFile) => {
        if (Array.isArray(data.versions)) {
          setVersions(data.versions.filter((v) => typeof v === "string"));
        }
      })
      .catch(() => {});
  }, [siteRoot]);

  const activeClass = mobile ? "menu__link--active" : "dropdown__link--active";
  const entries = [
    { label: "latest (main)", href: siteRoot, current: versionLabel === "latest" },
    ...versions.map((v) => ({
      label: v,
      href: `${siteRoot}${v}/`,
      current: v === versionLabel,
    })),
  ];

  const items = entries.map(({ label, href, current }) => ({
    label,
    href,
    // Each version is a separate site: plain page load, no baseUrl prefix,
    // no client-side routing (a non-_self target forces a regular <a>).
    autoAddBaseUrl: false,
    target: "_top",
    className: current ? activeClass : undefined,
  }));

  return (
    <DropdownNavbarItem
      mobile={mobile}
      position={position}
      label={versionLabel}
      items={items}
    />
  );
}
