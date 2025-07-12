# 仕様変更 (Specification Changes)

このディレクトリは仕様変更の設計書を管理するためのディレクトリです。

## ディレクトリ構成

仕様変更を行う際は、以下の手順でディレクトリと設計書を作成してください。

### 1. 開発対象IDディレクトリの作成

開発対象ID（DEVxxxxxx形式）でディレクトリを作成します。

```
docs/spec_changes/DEVxxxxxx/
```

例：
```
docs/spec_changes/DEV001236/
```

### 2. 設計書の作成

作成したディレクトリ内に以下の設計書を作成します：

#### 基本設計書
- ファイル名: `basic_design.md`
- テンプレート: [/docs/templates/specification-change-overview.md](/docs/templates/specification-change-overview.md)
- 用途: 仕様変更の背景、変更前後の比較、影響範囲を記載

#### 詳細設計書
- ファイル名: `detail_design.md`
- テンプレート: 機能追加の場合は [/docs/templates/feature-detail-design-fmt.md](/docs/templates/feature-detail-design-fmt.md)、修正の場合は [/docs/templates/bugfix-detail-design-fmt.md](/docs/templates/bugfix-detail-design-fmt.md) を参考
- 用途: 具体的な変更内容、実装詳細、移行方針を記載

### 3. 作成例

```
docs/spec_changes/DEV001236/
├── basic_design.md      # 基本設計書
└── detail_design.md     # 詳細設計書
```

## テンプレートの使用方法

1. 該当するテンプレートファイルをコピー
2. 開発対象IDを実際のIDに置換（DEVXXXXX → DEVxxxxxx）
3. 変更前後の仕様を明確に記載
4. 既存機能への影響を詳細に分析

## 関連テンプレート

- [仕様変更概要テンプレート](/docs/templates/specification-change-overview.md)
- [新規機能詳細設計書テンプレート](/docs/templates/feature-detail-design-fmt.md)
- [バグ改修詳細設計書テンプレート](/docs/templates/bugfix-detail-design-fmt.md)
- [サブテンプレート一覧](/docs/templates/sub_templates/)
