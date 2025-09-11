# 【詳細設計書】配信設定一覧画面（Index.vue）

## 1. 概要
### 1-1. インプット情報
- UIリンク: https://xd.adobe.com/view/9689e135-c764-462e-91dd-2d4837743e2d-c3da/screen/e0507973-5512-4fd3-a840-333c998c9d08/
- 画面項目定義: 配信設定一覧画面の基本設計書参照

### 1-2. 処理概要
配信設定一覧画面のメインコンポーネント。全アカウントの配信設定を運用中/停止中のタブで切り替えて表示し、配信の検索・フィルタリング・ステータス変更などの機能を提供する。

## 2. コンポーネント設計

### 2-1. 構成図
```
Index.vue
├── Header
│   ├── f-breadcrumb（パンくず）
│   └── f-admin-header-control（ヘッダーコントロール）
├── Tab
│   └── f-frame-tab-slime（運用中/停止中タブ）
├── Content
│   ├── Running.vue（運用中タブ内容）
│   └── Stopped.vue（停止中タブ内容）
└── Modal
    ├── DeliveryDetailModal.vue（配信詳細）
    ├── ChangeStatusModal.vue（ステータス変更確認）
    ├── ChangeStatusAlertModal.vue（ステータス変更警告）
    └── LoadingModal.vue（ローディング）
```

### 2-2. 関係図
```mermaid
graph TD
    A[Index.vue] --> B[list.js Store]
    A --> C[Running.vue]
    A --> D[Stopped.vue]
    A --> E[DeliveryDetailModal.vue]
    A --> F[ChangeStatusModal.vue]
    A --> G[ChangeStatusAlertModal.vue]
    A --> H[LoadingModal.vue]
    C --> I[DxNestedCellTable.vue]
    D --> J[DxCellTable.vue]
    B --> K[API通信]
```

### 2-3. 処理内容

#### 1. 初期化処理
- **コンポーネント名**: Index.vue
- **トリガー**: mounted()
- **処理内容**:
  1. ルートパラメータからタブ選択状態を取得
  2. list.jsストアの初期化
  3. 配信設定一覧データの取得（運用中または停止中）
  4. ユーザー権限情報の取得
- **リポジトリ名/ファイルパス**: app/javascript/src/pages/deliveries/Index.vue

#### 2. タブ切り替え処理
- **コンポーネント名**: Index.vue
- **トリガー**: f-frame-tab-slimeのchange-tabイベント
- **処理内容**:
  1. 選択されたタブの識別（running/stopped）
  2. list.jsストアのタブ状態更新
  3. 対応するデータの取得
  4. URLパラメータの更新
- **リポジトリ名/ファイルパス**: app/javascript/src/pages/deliveries/Index.vue

#### 3. 配信設定選択処理
- **コンポーネント名**: Index.vue
- **トリガー**: Running.vue/Stopped.vueからのcheckedイベント
- **処理内容**:
  1. 選択された配信設定IDの収集
  2. list.jsストアの選択状態更新
  3. 一括操作ボタンの有効/無効切り替え
- **リポジトリ名/ファイルパス**: app/javascript/src/pages/deliveries/Index.vue

#### 4. ステータス変更処理
- **コンポーネント名**: Index.vue
- **トリガー**: ツールバーのステータス変更ボタンクリック
- **処理内容**:
  1. 選択された配信設定の確認
  2. ステータス変更制限チェック
  3. ChangeStatusModal.vueの表示
  4. 確認後、APIへステータス変更リクエスト
  5. 一覧データの再取得
- **リポジトリ名/ファイルパス**: app/javascript/src/pages/deliveries/Index.vue

#### 5. 配信詳細表示処理
- **コンポーネント名**: Index.vue
- **トリガー**: Running.vue/Stopped.vueからのshow-detailイベント
- **処理内容**:
  1. 配信設定IDの取得
  2. 配信詳細APIの呼び出し
  3. DeliveryDetailModal.vueの表示
- **リポジトリ名/ファイルパス**: app/javascript/src/pages/deliveries/Index.vue

#### 6. データエクスポート処理
- **コンポーネント名**: Index.vue
- **トリガー**: ツールバーのダウンロードボタンクリック
- **処理内容**:
  1. 現在の検索条件・フィルタ条件の取得
  2. エクスポートAPIの呼び出し
  3. CSVファイルのダウンロード
- **リポジトリ名/ファイルパス**: app/javascript/src/pages/deliveries/Index.vue

## 3. データバインディング

### 3-1. Props
なし（ルートコンポーネントのため）

### 3-2. Data
- **currentTab**: 現在選択されているタブの状態を管理（初期値: 'running'）
- **isLoading**: データ取得中のローディング状態を管理（初期値: false）
- **showDetailModal**: 配信詳細モーダルの表示/非表示を制御（初期値: false）
- **showStatusModal**: ステータス変更確認モーダルの表示/非表示を制御（初期値: false）
- **showAlertModal**: ステータス変更警告モーダルの表示/非表示を制御（初期値: false）
- **selectedDeliveryId**: 詳細表示で選択された配信IDを保持（初期値: null）
- **selectedDeliveryType**: 詳細表示で選択された配信タイプを保持（初期値: null）

### 3-3. Computed
- **Vuexストアからのマッピング**:
  - **runningItems**: 運用中の配信設定一覧データ（deliveries/listストアから取得）
  - **stoppedItems**: 停止中の配信設定一覧データ（deliveries/listストアから取得）
  - **selectedIds**: 選択されている配信設定のID配列（deliveries/listストアから取得）
  - **filters**: 現在適用されているフィルタ条件（deliveries/listストアから取得）
  - **pagination**: ページネーション情報（現在ページ、総件数等）（deliveries/listストアから取得）

- **算出プロパティ**:
  - **selectedCount**: selectedIds配列の長さから選択された配信設定の数を算出
  - **canBatchUpdate**: selectedCountが1以上の場合にtrueを返し、一括操作ボタンの有効/無効を制御

### 3-4. Methods
- **fetchDeliveries**: 配信設定一覧データを取得するメソッド
  - ローディング状態をtrueに設定
  - 現在のタブに応じて運用中または停止中の配信データを取得するアクションをディスパッチ
  - 処理完了後、ローディング状態をfalseに戻す
  - エラー発生時もローディング状態を適切に解除

- **handleTabChange**: タブ切り替え時の処理
  - 引数で受け取ったタブ名をcurrentTabに設定
  - URLのクエリパラメータを更新してタブ状態を保持
  - fetchDeliveriesを呼び出してデータを再取得

- **showDeliveryDetail**: 配信詳細モーダルを表示するメソッド
  - 引数で受け取った配信IDと配信タイプを保存
  - showDetailModalをtrueに設定してモーダルを表示

- **handleStatusChange**: ステータス変更処理の開始
  - checkStatusRestrictionsメソッドで制限対象の配信が含まれているかチェック
  - 制限対象が含まれている場合は警告モーダルを表示
  - 問題がない場合は確認モーダルを表示

## 4. イベント処理

### 4-1. 受信イベント
- `checked` (from Running/Stopped): 配信設定の選択状態変更
- `show-detail` (from Running/Stopped): 配信詳細表示要求
- `request-refresh` (from Modals): データ再取得要求

### 4-2. 発行イベント
なし（ルートコンポーネントのため）

## 5. API連携
- `/ajax/deliveries` - 配信一覧取得（status、timing_typeパラメータで切り替え）
- `/ajax/deliveries/:id` - 配信詳細取得
- `/ajax/deliveries/batch/status` - 一括ステータス変更

## 6. エラーハンドリング
- API通信エラー時は、f-toastでエラーメッセージを表示
- 権限エラーの場合は、専用のエラー画面を表示
- ネットワークエラーの場合は、リトライボタンを表示

## 7. パフォーマンス考慮事項
- 大量データ対応のため、無限スクロールを実装
- タブ切り替え時は、前のタブのデータをキャッシュ
- 検索・フィルタリングはデバウンス処理を実装（500ms）