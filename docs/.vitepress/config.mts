import { defineConfig } from "vitepress";

export default defineConfig({
  title: "bdash design docs",
  description: "bdash documentation",
  base: process.env.VITE_BASE_URL || "/",
  head: [["link", { rel: "icon", href: "/favicon.ico" }]],
  lastUpdated: true,
  vite: {
    server: {
      port: 5173,
    },
  },
  ignoreDeadLinks: true,
  themeConfig: {
    search: {
      provider: "local",
    },
    outline: {
      level: [2, 3],
    },
    sidebar: [
      {
        text: "はじめに",
        link: "/",
      },
      {
        text: "新規機能",
        link: "/features/",
      },
      {
        text: "パフォーマンス改善",
        link: "/improvements/",
      },
      {
        text: "バグ改修",
        link: "/bug_fixes/",
      },
      {
        text: "仕様変更",
        link: "/spec_changes/",
      },
      {
        text: "バージョンアップ対応",
        link: "/updates/",
      },
      {
        text: "設計書フォーマット一覧",
        link: "/templates/",
      },
    ],
  },
});
