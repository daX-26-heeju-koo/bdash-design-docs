## 1. 概要
### 1-1. インプット情報
- UIリンク: シナリオボード画面
- 画面項目定義: Push通知(FANSHIP)タスクノード

### 1-2. 処理概要
シナリオボードにPush通知(FANSHIP)のタスクを追加し、FANSHIPを利用したプッシュ通知配信を可能にします。既存のPush通知タスクとは別に、FANSHIP専用のタスクとして実装し、権限チェックやバリデーションを行います。

## 2. コンポーネント設計

### 2-1. 構成図
```
シナリオボード画面
└── ScenarioBoardPalette.vue
    ├── タスクカテゴリー
    │   └── アクション
    │       ├── メール送信
    │       ├── LINE送信  
    │       ├── SMS送信
    │       ├── Push通知
    │       └── Push通知(FANSHIP) ← 新規追加
    └── タスク詳細設定モーダル
        └── Push通知(FANSHIP)設定
```

### 2-2. 関係図
```mermaid
graph LR
    A[ScenarioBoardPalette] --> B[権限チェック]
    B --> C{p_push_notification_fanship}
    C -->|権限あり| D[タスク表示]
    C -->|権限なし| E[非表示]
    D --> F[FANSHIPクライアント確認]
    F --> G[サブスクライバー番号確認]
    G --> H[タスク有効化]
```

### 2-3. 処理内容

#### 1. Push通知(FANSHIP)タスクの表示制御
- **コンポーネント名**: ScenarioBoardPalette.vue
- **トリガー**: コンポーネントマウント時、権限情報更新時
- **処理内容**:
  1. `p_push_notification_fanship`権限の確認
  2. FANSHIPクライアントの存在確認（`hasFanshipClient`計算プロパティ）
  3. FANSHIPサブスクライバー番号の存在確認（`hasFanshipSubscriberNumber`計算プロパティ）
  4. 上記条件を満たさない場合はタスクを無効化し、適切なツールチップメッセージを表示
- **リポジトリ名/ファイルパス**: zelda-action4th/app/javascript/src/components/scenarios/board/ScenarioBoardPalette.vue

#### 2. FANSHIPバリデーション処理
- **コンポーネント名**: ScenarioBoardPalette.vue（computed properties）
- **トリガー**: リアクティブデータ変更時
- **処理内容**:
  - `hasFanshipClient`: `fanshipClient`ストアの状態を確認し、クライアント情報が存在するかチェック
  - `hasFanshipSubscriberNumber`: `reportColumnDefinitions`から`SUBSCRIBER_NUMBER`カラムの存在を確認
  - `disableMessage`メソッドで各タスクタイプごとの無効化メッセージを生成
- **リポジトリ名/ファイルパス**: zelda-action4th/app/javascript/src/components/scenarios/board/ScenarioBoardPalette.vue

#### 3. タスクタイプ拡張
- **コンポーネント名**: ScenarioBoardPalette.vue（taskTypes定義）
- **トリガー**: コンポーネント初期化時
- **処理内容**:
  - `PUSH_FANSHIP`タスクタイプを追加
  - カテゴリー：アクション（action）
  - 必要な権限：`p_push_notification_fanship`
  - 表示条件：FANSHIPクライアントとサブスクライバー番号の存在
- **リポジトリ名/ファイルパス**: zelda-action4th/app/javascript/src/components/scenarios/board/ScenarioBoardPalette.vue

#### 4. ツールチップメッセージの多言語対応
- **コンポーネント名**: ScenarioBoardPalette.vue
- **トリガー**: タスクホバー時
- **処理内容**:
  - FANSHIPクライアント未設定時：「Push通知(FANSHIP)のクライアント情報が登録されていません」
  - サブスクライバー番号未設定時：「Push通知(FANSHIP)のサブスクライバー番号が登録されていません」
  - 権限なし時：標準の権限エラーメッセージ
- **リポジトリ名/ファイルパス**: 
  - zelda-action4th/config/locales/ja/scenario.yml
  - zelda-action4th/config/locales/ja/scenario_design.yml