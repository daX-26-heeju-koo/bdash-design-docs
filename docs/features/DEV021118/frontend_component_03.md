# 【詳細設計書】停止中タブコンポーネント（Stopped.vue）

## 1. 概要
### 1-1. インプット情報
- UIリンク: https://xd.adobe.com/view/9689e135-c764-462e-91dd-2d4837743e2d-c3da/screen/e0507973-5512-4fd3-a840-333c998c9d08/
- 画面項目定義: 停止中配信の一覧表示

### 1-2. 処理概要
停止中の配信設定を表示するタブコンポーネント。手動停止、エラー停止、期間終了などの理由で停止した配信を一覧表示し、フィルタリング・ソート・一括操作機能を提供する。

## 2. コンポーネント設計

### 2-1. 構成図
```
Stopped.vue
├── Table部
│   └── DxCellTable（停止中配信用）
├── Filter部
│   └── FilterPopover.vue（各カラムのフィルタ）
└── EmptyState部
    └── f-empty-state（データなし表示）
```

### 2-2. 関係図
```mermaid
graph TD
    A[Stopped.vue] --> B[DxCellTable]
    A --> C[FilterPopover.vue]
    A --> D[list.js Store]
    B --> E[DxCellTableValue.vue]
    C --> F[フィルタリング処理]
    D --> G[API通信]
```

### 2-3. 処理内容

#### 1. テーブルデータ表示処理
- **コンポーネント名**: Stopped.vue
- **トリガー**: mounted()、データ更新時
- **処理内容**:
  1. list.jsストアから停止中配信データ取得
  2. ステータスに応じたアイコン・ラベルの設定
  3. DxCellTableへのデータバインディング
  4. 権限に応じた操作可否の判定
- **リポジトリ名/ファイルパス**: app/javascript/src/components/scenarios/tabs/Stopped.vue

#### 2. チェックボックス選択処理
- **コンポーネント名**: Stopped.vue
- **トリガー**: DxCellTableのcheckedイベント
- **処理内容**:
  1. 選択されたレコードのID収集
  2. ステータス変更制限の確認
  3. 親コンポーネント（Index.vue）へのイベント発行
  4. 一括操作可能な項目数の表示更新
- **リポジトリ名/ファイルパス**: app/javascript/src/components/scenarios/tabs/Stopped.vue

#### 3. ソート処理
- **コンポーネント名**: Stopped.vue
- **トリガー**: テーブルヘッダークリック
- **処理内容**:
  1. ソート対象カラムの特定
  2. ソート順序の切り替え（asc/desc）
  3. APIへのソート条件付きリクエスト
  4. ソートアイコンの表示更新
- **リポジトリ名/ファイルパス**: app/javascript/src/components/scenarios/tabs/Stopped.vue

#### 4. フィルタリング処理
- **コンポーネント名**: Stopped.vue
- **トリガー**: FilterPopover.vueからのapply-filterイベント
- **処理内容**:
  1. フィルタ条件の収集（アカウント名、配信名、ステータス等）
  2. 日付範囲フィルタの適用（停止日時）
  3. list.jsストアのフィルタ状態更新
  4. フィルタバッジの表示更新
- **リポジトリ名/ファイルパス**: app/javascript/src/components/scenarios/tabs/Stopped.vue

#### 5. ステータス表示処理
- **コンポーネント名**: Stopped.vue
- **トリガー**: データレンダリング時
- **処理内容**:
  1. 停止理由に応じたステータスアイコンの選択
  2. ステータスラベルの日本語表示
  3. ツールチップでの詳細理由表示
  4. エラー停止の場合はエラー詳細の表示
- **リポジトリ名/ファイルパス**: app/javascript/src/components/scenarios/tabs/Stopped.vue

#### 5-1. 配信停止日時カラムの表示仕様
- **コンポーネント名**: Stopped.vue / list.js
- **表示位置**: 停止中タブの配信停止日時カラム
- **表示内容**:
  1. **初回作成時の表示**:
     - 配信設定が作成されてから一度もステータスが切り替えられていない場合: 「-」（ハイフン）を表示
     - DBのstopped_atフィールドがnullの場合に該当
  2. **ステータス切替後の表示**:
     - 配信が停止された日時を「YYYY/MM/DD HH:mm」形式で表示
     - stopped_atフィールドに値が存在する場合
- **実装ファイル**: 
  - zelda-sysadmin4th/app/javascript/src/pages/scenarios/list.js (520行目: stopped_at処理)

#### 6. ページネーション処理
- **コンポーネント名**: Stopped.vue
- **トリガー**: ページ切り替えボタンクリック、スクロール
- **処理内容**:
  1. 次ページの存在確認
  2. ローディング表示
  3. 追加データの取得
  4. スクロール位置の保持
- **リポジトリ名/ファイルパス**: app/javascript/src/components/scenarios/tabs/Stopped.vue

## 3. データバインディング

### 3-1. Props
- **isLoading**: 
  - 型: Boolean
  - デフォルト値: false
  - 説明: データ取得中のローディング状態を親コンポーネントから受け取る。テーブルのローディング表示に使用。

### 3-2. Data
- **sortColumn**: ソート対象のカラム名を保持（初期値: 'stopped_at'）
- **sortOrder**: ソート順序を管理（初期値: 'desc'）
  - 'asc': 昇順
  - 'desc': 降順
- **filters**: 各種フィルタ条件を格納するオブジェクト
  - account_id: アカウントIDフィルタ（配列、初期値: []）
  - account_name: アカウント名フィルタ（文字列、初期値: ''）
  - app_name: アプリ名フィルタ（文字列、初期値: ''）
  - scenario_name: 配信名フィルタ（文字列、初期値: ''）
  - status: 停止理由フィルタ（配列、初期値: []）
    - 'manual': 手動停止
    - 'error': エラー停止
    - 'expired': 期間終了
    - 'other': その他
  - stopped_date_from: 停止日時の開始日（初期値: null）
  - stopped_date_to: 停止日時の終了日（初期値: null）
- **currentPage**: 現在のページ番号を管理（初期値: 1）
- **isLoadingMore**: 追加データ読み込み中の状態を管理（初期値: false）

### 3-3. Computed
- **tableHeaders**: 停止中タブ用のテーブルヘッダー定義を返す
  - アカウントID、アカウント名、アプリ名、配信名、ステータス、停止日時、最終実行日時、配信タスクIDの各カラムを定義
  - すべてのカラムをソート可能として設定
  - 各カラムに適切な型（number、string、status）と幅クラスを設定

- **formattedData**: 表示用に整形した停止中配信データを返す
  - VuexストアからstoppedDeliveriesを取得
  - 停止理由に応じたアイコン、ラベル、色を設定
  - 日時データをフォーマット処理

- **hasActiveFilters**: フィルタが適用されているかを判定
  - filtersオブジェクトの各プロパティをチェック
  - 配列の場合は要素数が1以上、それ以外は真偽値で判定
  - 一つでもフィルタが設定されていればtrueを返す

- **pagination**: 停止中タブのページネーション情報を返す
  - Vuexストアからpagination.stoppedを取得
  - データがない場合は空オブジェクトを返す

### 3-4. Methods
- **fetchData**: 停止中配信データを取得する非同期処理
  - パラメータ:
    - append (Boolean): 追加読み込みかどうか（デフォルト: false）
  - 処理内容:
    - ページ番号、ソート条件、フィルタ条件をパラメータとして設定
    - フィルタはcleanFiltersメソッドで空値を除去
    - VuexアクションfetchStoppedDeliveriesをディスパッチ
    - 追加読み込みの場合はcurrentPageをインクリメント、新規取得の場合は1にリセット

- **cleanFilters**: フィルタオブジェクトから空値を除去
  - 配列フィルタ：要素数が1以上の場合のみ有効として設定
  - 文字列フィルタ：空文字以外の場合のみ有効として設定
  - 日付フィルタ：Dateオブジェクトの場合は適切な文字列形式に変換
  - 空値や無効値を除去したクリーンなフィルタオブジェクトを返却

- **handleChecked**: チェックボックス選択処理
  - 選択されたアイテムIDの配列を受け取り
  - 停止中タブ（type: 'stopped'）として親コンポーネントにイベント発行
  - 一括操作のための選択状態を管理

- **handleSort**: ソート処理
  - ソート可能なカラムかどうかを確認
  - 同じカラムの場合は昇順/降順を切り替え
  - 異なるカラムの場合は昇順でソート開始
  - ソート条件変更後にデータ再取得を実行

- **handleApplyFilter**: フィルタ適用処理
  - 指定されたカラムに対してフィルタ値を設定
  - フィルタ条件変更後にデータ再取得を実行
  - リアクティブにフィルタ条件を更新

- **clearAllFilters**: 全フィルタクリア処理
  - 配列型フィルタは空配列にリセット
  - 文字列型フィルタは空文字にリセット
  - フィルタクリア後にデータ再取得を実行

- **getStatusIcon**: ステータスアイコン取得
  - manual: 一時停止アイコン（icon-pause-circle）
  - error: 警告アイコン（icon-alert-circle）
  - expired: 時計アイコン（icon-clock）
  - other: 情報アイコン（icon-info-circle）

- **getStatusLabel**: ステータス表示名取得
  - manual: "手動停止"
  - error: "エラー停止"
  - expired: "期間終了"
  - other: "その他"

- **getStatusColor**: ステータス色取得
  - manual: 青色（blue）
  - error: 赤色（red）
  - expired: グレー（gray）
  - other: グレー（gray）

- **formatDateTime**: 日時フォーマット処理
  - 日時文字列をJavaScriptのDateオブジェクトに変換
  - 日本語ロケールでの年月日時分表示形式に変換
  - null値や無効値の場合は"-"を返却
  - **配信停止日時カラムの特別処理**:
    - 配信設定が作成されてから一度もステータスが切り替えられていない場合（stopped_atがnull）: 「-」（ハイフン）を表示
    - ステータスが切り替えられている場合: 実際の停止日時を表示

## 4. イベント処理

### 4-1. 受信イベント
- `checked` (from DxCellTable): チェックボックス選択
- `apply-filter` (from FilterPopover): フィルタ適用
- `clear-filter` (from FilterPopover): フィルタクリア

### 4-2. 発行イベント
- `checked`: 選択状態の変更を親に通知
- `show-detail`: 詳細表示要求を親に通知（将来実装予定）

## 5. エラーハンドリング
- データ取得エラー時は、エラーメッセージを表示
- フィルタ条件が不正な場合は、デフォルト値にリセット
- ネットワークエラー時は、リトライボタンを表示

## 6. パフォーマンス考慮事項
- 大量データ対応のため、ページネーションを実装（1ページ50件）
- フィルタとソートの同時実行を防ぐためのデバウンス処理
- ステータスアイコンとラベルは事前に定義してレンダリング負荷を軽減
- 日時フォーマット処理はcomputedでキャッシュ