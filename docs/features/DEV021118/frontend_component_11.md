# 【詳細設計書】ステータス切替履歴画面

## 1. 概要
### 1-1. インプット情報
- UIリンク: https://xd.adobe.com/view/9689e135-c764-462e-91dd-2d4837743e2d-c3da/screen/e0507973-5512-4fd3-a840-333c998c9d08/
- 画面項目定義: シナリオ制御操作（シナリオの運用停止/再開）の履歴表示

### 1-2. 処理概要
シナリオのステータス変更履歴を表示するモーダルコンポーネント。誰が、いつ、どのような変更を行ったかを時系列で確認できる。モーダル表示中は10秒間隔で自動的に履歴情報を更新し、処理中のタスクの進捗をリアルタイムで確認できる。

## 2. コンポーネント設計

### 2-1. 構成図
```
StatusUpdateHistoryModal.vue
├── Modal部
│   └── browseback-modal（モーダル基底）
├── Header部
│   ├── タイトル（ステータス変更履歴）
│   └── 閉じるボタン
├── Filter部
│   ├── 期間指定
│   ├── アカウント検索
│   └── ステータスフィルター
├── Content部
│   ├── シナリオ情報サマリー
│   ├── 履歴タイムライン
│   │   ├── 変更日時
│   │   ├── 変更内容
│   │   ├── 実行者情報
│   │   └── 処理状態
│   └── ページネーション
└── Footer部
    └── 閉じるボタン
```

### 2-2. 関係図
```mermaid
graph TD
    A[StatusUpdateHistoryModal.vue] --> B[browseback-modal]
    A --> C[f-timeline]
    A --> D[f-icon]
    A --> E[f-pagination]
    A --> F[履歴一覧API]
    A -.->|10秒ごと| G[履歴更新API]
    
    H[シナリオ一覧画面] --> A
```

### 2-3. 処理内容

#### 1. モーダル表示時の初期化処理
- **コンポーネント名**: StatusUpdateHistoryModal.vue
- **トリガー**: モーダルオープン時（props.showがtrueに変更）
- **処理内容**:
  1. 履歴一覧APIを呼び出して初期データ取得
  2. 処理中のタスクIDを収集
  3. 10秒間隔の自動更新を開始
  4. タイムライン形式でのデータ整形
- **リポジトリ名/ファイルパス**: app/javascript/src/components/authority_management/StatusUpdateHistoryModal.vue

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
- **リポジトリ名/ファイルパス**: app/javascript/src/components/authority_management/StatusUpdateHistoryModal.vue
- **参考実装**: /zelda-action4th/app/javascript/src/pages/mails/contents/Editor/Html/GuiEditorBody.vue

#### 3. モーダルクローズ時のクリーンアップ処理
- **コンポーネント名**: StatusUpdateHistoryModal.vue
- **トリガー**: モーダルクローズ時（props.showがfalseに変更）またはコンポーネント破棄時
- **処理内容**:
  1. **インターバル停止**: setIntervalで設定された定期実行タイマーをクリア
  2. **モーダル開閉監視**: Vueのwatchを使用してモーダル表示状態を監視
  3. **オープン時処理**: モーダル表示時に履歴データ取得とポーリング開始を実行
  4. **クローズ時処理**: モーダル非表示時にポーリングを確実に停止
  5. **コンポーネント破棄時処理**: onBeforeUnmountフックでメモリリーク防止のためタイマーを停止
- **リポジトリ名/ファイルパス**: app/javascript/src/components/authority_management/StatusUpdateHistoryModal.vue

#### 3-1. ステータス切替処理の完了件数表示
- **コンポーネント名**: StatusUpdateHistoryModal.vue / Histories.vue
- **表示位置**: ステータス切替履歴画面のヘッダー部分
- **表示内容**:
  1. **完了件数の算出**: 
     - 分子: 「処理完了(success)」と「処理失敗(failed)」ステータスのレコード数の合計
     - 分母: 全レコード数
  2. **初期状態の表示**:
     - ステータス切替の履歴が存在しない場合: 「0件/0件」と表示
     - 履歴が存在する場合: 実際の件数を表示（例: 「5件/10件」）
  3. **リアルタイム更新**:
     - 10秒間隔のポーリングで件数を自動更新
     - 処理中のタスクが完了/失敗した際に件数が増加
- **実装ファイル**: 
  - zelda-sysadmin4th/app/javascript/src/pages/scenarios/history.js (completedCount computed)
  - zelda-sysadmin4th/app/javascript/src/pages/scenarios/Histories.vue (表示部分)

#### 4. フィルタリング処理
- **コンポーネント名**: StatusUpdateHistoryModal.vue
- **トリガー**: フィルタ条件の変更
- **処理内容**:
  1. 期間での絞り込み
  2. 変更タイプでの絞り込み（再開/停止）
  3. 実行者での絞り込み
  4. アカウント名での絞り込み
  5. フィルタ結果の再取得とポーリングリセット
- **リポジトリ名/ファイルパス**: app/javascript/src/components/authority_management/StatusUpdateHistoryModal.vue

#### 5. ページネーション処理
- **コンポーネント名**: StatusUpdateHistoryModal.vue
- **トリガー**: ページ番号クリック時
- **処理内容**:
  1. 選択されたページ番号のデータを取得
  2. 現在のフィルタ条件を維持
  3. スクロール位置を上部にリセット
- **リポジトリ名/ファイルパス**: app/javascript/src/components/authority_management/StatusUpdateHistoryModal.vue

#### 6. 履歴詳細表示処理
- **コンポーネント名**: StatusUpdateHistoryModal.vue
- **トリガー**: 履歴項目の展開
- **処理内容**:
  1. 変更詳細の表示
  2. 処理状態の表示（処理中/完了/エラー）
  3. エラー情報の表示（該当する場合）
  4. 一括変更の場合は対象配信一覧表示
- **リポジトリ名/ファイルパス**: app/javascript/src/components/authority_management/StatusUpdateHistoryModal.vue

## 3. データバインディング

### 3-1. Props
- **show**: Boolean型、必須。モーダルの表示制御
- **delivery**: Object型、必須。配信設定情報（id, account_id, account_name, scenario_name）
- **mode**: String型。表示モード（'single'：単一配信、'batch'：一括変更）

### 3-2. Data
- **histories**: 履歴データの配列
- **pagination**: ページネーション情報（currentPage, limit, total）
- **filters**: フィルタ条件（dateFrom, dateTo, changeType, userId, accountName）
- **isLoading**: ローディング状態
- **error**: エラー情報
- **interval**: setIntervalの識別子（タイマー管理用）
- **processingTaskIds**: 処理中のタスクID配列（ポーリング対象）
- **lastUpdatedAt**: 最終更新日時（差分取得用）
- **expandedHistoryIds**: 展開された履歴ID配列

### 3-3. Computed
- **modalTitle**: モード別のモーダルタイトル
- **filteredHistories**: フィルタ適用後の履歴データ
- **hasProcessingTasks**: 処理中タスクの存在判定
- **formattedHistories**: 表示用に整形された履歴データ

### 3-4. Methods
- **fetchHistories**: 履歴データ取得
- **startPolling**: ポーリング開始
- **stopPolling**: ポーリング停止
- **updateHistories**: 履歴データ更新（差分反映）
- **handleFilterChange**: フィルタ変更処理
- **handlePageChange**: ページ変更処理
- **toggleHistoryDetail**: 履歴詳細の展開/折りたたみ
- **closeModal**: モーダルクローズ処理
- **formatDateTime**: 日時フォーマット
- **getStatusIcon**: ステータスアイコン取得
- **getStatusLabel**: ステータスラベル取得

### 3-5. Watch
- **show**: モーダル表示状態を監視し、開閉時の処理を実行

### 3-6. Lifecycle
- **onBeforeUnmount**: コンポーネント破棄時にタイマーをクリア

## 4. イベント処理

### 4-1. 受信イベント
なし（propsで制御）

### 4-2. 発行イベント
- `close`: モーダルクローズ要求

## 5. API連携
- `/ajax/deliveries/history` - 履歴一覧取得
- `/ajax/deliveries/history/updates` - 履歴更新情報取得（差分）

## 6. エラーハンドリング
- API通信エラー時はエラーメッセージを表示
- 3回連続でエラーが発生した場合は自動更新を停止
- ネットワーク切断時は自動的にリトライ

## 7. UI/UX設計
- タイムライン形式で履歴を表示
- 処理中の項目はプログレスインジケーター表示
- 完了項目は成功/失敗のアイコン表示
- フィルタは画面上部に配置
- ページネーションは下部に配置

## 8. パフォーマンス考慮事項
- 差分取得により通信量を削減
- 処理中タスクがない場合はポーリングを停止
- 大量履歴対応のためページネーション実装
- モーダルクローズ時に確実にタイマーをクリア