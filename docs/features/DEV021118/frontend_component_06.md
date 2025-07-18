# 【詳細設計書】配信ステータス変更警告モーダル（ChangeStatusAlertModal.vue）

## 1. 概要
### 1-1. インプット情報
- UIリンク: 配信ステータス変更警告モーダル
- 画面項目定義: ステータス変更制限がある配信設定に対する警告表示

### 1-2. 処理概要
ステータス変更が制限されている配信設定が選択されている場合に表示される警告モーダル。制限されている配信の一覧と理由を表示し、制限されていない配信のみを対象に処理を続行するか確認する。

## 2. コンポーネント設計

### 2-1. 構成図
```
ChangeStatusAlertModal.vue
├── Modal部
│   └── browseback-modal（モーダル基底）
├── Header部
│   ├── 警告アイコン
│   ├── タイトル（ステータス変更制限）
│   └── 閉じるボタン
├── Content部
│   ├── 警告メッセージ
│   ├── 制限対象配信一覧
│   ├── 制限理由表示
│   └── 処理可能配信数表示
└── Footer部
    ├── キャンセルボタン
    └── 続行ボタン
```

### 2-2. 関係図
```mermaid
graph TD
    A[ChangeStatusAlertModal.vue] --> B[browseback-modal]
    A --> C[f-button]
    A --> D[f-icon]
    A --> E[f-alert]
    A --> F[親コンポーネント]
```

### 2-3. 処理内容

#### 1. 警告内容表示処理
- **コンポーネント名**: ChangeStatusAlertModal.vue
- **トリガー**: restrictedDeliveriesプロパティの変更
- **処理内容**:
  1. 制限されている配信設定の一覧表示
  2. 各配信の制限理由表示
  3. 処理可能な配信数と制限配信数の表示
  4. 警告メッセージの生成と表示
- **リポジトリ名/ファイルパス**: app/javascript/src/components/deliveries/ChangeStatusAlertModal.vue

#### 2. 続行処理
- **コンポーネント名**: ChangeStatusAlertModal.vue
- **トリガー**: 続行ボタンクリック
- **処理内容**:
  1. 制限されていない配信のみを抽出
  2. 親コンポーネントへの続行イベント発行
  3. モーダルのクローズ
- **リポジトリ名/ファイルパス**: app/javascript/src/components/deliveries/ChangeStatusAlertModal.vue

#### 3. キャンセル処理
- **コンポーネント名**: ChangeStatusAlertModal.vue
- **トリガー**: キャンセルボタンクリック、×ボタンクリック
- **処理内容**:
  1. 親コンポーネントへのキャンセルイベント発行
  2. モーダルのクローズ
- **リポジトリ名/ファイルパス**: app/javascript/src/components/deliveries/ChangeStatusAlertModal.vue

#### 4. 制限理由の分類表示処理
- **コンポーネント名**: ChangeStatusAlertModal.vue
- **トリガー**: データレンダリング時
- **処理内容**:
  1. 制限理由によるグルーピング
  2. 理由ごとの説明文表示
  3. 該当する配信設定のリスト表示
- **リポジトリ名/ファイルパス**: app/javascript/src/components/deliveries/ChangeStatusAlertModal.vue

## 3. データバインディング

### 3-1. Props
- **show**: モーダル表示状態（Boolean型、必須）
- **selectedDeliveries**: 選択された全配信設定（Array型、必須、デフォルト空配列）
- **restrictedDeliveries**: 制限されている配信設定（Array型、必須、デフォルト空配列）
- **targetStatus**: 変更先ステータス（String型、必須、'running'または'stopped'のみ許可）

### 3-2. Data
- **isProcessing**: 処理中フラグ（Boolean型、デフォルトfalse）

### 3-3. Computed
- **alertTitle**: 警告タイトル（固定文言）
- **unrestrictedDeliveries**: 制限されていない配信の抽出（selectedDeliveriesから restrictedDeliveriesを除外）
- **processableCount**: 処理可能配信数（unrestrictedDeliveriesの件数）
- **restrictedCount**: 制限配信数（restrictedDeliveriesの件数）
- **mainMessage**: メインメッセージ（選択件数と制限件数を含む警告文）
- **subMessage**: サブメッセージ（処理可能件数に応じた確認文）
- **canProceed**: 続行ボタンの活性状態（処理可能件数が1件以上かつ非処理中）
- **restrictionGroups**: 制限理由別グループ（制限理由ごとに配信をグループ化）

### 3-4. Methods
- **handleProceed()**: 続行処理（制限されていない配信のみで続行イベント発行）
- **handleCancel()**: キャンセル処理（キャンセルイベント発行とモーダルクローズ）
- **closeModal()**: モーダルクローズ処理（クローズイベント発行と状態リセット）
- **getRestrictionDescription(reason)**: 制限理由の説明文取得（理由コードから説明文への変換）
- **getDeliveryDisplay(delivery)**: 配信情報の表示文字列生成（アカウント名とシナリオ名の組み合わせ）
