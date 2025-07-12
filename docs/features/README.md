# 新規機能開発 (Features)

このディレクトリは新規機能開発の設計書を管理するためのディレクトリです。

## ディレクトリ構成

新規機能開発を行う際は、以下の手順でディレクトリと設計書を作成してください。

### 1. 開発対象IDディレクトリの作成

開発対象ID（DEVxxxxxx形式）でディレクトリを作成します。

```
docs/features/DEVxxxxxx/
```

例：
```
docs/features/DEV001234/
```

### 2. 設計書の作成

作成したディレクトリ内に以下の設計書を作成します：

#### 基本設計書
- ファイル名: `basic_design.md`
- テンプレート: [/docs/templates/feature-small-basic-design-fmt.md](/docs/templates/feature-small-basic-design-fmt.md) または [/docs/templates/feature-large-basic-design-fmt.md](/docs/templates/feature-large-basic-design-fmt.md)
- 用途: 機能の概要、要件、全体的な設計方針を記載

#### 詳細設計書
- ファイル名: `detail_design.md`
- テンプレート: [/docs/templates/feature-detail-design-fmt.md](/docs/templates/feature-detail-design-fmt.md)
- 用途: 実装に必要な詳細仕様、API設計、データベース設計等を記載

### 3. 作成例

```
docs/features/DEV001234/
├── basic_design.md      # 基本設計書
└── detail_design.md     # 詳細設計書
```

## テンプレートの使用方法

1. 該当するテンプレートファイルをコピー
2. 開発対象IDを実際のIDに置換（DEVXXXXX → DEVxxxxxx）
3. 各セクションに必要な情報を記載
4. 不要なセクションは削除またはコメントアウト

## 関連テンプレート

- [新規機能（小規模）基本設計書テンプレート](/docs/templates/feature-small-basic-design-fmt.md)
- [新規機能（大規模）基本設計書テンプレート](/docs/templates/feature-large-basic-design-fmt.md)
- [新規機能詳細設計書テンプレート](/docs/templates/feature-detail-design-fmt.md)
- [サブテンプレート一覧](/docs/templates/sub_templates/)
