# bdash-design-docs

## 概要

このリポジトリはb→dashの設計書を管理するためのものです。

## 設計書公開ページ

設計書はGitHub Pagesで公開されています。

**🔗 公開URL**: https://scaling-adventure-4jmggjj.pages.github.io/

マージ後の設計書は上記URLで閲覧できます。Jiraには各開発対象IDの基本設計書へのリンクを添付してください。

## ディレクトリ構成

設計書は`docs`ディレクトリ以下に格納されています。ディレクトリ構成は以下の通りです。

```
docs/
├── bug_fixes/
├── features/
├── improvements/
├── spec_changes/
├── updates/
├── templates/
└── index.md
```

- **bug_fixes/**: バグ修正に関する設計書を格納します。
- **features/**: 新機能に関する設計書を格納します。
- **improvements/**: 既存機能の改善に関する設計書を格納します。
- **spec_changes/**: 仕様変更に関する設計書を格納します。
- **updates/**: 更新に関する設計書を格納します。
- **templates/**: 設計書のテンプレートを格納します。
- **index.md**: 設計書のトップページです。


## 設計書作成手順

### 構成
開発対象の種別によって、上記ディレクトリに開発対象ID(DEVxxxxxx)のディレクトリを作成し、
その中に基本設計書と詳細設計書を配置する。

基本設計書は基本的に1つだが、詳細設計書は複数になることもある。

例： 新規機能(DEV021977)の場合
```
docs/
├── features/
│   └── DEV021977/
│       ├── abstract.md
│       ├── backend_api_01.md
│       ├── frontend_api_01.md
│       └── frontend_api_02.md
```

### ルール
- 基本設計書のFMTは開発種別ごとに用意されたものを用いる
  例: 新規機能の場合は `docs/templates/feature_abstract_fmt.md` を使用
- 詳細設計書のFMTは追加する処理ごとのフォーマットを用いる
  - 新規追加
    - grapesやajax controllerなどのAPI: `docs/templates/backend_api_n_fmt.md` を使用
    - バッチ処理: `docs/templates/backend_batch_n_fmt.md` を使用
    - フロントコンポーネント追加: `docs/templates/frontend_component_n_fmt.md` を使用
  - 既存機能の変更
    - バックエンドロジックの修正: `docs/templates/change_backend_logic_n_fmt.md` を使用
    - フロントエンドロジックの修正: `docs/templates/change_frontend_logic_n_fmt.md` を使用
- 詳細設計書の「n」の部分にはゼロ埋めして2桁の連番を割り当てる
- ロジック説明部分はソースコードを直接記載するのではなく、図や言葉を用いて説明する

## 設計レビュー
- 設計レビューの際はPR作成時に発行されるdocsのリンクを開いて行う
![alt text](./docs/.vitepress/public/pr_docs_link.png)
- 設計レビューが承認された場合は設計書ドキュメントのマージ依頼を出す
- Jiraにはマージ後のgithub pagesの基本設計書へのリンクを添付する
