## 1. 概要
### 1-1. インプット情報
- UIリンク: https://xd.adobe.com/view/9689e135-c764-462e-91dd-2d4837743e2d-c3da/screen/e0507973-5512-4fd3-a840-333c998c9d08/
- 画面項目定義: 運用履歴表示モーダル

### 1-2. 処理概要
配信制御操作（配信設定の運用停止/再開）の履歴を表示するモーダルコンポーネント。
モーダル表示中は10秒間隔で自動的に履歴情報を更新し、処理中のタスクの進捗をリアルタイムで確認できる。

## 2. コンポーネント設計

### 2-1. 構成図
```
StatusUpdateHistoryModal.vue（親コンポーネント）
├── ModalHeader.vue（ヘッダー部分）
│   ├── タイトル表示
│   └── 閉じるボタン
├── HistoryFilter.vue（フィルター部分）
│   ├── 期間指定
│   ├── アカウント検索
│   └── ステータスフィルター
├── HistoryTable.vue（履歴テーブル部分）
│   ├── テーブルヘッダー
│   ├── 履歴行表示
│   └── ローディング表示
└── Pagination.vue（ページネーション部分）
```

### 2-2. 関係図
```mermaid
graph TD
    A[ScenarioManagementPage] --> B[StatusUpdateHistoryModal]
    B --> C[ModalHeader]
    B --> D[HistoryFilter]
    B --> E[HistoryTable]
    B --> F[Pagination]
    
    B -.->|10秒ごと| G[履歴更新API]
    B --> H[履歴一覧API]
    
    D -->|フィルター変更| B
    F -->|ページ変更| B
```

### 2-3. 処理内容

#### 1. モーダル表示時の初期化処理
- **コンポーネント名**: StatusUpdateHistoryModal.vue
- **トリガー**: モーダルオープン時（props.isOpenがtrueに変更）
- **処理内容**:
  1. 履歴一覧APIを呼び出して初期データ取得
  2. 処理中のタスクIDを収集
  3. 10秒間隔の自動更新を開始
- **リポジトリ名/ファイルパス**: `sysadmin4th/app/javascript/src/components/authority_management/StatusUpdateHistoryModal.vue`

#### 2. 10秒間隔の自動更新処理
- **コンポーネント名**: StatusUpdateHistoryModal.vue
- **トリガー**: setIntervalによる10秒ごとの実行
- **処理内容**:
  1. **ポーリング開始判定**: 処理中のタスクが存在する場合のみ自動更新を開始
  2. **10秒間隔実行**: setIntervalを使用して定期的にリアルタイム更新APIを呼び出し
  3. **差分データ取得**: 最終更新日時以降の変更があったタスクのみを取得
  4. **履歴項目更新**: 取得した更新データで既存の履歴項目を部分更新
  5. **処理中タスク再確認**: 更新後に処理中ステータスのタスクを再チェック
  6. **ポーリング停止判定**: 処理中タスクがなくなった場合は自動更新を停止
- **リポジトリ名/ファイルパス**: `app/javascript/src/components/authority_management/StatusUpdateHistoryModal.vue`
- 次の処理を参考 /zelda-action4th/app/javascript/src/pages/mails/contents/Editor/Html/GuiEditorBody.vue

#### 3. モーダルクローズ時のクリーンアップ処理
- **コンポーネント名**: StatusUpdateHistoryModal.vue
- **トリガー**: モーダルクローズ時（props.isOpenがfalseに変更）またはコンポーネント破棄時
- **処理内容**:
  1. **インターバル停止**: setIntervalで設定された定期実行タイマーをクリア
  2. **モーダル開閉監視**: Vueのwatchを使用してモーダル表示状態を監視
  3. **オープン時処理**: モーダル表示時に履歴データ取得とポーリング開始を実行
  4. **クローズ時処理**: モーダル非表示時にポーリングを確実に停止
  5. **コンポーネント破棄時処理**: onBeforeUnmountフックでメモリリーク防止のためタイマーを停止
- **リポジトリ名/ファイルパス**: `sysadmin4th/app/javascript/src/components/authority_management/StatusUpdateHistoryModal.vue`

#### 4. フィルター処理
- **コンポーネント名**: HistoryFilter.vue
- **トリガー**: フィルター条件変更時
- **処理内容**:
  1. フィルター条件をemitで親コンポーネントに通知
  2. 親コンポーネントで履歴一覧を再取得
  3. ポーリングをリセット
- **リポジトリ名/ファイルパス**: `sysadmin4th/app/javascript/src/components/scenario_management/HistoryFilter.vue`

#### 5. ページネーション処理
- **コンポーネント名**: Pagination.vue
- **トリガー**: ページ番号クリック時
- **処理内容**:
  1. 選択されたページ番号をemitで親コンポーネントに通知
  2. 親コンポーネントで該当ページのデータを取得
- **リポジトリ名/ファイルパス**: 共通コンポーネントを使用

## 3. 状態管理

### 3-1. ローカルステート
- **state**: リアクティブな状態管理オブジェクト
  - **histories**: 履歴データの配列（取得した操作履歴の一覧を格納）
  - **pagination**: ページネーション情報オブジェクト
    - totalCount: 総件数（初期値: 0）
    - totalPages: 総ページ数（初期値: 0）
    - currentPage: 現在のページ番号（初期値: 1）
    - perPage: 1ページあたりの表示件数（初期値: 50）
  - **filter**: フィルター条件オブジェクト
    - fromDate: 開始日（初期値: null）
    - toDate: 終了日（初期値: null）
    - accountName: アカウント名フィルタ（初期値: 空文字）
    - status: ステータスフィルタ配列（初期値: 空配列）
  - **isLoading**: ローディング状態の真偽値（初期値: false）
  - **error**: エラー情報（初期値: null）

- **interval**: setIntervalの識別子（タイマー管理用、初期値: null）
- **processingTaskIds**: 処理中のタスクID配列（ポーリング対象、初期値: 空配列）
- **lastUpdatedAt**: 最終更新日時（差分取得用、初期値: null）

### 3-2. エラーハンドリング
- API通信エラー時はエラーメッセージを表示
- 3回連続でエラーが発生した場合は自動更新を停止
- ネットワーク切断時は自動的にリトライ
