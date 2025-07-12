# バグ改修 (Bug Fixes)

このディレクトリはバグ改修の設計書を管理するためのディレクトリです。

## ディレクトリ構成

バグ改修を行う際は、以下の手順でディレクトリと設計書を作成してください。

### 1. 開発対象IDディレクトリの作成

開発対象ID（DEVxxxxxx形式）でディレクトリを作成します。

```
docs/bug_fixes/DEVxxxxxx/
```

例：
```
docs/bug_fixes/DEV001235/
```

### 2. 設計書の作成

作成したディレクトリ内に以下の設計書を作成します：

#### 基本設計書
- ファイル名: `basic_design.md`
- テンプレート: [/docs/templates/bugfix-basic-design-fmt.md](/docs/templates/bugfix-basic-design-fmt.md)
- 用途: 不具合の原因分析、影響範囲、修正方針を記載

#### 詳細設計書
- ファイル名: `detail_design.md`
- テンプレート: [/docs/templates/bugfix-detail-design-fmt.md](/docs/templates/bugfix-detail-design-fmt.md)
- 用途: 具体的な修正内容、実装詳細、テスト方針を記載

### 3. 作成例

```
docs/bug_fixes/DEV001235/
├── basic_design.md      # 基本設計書
└── detail_design.md     # 詳細設計書
```

## テンプレートの使用方法

1. 該当するテンプレートファイルをコピー
2. 開発対象IDを実際のIDに置換（DEVXXXXX → DEVxxxxxx）
3. 各セクションに必要な情報を記載
4. 特に原因分析と修正方針を詳細に記載

## 関連テンプレート

- [バグ改修基本設計書テンプレート](/docs/templates/bugfix-basic-design-fmt.md)
- [バグ改修詳細設計書テンプレート](/docs/templates/bugfix-detail-design-fmt.md)
- [サブテンプレート一覧](/docs/templates/sub_templates/)
