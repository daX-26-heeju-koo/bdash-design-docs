# 【詳細設計書】シナリオ詳細モーダルコンポーネント（ScenarioDetailModal.vue）

## 1. 概要
### 1-1. インプット情報
- UIリンク: 配信設定詳細表示モーダル
- 画面項目定義: 配信設定の詳細情報表示

### 1-2. 処理概要
選択された配信設定の詳細情報を表示するモーダルコンポーネント。基本情報、スケジュール情報、実行履歴、タスク構成などを統合的に表示する。

## 2. コンポーネント設計

### 2-1. 構成図
```
ScenarioDetailModal.vue
├── Modal部
│   └── browseback-modal（モーダル基底）
├── Header部
│   ├── タイトル（配信設定詳細）
│   └── 閉じるボタン
├── Content部
│   ├── 基本情報セクション
│   │   ├── アプリ名
│   │   ├── 配信設定名
│   │   └── 更新者
│   ├── セグメント情報セクション
│   │   ├── セグメントID
│   │   ├── セグメント名
│   │   └── セグメント最終更新日時
│   ├── スケジュール情報セクション
│   ├── タスク構成セクション
│   └── 実行履歴セクション
└── Footer部
    └── 閉じるボタン
```

### 2-2. 関係図
```mermaid
graph TD
    A[ScenarioDetailModal.vue] --> B[browseback-modal]
    A --> C[API通信]
    A --> D[f-loading]
    A --> E[f-empty-state]
    A --> F[実行履歴テーブル]
```

### 2-3. 処理内容

#### 1. 詳しく見るボタンの配置と動作
- **コンポーネント名**: Running.vue / Stopped.vue / list.js
- **配置位置**: 配信一覧テーブルの各行の最終カラム
- **処理内容**:
  1. 各配信設定行に「詳しく見る」ボタンを表示
  2. ボタン押下時にScenarioDetailModalを表示
  3. 配信設定のIDとタイプをモーダルに渡す
  4. 権限によらず全ユーザーがアクセス可能
- **リポジトリ名/ファイルパス**: 
  - app/javascript/src/components/scenarios/tabs/Running.vue
  - app/javascript/src/components/scenarios/tabs/Stopped.vue
  - app/javascript/src/pages/scenarios/list.js

#### 2. モーダル表示処理
- **コンポーネント名**: ScenarioDetailModal.vue
- **トリガー**: showプロパティの変更
- **処理内容**:
  1. モーダルの表示アニメーション
  2. 配信詳細データの取得
  3. ローディング表示
  4. データの表示
- **リポジトリ名/ファイルパス**: app/javascript/src/components/scenarios/ScenarioDetailModal.vue

#### 2. 配信詳細データ取得処理
- **コンポーネント名**: ScenarioDetailModal.vue
- **トリガー**: モーダル表示時
- **処理内容**:
  1. 配信タイプとIDから適切なAPIエンドポイントを決定
  2. 配信詳細APIの呼び出し
  3. レスポンスデータの整形
  4. エラーハンドリング
- **リポジトリ名/ファイルパス**: app/javascript/src/components/scenarios/ScenarioDetailModal.vue

#### 3. 基本情報表示処理
- **コンポーネント名**: ScenarioDetailModal.vue
- **トリガー**: データ取得完了時
- **処理内容**:
  1. **アプリ名カラム**: 該当の配信を行うアプリ名を表示
  2. **配信設定名カラム**: 該当の配信を行う配信設定名（最新の値を反映）を表示
  3. **更新者カラム**: 該当の配信の最終更新を行った、b→dashのユーザー名を表示
  4. アカウント情報の表示
  5. ステータス情報の表示（アイコン付き）
  6. 作成日時・更新日時の表示
- **リポジトリ名/ファイルパス**: app/javascript/src/components/scenarios/ScenarioDetailModal.vue

#### 4. セグメント情報表示処理
- **コンポーネント名**: ScenarioDetailModal.vue
- **トリガー**: データ取得完了時
- **処理内容**:
  1. **セグメントIDカラム**:
     - 即時配信メール以外の場合: 該当の配信設定で利用しているセグメントIDを表示
     - 即時配信メールの場合: 「-」（ハイフン）を表示
  2. **セグメント名カラム**:
     - 即時配信メール以外の場合: 該当の配信設定で利用しているセグメント名を表示
     - 即時配信メールの場合: 「-」（ハイフン）を表示
  3. **セグメント最終更新日時カラム**:
     - 即時配信メール以外の場合: セグメントの集計が最後に行われた日時を表示
     - 即時配信メールの場合: 「-」（ハイフン）を表示
- **リポジトリ名/ファイルパス**: app/javascript/src/components/scenarios/ScenarioDetailModal.vue

#### 5. スケジュール情報表示処理
- **コンポーネント名**: ScenarioDetailModal.vue
- **トリガー**: データ取得完了時（スケジュール済み配信のみ）
- **処理内容**:
  1. 配信スケジュールタイプの表示（定期/一回）
  2. 配信頻度の表示（日次/週次/月次）
  3. 配信時刻の表示
  4. 次回実行予定時刻の計算と表示
- **リポジトリ名/ファイルパス**: app/javascript/src/components/scenarios/ScenarioDetailModal.vue

#### 6. タスク構成表示処理
- **コンポーネント名**: ScenarioDetailModal.vue
- **トリガー**: データ取得完了時
- **処理内容**:
  1. 親タスクの情報表示
  2. 子タスクのツリー表示
  3. 各タスクの実行順序表示
  4. タスクタイプのアイコン表示
- **リポジトリ名/ファイルパス**: app/javascript/src/components/scenarios/ScenarioDetailModal.vue

#### 7. 実行履歴表示処理
- **コンポーネント名**: ScenarioDetailModal.vue
- **トリガー**: データ取得完了時、「もっと見る」ボタンクリック
- **処理内容**:
  1. 実行履歴の一覧表示
  2. 成功/失敗ステータスの表示
  3. 実行時間・対象件数の表示
  4. エラー詳細の展開表示
  5. ページネーション処理
- **リポジトリ名/ファイルパス**: app/javascript/src/components/scenarios/ScenarioDetailModal.vue

## 3. データバインディング

### 3-1. Props
- **show**: 
  - 型: Boolean
  - 必須: true
  - 説明: モーダルの表示/非表示を制御するフラグ

- **scenarioId**: 
  - 型: StringまたはNumber
  - 必須: true
  - 説明: 詳細を表示する配信設定のID

- **scenarioType**: 
  - 型: String
  - 必須: true
  - 許可値: 'scheduled', 'unscheduled', 'stopped'
  - 説明: 配信タイプを指定し、適切なAPIエンドポイントを決定するために使用

### 3-2. Data
- **isLoading**: データ取得中のローディング状態を管理（初期値: false）
- **scenarioDetail**: 配信設定の詳細情報を格納（初期値: null）
  - app_name: アプリ名
  - scenario_name: 配信設定名
  - updated_by: 更新者名
  - segment_id: セグメントID
  - segment_name: セグメント名
  - segment_updated_at: セグメント最終更新日時
- **executionHistory**: 実行履歴の配列を格納（初期値: []）
- **historyPage**: 実行履歴の現在のページ番号（初期値: 1）
- **historyHasMore**: 追加の実行履歴が存在するかを管理（初期値: false）
- **error**: エラーメッセージを格納（初期値: null）
- **expandedErrors**: 各履歴アイテムのエラー詳細展開状態を管理するオブジェクト（初期値: {}）

### 3-3. Computed
- **modalTitle**: モーダルのタイトルを動的に生成
  - scenarioDetailがない場合は「配信設定詳細」を返す
  - データがある場合はシナリオ名を含むタイトルを返す

- **statusDisplay**: 現在のステータスに応じた表示情報を返す
  - running: 再生アイコン、「運用中」ラベル、緑色
  - stopped: 一時停止アイコン、「停止中」ラベル、灰色
  - error: 警告アイコン、「エラー」ラベル、赤色

- **isInstantMail**: 即時配信メールかどうかを判定
  - 配信タイプが'mail'かつスケジュールタイプが'instant'の場合にtrueを返す

- **displaySegmentId**: セグメントIDの表示値
  - 即時配信メールの場合は「-」を返す
  - それ以外の場合はsegment_idの値を返す

- **displaySegmentName**: セグメント名の表示値
  - 即時配信メールの場合は「-」を返す
  - それ以外の場合はsegment_nameの値を返す

- **displaySegmentUpdateTime**: セグメント最終更新日時の表示値
  - 即時配信メールの場合は「-」を返す
  - それ以外の場合はフォーマット済みの日時を返す

- **scheduleInfo**: スケジュール情報を整形して返す
  - スケジュールタイプ、頻度、時刻、次回実行予定を含むオブジェクトを生成
  - ヘルパーメソッドを使用してラベルを日本語化

- **taskTree**: タスク構成をツリー構造で返す
  - 親タスクと子タスクの情報を整形
  - 各タスクタイプに応じたアイコンを付与

### 3-4. Methods
- **fetchScenarioDetail**: 配信詳細データを取得する非同期処理
  - ローディング状態をtrueに設定し、エラーをクリア
  - scenarioTypeとscenarioIdを使用してAPIエンドポイントを構築
  - 実行履歴を含めたデータを取得（最初の10件）
  - レスポンスデータを各プロパティに設定
  - エラー発生時はエラーメッセージを設定

- **loadMoreHistory**: 実行履歴を追加で読み込む
  - 次のページの履歴データを取得
  - 既存の履歴配列に追加
  - ページ番号をインクリメント
  - エラー発生時はトースト通知を表示

- **closeModal**: モーダルを閉じる処理
  - 親コンポーネントにcloseイベントを発行
  - すべてのデータを初期状態にリセット

- **toggleErrorDetail**: エラー詳細の展開/折りたたみを切り替え
  - 履歴IDをキーとしてexpandedErrorsオブジェクトの状態を反転

- **ヘルパーメソッド**:
  - **getScheduleTypeLabel**: スケジュールタイプを日本語ラベルに変換
    - recurring → 「定期配信」
    - once → 「一回配信」
  - **getFrequencyLabel**: 配信頻度を日本語ラベルに変換
    - daily → 「毎日」
    - weekly → 「毎週」
    - monthly → 「毎月」
  - **getTaskIcon**: タスクタイプに応じたアイコンクラスを返す
  - **formatDateTime**: 日時文字列を日本語形式にフォーマット
      minute: '2-digit'
    })
  },
  
  formatDuration(seconds) {
    if (!seconds) return '-'
    const minutes = Math.floor(seconds / 60)
    const remainingSeconds = seconds % 60
    return `${minutes}分${remainingSeconds}秒`
  }

### 3-5. Watch
- **show**: モーダルの表示状態を監視
  - 新しい値がtrueかつscenarioIdが存在する場合に、fetchScenarioDetailメソッドを呼び出して配信詳細データを取得
  - これによりモーダルが開かれるたびに最新のデータを取得することを保証

## 4. イベント処理

### 4-1. 受信イベント
なし（propsで制御）

### 4-2. 発行イベント
- `close`: モーダルを閉じる要求

## 5. UI/UX設計
- ローディング中は全体にローディングオーバーレイを表示
- エラー時は適切なエラーメッセージとリトライボタンを表示
- 実行履歴は初期10件表示、「もっと見る」で追加読み込み
- エラー詳細は折りたたみ可能で、クリックで展開
- 長いテキストは省略表示し、ツールチップで全文表示

## 6. パフォーマンス考慮事項
- 実行履歴は遅延読み込みで初期表示を高速化
- モーダルを閉じる際にデータをクリアしてメモリを解放
- 大量の実行履歴がある場合はページネーションで対応