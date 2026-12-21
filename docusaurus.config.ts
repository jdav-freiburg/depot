import { themes as prismThemes } from "prism-react-renderer";
import type { Config } from "@docusaurus/types";
import type * as Preset from "@docusaurus/preset-classic";

// This runs in Node.js - Don't use client-side code here (browser APIs, JSX...)

// Set by .github/workflows/docs.yml, see README "Deployment".
// DOCS_BASE_URL: where this build is served, e.g. /depot/, /depot/v2.0.0/,
//   /depot/pr-preview/pr-12/
// DOCS_SITE_ROOT: the GitHub Pages root that holds versions.json (/depot/)
// DOCS_VERSION_LABEL: shown on the version picker (latest, v2.0.0, PR #12)
const baseUrl = process.env.DOCS_BASE_URL || "/";
const siteRoot = process.env.DOCS_SITE_ROOT || baseUrl;
const versionLabel = process.env.DOCS_VERSION_LABEL || "dev";

const config: Config = {
  title: "Depot",
  tagline: "PSA Management and Reservation System",
  favicon: "img/favicon.ico",

  // Future flags, see https://docusaurus.io/docs/api/docusaurus-config#future
  future: {
    v4: true, // Improve compatibility with the upcoming Docusaurus v4
  },

  // Set the production url of your site here
  url: "https://jdav-freiburg.github.io",
  // Set the /<baseUrl>/ pathname under which your site is served
  // For GitHub pages deployment, it is often '/<projectName>/'
  baseUrl,

  customFields: {
    siteRoot,
    versionLabel,
  },

  // GitHub pages deployment config.
  // If you aren't using GitHub pages, you don't need these.
  organizationName: "jdav-freiburg", // Usually your GitHub org/user name.
  projectName: "depot", // Usually your repo name.

  onBrokenLinks: "throw",

  markdown: {
    mermaid: true,
  },
  themes: ["@docusaurus/theme-mermaid"],

  // Even if you don't use internationalization, you can use this field to set
  // useful metadata like html lang. For example, if your site is Chinese, you
  // may want to replace "en" with "zh-Hans".
  i18n: {
    defaultLocale: "en",
    locales: ["en"],
  },

  presets: [
    [
      "classic",
      {
        docs: {
          sidebarPath: "./sidebars.ts",
          // Please change this to your repo.
          // Remove this to remove the "edit this page" links.
          editUrl:
            "https://github.com/jdav-freiburg/depot/tree/main/packages/create-docusaurus/templates/shared/",
        },
        blog: {
          showReadingTime: false,
          feedOptions: {
            type: ["rss", "atom"],
            xslt: true,
          },
          // Please change this to your repo.
          // Remove this to remove the "edit this page" links.
          editUrl:
            "https://github.com/jdav-freiburg/depot/tree/main/packages/create-docusaurus/templates/shared/",
          // Useful options to enforce blogging best practices
          onInlineTags: "warn",
          onInlineAuthors: "warn",
          onUntruncatedBlogPosts: "warn",
        },
        theme: {
          customCss: "./src/css/custom.css",
        },
      } satisfies Preset.Options,
    ],
  ],

  themeConfig: {
    // Replace with your project's social card
    image: "img/docusaurus-social-card.jpg",
    colorMode: {
      respectPrefersColorScheme: true,
    },
    navbar: {
      title: "Depot",
      logo: {
        alt: "My Site Logo",
        src: "img/logo.svg",
      },
      items: [
        {
          type: "docSidebar",
          sidebarId: "docs",
          position: "left",
          label: "User documentation",
        },
        {
          type: "docSidebar",
          sidebarId: "dev",
          position: "left",
          label: "Developer documentation",
        },
        { to: "/blog", label: "Blog", position: "left" },
        {
          type: "custom-versionPicker",
          position: "right",
        },
        {
          href: "https://github.com/jdav-freiburg/depot",
          label: "GitHub",
          position: "right",
        },
      ],
    },
    footer: {
      style: "dark",
      links: [
        {
          title: "Docs",
          items: [
            {
              label: "Introduction",
              to: "/docs/user/intro",
            },
          ],
        },
        {
          title: "Community",
          items: [
            {
              label: "JDAV Freiburg",
              href: "https://www.jdav-freiburg.de/",
            },
            {
              label: "Instagram",
              href: "https://www.instagram.com/jdav.freiburg/",
            },
          ],
        },
        {
          title: "More",
          items: [
            {
              label: "Blog",
              to: "/blog",
            },
            {
              label: "GitHub",
              href: "https://github.com/jdav-freiburg",
            },
          ],
        },
      ],
      copyright: `Copyright © ${new Date().getFullYear()} jdav freiburg`,
    },
    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.dracula,
    },
  } satisfies Preset.ThemeConfig,
};

export default config;
