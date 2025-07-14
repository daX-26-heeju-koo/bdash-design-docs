## 1. 概要
### 1-1. インプット情報
- UIリンク: Push通知(FANSHIP)コンテンツ管理画面
- 画面項目定義: コンテンツ一覧、作成、編集、プレビュー

### 1-2. 処理概要
Push通知(FANSHIP)のコンテンツを管理するための画面群を実装します。コンテンツの作成、編集、一覧表示、プレビュー、アーカイブなどの機能を提供し、FANSHIPを通じて配信するプッシュ通知コンテンツを管理します。

## 2. コンポーネント設計

### 2-1. 構成図
```
Push通知(FANSHIP)管理
├── コンテンツ一覧画面 (/push_fanships/contents)
│   ├── Header.vue
│   ├── ContentList.vue
│   └── BulkActionModal.vue
├── コンテンツ作成/編集画面 (/push_fanships/contents/new, /edit/:id)
│   ├── ContentForm.vue
│   ├── SmartphonePreviewer.vue
│   └── TestDeliveryModal.vue
└── Vuexストア
    └── resources/push_fanships/content.js
```

### 2-2. 関係図
```mermaid
graph TB
    A[Router] --> B[ContentList画面]
    A --> C[ContentForm画面]
    B --> D[Vuex Store]
    C --> D
    D --> E[Backend API]
    C --> F[SmartphonePreviewer]
    B --> G[BulkActionModal]
    C --> H[TestDeliveryModal]
```

### 2-3. 処理内容

#### 1. コンテンツ一覧表示
- **コンポーネント名**: push_fanships/contents/index.vue
- **トリガー**: 画面遷移時、検索・フィルタ操作時
- **処理内容**:
  1. Vuexアクション`load`を呼び出してコンテンツ一覧を取得
  2. フォルダ階層での表示対応（親フォルダID管理）
  3. 検索条件（名前、ステータス）によるフィルタリング
  4. ページネーション処理
  5. 一括操作（アーカイブ/アーカイブ解除）の実装
- **リポジトリ名/ファイルパス**: zelda-action4th/app/javascript/src/pages/push_fanships/contents/index.vue

#### 2. コンテンツ作成・編集フォーム
- **コンポーネント名**: push_fanships/contents/new.vue, edit.vue
- **トリガー**: フォーム入力時、保存ボタンクリック時
- **処理内容**:
  1. コンテンツ基本情報の入力
     - コンテンツ名
     - メッセージ本文（最大240文字）
     - 通知タイトル（オプション）
     - 通知メッセージ
     - 画像URL（オプション）
     - リダイレクトURL（オプション）
  2. リアルタイムプレビュー更新
  3. 下書き保存機能
  4. バリデーション処理
- **リポジトリ名/ファイルパス**: 
  - zelda-action4th/app/javascript/src/pages/push_fanships/contents/new.vue
  - zelda-action4th/app/javascript/src/pages/push_fanships/contents/edit.vue

#### 3. スマートフォンプレビュー
- **コンポーネント名**: SmartphonePreviewer.vue
- **トリガー**: コンテンツデータ変更時
- **処理内容**:
  1. iOS/Android切り替え対応
  2. 通知プレビューの表示
     - 通知タイトル
     - 通知メッセージ
     - 画像表示（設定時）
  3. アプリ内表示プレビュー
     - メッセージ本文
     - リダイレクトボタン（設定時）
- **リポジトリ名/ファイルパス**: zelda-action4th/app/javascript/src/components/common/SmartphonePreviewer.vue

#### 4. Vuexストア実装
- **コンポーネント名**: resources/push_fanships/content.js
- **トリガー**: 各コンポーネントからのアクション呼び出し時
- **処理内容**:
  - State管理：
    - `pushContent`: 編集中のコンテンツ
    - `records`: コンテンツ一覧
    - `logs`: 更新履歴
    - `usageStatus`: 利用状況
  - Actions：
    - `create`: 新規作成API呼び出し
    - `update`: 更新API呼び出し
    - `load`: 一覧取得API呼び出し
    - `show`: 詳細取得API呼び出し
    - `destroy`: 削除API呼び出し
    - `bulkArchive`: 一括アーカイブAPI呼び出し
    - `copy`: 複製API呼び出し
  - Mutations：
    - 各種状態更新処理
- **リポジトリ名/ファイルパス**: zelda-action4th/app/javascript/src/store/modules/resources/push_fanships/content.js

#### 5. ルーティング設定
- **コンポーネント名**: push_fanships.js（ルーター設定）
- **トリガー**: アプリケーション初期化時
- **処理内容**:
  ```javascript
  {
    path: '/push_fanships/contents',
    name: 'push_fanships_contents',
    component: () => import('pages/push_fanships/contents/index'),
  },
  {
    path: '/push_fanships/contents/new',
    name: 'new_push_fanships_content',
    component: () => import('pages/push_fanships/contents/new'),
  },
  {
    path: '/push_fanships/contents/:id/edit',
    name: 'edit_push_fanships_content',
    component: () => import('pages/push_fanships/contents/edit'),
  }
  ```
- **リポジトリ名/ファイルパス**: zelda-action4th/app/javascript/src/router/modules/push_fanships.js