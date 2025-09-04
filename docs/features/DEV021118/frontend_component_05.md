# 【詳細設計書】シナリオステータス変更モーダル（ChangeStatusModal.vue）

## 1. 概要
### 1-1. インプット情報
- UIリンク: シナリオステータス変更確認モーダル
- 画面項目定義: シナリオのステータス変更（運用中⇔停止中）の確認画面

### 1-2. 処理概要
選択されたシナリオのステータス変更を確認するモーダルコンポーネント。一括選択されたシナリオの一覧を表示し、ユーザーに変更内容を確認させてからステータス変更を実行する。

## 2. コンポーネント設計

### 2-1. 構成図
```
ChangeStatusModal.vue
├── Modal部
│   └── browseback-modal（モーダル基底）
├── Header部
│   ├── タイトル（ステータス変更確認）
│   └── 閉じるボタン
├── Content部
│   ├── 変更内容サマリー
│   ├── 対象シナリオ一覧テーブル
│   └── 注意事項表示
└── Footer部
    ├── キャンセルボタン
    └── 実行ボタン
```

### 2-2. 関係図
```mermaid
graph TD
    A[ChangeStatusModal.vue] --> B[browseback-modal]
    A --> C[f-button]
    A --> D[f-icon]
    A --> E[親コンポーネント]
    E --> F[API通信]
```

### 2-3. 処理内容

#### 1. モーダル表示処理
- **コンポーネント名**: ChangeStatusModal.vue
- **トリガー**: showプロパティの変更
- **処理内容**:
  1. モーダルの表示アニメーション
  2. 選択されたシナリオの一覧表示
  3. 変更内容のサマリー表示
  4. 実行ボタンの活性化
- **リポジトリ名/ファイルパス**: app/javascript/src/components/scenarios/ChangeStatusModal.vue

#### 2. ステータス変更実行処理
- **コンポーネント名**: ChangeStatusModal.vue
- **トリガー**: 実行ボタンクリック
- **処理内容**:
  1. 実行ボタンの非活性化
  2. ローディング状態の表示
  3. 親コンポーネントへの実行イベント発行
  4. 完了後のモーダルクローズ
- **リポジトリ名/ファイルパス**: app/javascript/src/components/scenarios/ChangeStatusModal.vue

#### 3. キャンセル処理
- **コンポーネント名**: ChangeStatusModal.vue
- **トリガー**: キャンセルボタンクリック、×ボタンクリック
- **処理内容**:
  1. モーダルのクローズ
  2. 親コンポーネントへのキャンセルイベント発行
- **リポジトリ名/ファイルパス**: app/javascript/src/components/scenarios/ChangeStatusModal.vue

#### 4. 対象シナリオ一覧表示処理
- **コンポーネント名**: ChangeStatusModal.vue
- **トリガー**: selectedScenariosプロパティの変更
- **処理内容**:
  1. 選択されたシナリオの一覧表示
  2. アカウント名、シナリオ名の表示
  3. 現在のステータスと変更後のステータス表示
  4. スクロール可能な一覧表示（最大高さ制限）
- **リポジトリ名/ファイルパス**: app/javascript/src/components/scenarios/ChangeStatusModal.vue

## 3. データバインディング

### 3-1. Props
- **show**: Boolean型、必須。モーダルの表示制御
- **selectedScenarios**: Array型、必須。選択されたシナリオ一覧
- **targetStatus**: String型、必須。変更先ステータス（'running' または 'stopped'）
- **isProcessing**: Boolean型。API処理中フラグ

### 3-2. Data
- **isExecuting**: 実行ボタンクリック後の処理状態

### 3-3. Computed
- **modalTitle**: ステータスに応じたモーダルタイトル
- **changeSummary**: 選択件数とアクション内容のサマリー文
- **executeButtonLabel**: ステータスに応じた実行ボタンラベル
- **canExecute**: 実行ボタンの活性状態判定
- **cautionMessage**: ステータスに応じた注意事項メッセージ

### 3-4. Methods
- **handleExecute**: ステータス変更実行処理
- **handleCancel**: キャンセル処理
- **closeModal**: モーダルを閉じる処理
- **getStatusIcon**: ステータスに応じたアイコンクラスを返す
- **getStatusColor**: ステータスに応じた色クラスを返す

### 3-5. Watch
- **isProcessing**: 処理完了を監視し、完了時にモーダルを閉じる

## 4. イベント処理

### 4-1. 受信イベント
なし（propsで制御）

### 4-2. 発行イベント
- `execute`: ステータス変更実行要求（シナリオリストと変更先ステータスを含む）
- `cancel`: キャンセル通知
- `close`: モーダルクローズ通知

## 5. UI/UX設計
- 実行中はボタンを非活性化し、ローディングアイコンを表示
- 対象シナリオが多い場合は、一覧をスクロール可能にする（最大高さ400px）
- 重要な操作のため、実行ボタンは目立つ色（危険色）で表示
- モーダル外クリックでは閉じない（明示的な操作のみ）

## 6. エラーハンドリング
- API通信エラーは親コンポーネントで処理
- 予期しないエラーが発生した場合は、実行状態をリセット

## 7. パフォーマンス考慮事項
- 大量のシナリオを表示する場合は、仮想スクロールを検討
- 一覧表示は最大100件まで表示し、それ以上は「他○○件」と省略表示