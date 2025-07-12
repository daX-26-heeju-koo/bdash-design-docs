# パフォーマンス改善 (Performance Improvements)

このディレクトリはパフォーマンス改善の設計書を管理するためのディレクトリです。

## ディレクトリ構成

パフォーマンス改善を行う際は、以下の手順でディレクトリと設計書を作成してください。

### 1. 開発対象IDディレクトリの作成

開発対象ID（DEVxxxxxx形式）でディレクトリを作成します。

```
docs/improvements/DEVxxxxxx/
```

例：
```
docs/improvements/DEV001237/
```

### 2. 設計書の作成

作成したディレクトリ内に以下の設計書を作成します：

#### 基本設計書
- ファイル名: `basic_design.md`
- テンプレート: [/docs/templates/feature-small-basic-design-fmt.md](/docs/templates/feature-small-basic-design-fmt.md) を参考（パフォーマンス改善用にカスタマイズ）
- 用途: 現状の問題点、改善目標、改善方針を記載

#### 詳細設計書
- ファイル名: `detail_design.md`
- テンプレート: [/docs/templates/feature-detail-design-fmt.md](/docs/templates/feature-detail-design-fmt.md) を参考
- 用途: 具体的な改善手法、実装詳細、性能測定方法を記載

### 3. 作成例

```
docs/improvements/DEV001237/
├── basic_design.md      # 基本設計書
└── detail_design.md     # 詳細設計書
```

## テンプレートの使用方法

1. 該当するテンプレートファイルをコピー
2. 開発対象IDを実際のIDに置換（DEVXXXXX → DEVxxxxxx）
3. 現状の性能問題を定量的に記載
4. 改善目標を具体的な数値で設定
5. 改善前後の性能比較を記載

## パフォーマンス改善特有の記載事項

- **現状の問題点**: レスポンス時間、スループット、リソース使用量等
- **改善目標**: 具体的な数値目標（例：レスポンス時間を50%短縮）
- **測定方法**: 性能測定の手法とツール
- **改善手法**: アルゴリズム最適化、キャッシュ導入、インデックス追加等
- **リスク評価**: 改善による副作用や影響範囲

## 関連テンプレート

- [新規機能（小規模）基本設計書テンプレート](/docs/templates/feature-small-basic-design-fmt.md)
- [新規機能詳細設計書テンプレート](/docs/templates/feature-detail-design-fmt.md)
- [サブテンプレート一覧](/docs/templates/sub_templates/)
