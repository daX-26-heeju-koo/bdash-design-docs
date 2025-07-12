# バージョンアップ対応 (Version Updates)

このディレクトリはバージョンアップ対応の設計書を管理するためのディレクトリです。

## ディレクトリ構成

バージョンアップ対応を行う際は、以下の手順でディレクトリと設計書を作成してください。

### 1. 開発対象IDディレクトリの作成

開発対象ID（DEVxxxxxx形式）でディレクトリを作成します。

```
docs/updates/DEVxxxxxx/
```

例：
```
docs/updates/DEV001238/
```

### 2. 設計書の作成

作成したディレクトリ内に以下の設計書を作成します：

#### 基本設計書
- ファイル名: `basic_design.md`
- テンプレート: [/docs/templates/specification-change-overview.md](/docs/templates/specification-change-overview.md) を参考
- 用途: バージョンアップの背景、変更内容、影響範囲を記載

#### 詳細設計書
- ファイル名: `detail_design.md`
- テンプレート: [/docs/templates/feature-detail-design-fmt.md](/docs/templates/feature-detail-design-fmt.md) を参考
- 用途: 具体的な対応内容、移行手順、テスト方針を記載

### 3. 作成例

```
docs/updates/DEV001238/
├── basic_design.md      # 基本設計書
└── detail_design.md     # 詳細設計書
```

## テンプレートの使用方法

1. 該当するテンプレートファイルをコピー
2. 開発対象IDを実際のIDに置換（DEVXXXXX → DEVxxxxxx）
3. バージョンアップの詳細情報を記載
4. 既存機能への影響を詳細に分析
5. 移行計画とロールバック手順を記載

## バージョンアップ対応特有の記載事項

- **対象ライブラリ/フレームワーク**: 更新対象とバージョン情報
- **変更内容**: 新機能、廃止機能、破壊的変更等
- **影響範囲**: 既存コードへの影響とその対応方法
- **移行手順**: 段階的な移行計画
- **互換性**: 後方互換性の有無と対応方法
- **ロールバック手順**: 問題発生時の復旧方法
- **テスト方針**: 回帰テストと新機能テストの計画

## 関連テンプレート

- [仕様変更概要テンプレート](/docs/templates/specification-change-overview.md)
- [新規機能詳細設計書テンプレート](/docs/templates/feature-detail-design-fmt.md)
- [バグ改修詳細設計書テンプレート](/docs/templates/bugfix-detail-design-fmt.md)
- [サブテンプレート一覧](/docs/templates/sub_templates/)
