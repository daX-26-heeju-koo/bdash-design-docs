import { defineConfig } from "vitepress";
import { withMermaid } from "vitepress-plugin-mermaid";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * 指定されたディレクトリ内のサブディレクトリを読み込み、サイドバーのアイテムを生成します。
 * @param {string} dir - 'docs'ディレクトリからの相対パス (例: 'features')
 * @returns {import('vitepress').DefaultTheme.SidebarItem[]}
 */
function getDynamicSidebarItems(dir) {
  const dirPath = path.resolve(__dirname, `../${dir}`);
  if (!fs.existsSync(dirPath)) {
    return [];
  }

  const subDirs = fs
    .readdirSync(dirPath)
    .filter((file) => fs.statSync(path.join(dirPath, file)).isDirectory());

  return subDirs.map((subDir) => {
    const subDirPath = path.join(dirPath, subDir);
    const files = fs
      .readdirSync(subDirPath)
      .filter((file) => file.endsWith(".md"));

    const items = files.map((file) => ({
      text: path.basename(file, ".md"),
      link: `/${dir}/${subDir}/${file}`,
    }));

    return {
      text: subDir,
      collapsible: true,
      items,
    };
  });
}

export default withMermaid(
  defineConfig({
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
    mermaid: {
      theme: "default",
      themeVariables: {
        fontFamily: "var(--vp-font-family-base)",
        fontSize: "14px",
        primaryColor: "#FFF8F8",
        primaryBorderColor: "#FFE6E5",
        primaryTextColor: "#666666",
      },
    },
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
          items: [
            { text: "はじめに", link: "/features/" },
            ...getDynamicSidebarItems("features"),
          ],
        },
        {
          text: "パフォーマンス改善",
          items: [
            { text: "はじめに", link: "/improvements/" },
            ...getDynamicSidebarItems("improvements"),
          ],
        },
        {
          text: "バグ改修",
          items: [
            { text: "はじめに", link: "/bug_fixes/" },
            ...getDynamicSidebarItems("bug_fixes"),
          ],
        },
        {
          text: "仕様変更",
          items: [
            { text: "はじめに", link: "/spec_changes/" },
            ...getDynamicSidebarItems("spec_changes"),
          ],
        },
        {
          text: "バージョンアップ対応",
          items: [
            { text: "はじめに", link: "/updates/" },
            ...getDynamicSidebarItems("updates"),
          ],
        },
        {
          text: "設計書フォーマット一覧",
          link: "/templates/",
        },
      ],
    },
  })
);
