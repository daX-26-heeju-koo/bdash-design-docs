# 【詳細設計書】運用中タブコンポーネント（Running.vue）

## 1. 概要
### 1-1. インプット情報
- UIリンク: https://xd.adobe.com/view/9689e135-c764-462e-91dd-2d4837743e2d-c3da/screen/e0507973-5512-4fd3-a840-333c998c9d08/
- 画面項目定義: 運用中配信の一覧表示（スケジュール済み/未設定のサブタブ）

### 1-2. 処理概要
運用中の配信設定を表示するタブコンポーネント。「処理予約がある配信」と「処理予約がない配信」のサブタブを持ち、親子関係のある配信設定をネスト構造で表示する。
- 処理予約がある配信：scenario_schedulesにレコードが存在する配信
  - 初期表示: scenario_schedulesのステータスが「予約キャンセル」「保留（運用再開時に予約済みに戻る）」「失敗」以外、かつBKテーブルに退避させていないレコードのみ表示
  - 過去分表示: 「過去分の追加読み込みボタン」押下により、BKテーブルに退避させたscenario_schedulesも表示可能
- 処理予約がない配信：即時配信メール、イベントトリガーが1つ以上設定されたシナリオ、セグメント更新トリガーが設定されたセグメント配信（メール/SMS/LINE/Push通知）

## 2. コンポーネント設計

### 2-1. 構成図
```
Running.vue
├── SubTab部
│   └── f-frame-tab-gray（処理予約がある配信/処理予約がない配信）
├── Table部
│   └── DxNestedCellTable（両タブ共通）
└── Filter部
    └── FilterPopover.vue（各カラムのフィルタ）
```

### 2-2. 関係図
```mermaid
graph TD
    A[Running.vue] --> B[DxNestedCellTable]
    A --> C[FilterPopover.vue]
    A --> D[list.js Store]
    B --> E[DxCellTableValue.vue]
    C --> F[フィルタリング処理]
    D --> G[API通信]
```

### 2-3. 処理内容

#### 1. サブタブ切り替え処理
- **コンポーネント名**: Running.vue
- **トリガー**: f-frame-tab-grayのchange-tabイベント
- **処理内容**:
  1. 選択されたサブタブの識別（scheduled/unscheduled）
  2. 対応するデータの表示切り替え
  3. テーブルヘッダーの更新
  4. フィルタ条件のリセット（必要に応じて）
- **リポジトリ名/ファイルパス**: app/javascript/src/components/scenarios/tabs/Running.vue

#### 2. テーブルデータ表示処理
- **コンポーネント名**: Running.vue
- **トリガー**: mounted()、データ更新時
- **処理内容**:
  1. list.jsストアからデータ取得
  2. 親子関係のあるデータ構造に整形
  3. DxNestedCellTableへのデータバインディング
  4. ソート状態の復元
- **リポジトリ名/ファイルパス**: app/javascript/src/components/scenarios/tabs/Running.vue

#### 3. チェックボックス選択処理
- **コンポーネント名**: Running.vue
- **トリガー**: DxNestedCellTableのcheckedイベント
- **処理内容**:
  1. 選択された親レコードと子レコードのID収集
  2. 親コンポーネント（Index.vue）へのイベント発行
  3. 選択状態の管理
- **リポジトリ名/ファイルパス**: app/javascript/src/components/scenarios/tabs/Running.vue

#### 4. ソート処理
- **コンポーネント名**: Running.vue
- **トリガー**: DxNestedCellTableのcolumn-clickイベント
- **処理内容**:
  1. ソート対象カラムの特定
  2. ソート順序の切り替え（asc/desc）
  3. APIへのソート条件付きリクエスト
  4. データの再取得と表示更新
- **リポジトリ名/ファイルパス**: app/javascript/src/components/scenarios/tabs/Running.vue

#### 5. フィルタリング処理
- **コンポーネント名**: Running.vue
- **トリガー**: FilterPopover.vueからのapply-filterイベント
- **処理内容**:
  1. フィルタ条件の収集
  2. list.jsストアのフィルタ状態更新
  3. APIへのフィルタ条件付きリクエスト
  4. フィルタ適用状態の視覚的フィードバック
- **リポジトリ名/ファイルパス**: app/javascript/src/components/scenarios/tabs/Running.vue

#### 6. 無限スクロール処理
- **コンポーネント名**: Running.vue
- **トリガー**: DxNestedCellTableのscrollイベント（80%到達時）
- **処理内容**:
  1. 次ページの存在確認
  2. ローディング状態の表示
  3. 追加データの取得
  4. 既存データへの追加
- **リポジトリ名/ファイルパス**: app/javascript/src/components/scenarios/tabs/Running.vue

#### 7. 過去分追加読み込み処理
- **コンポーネント名**: Running.vue
- **トリガー**: 「過去分の追加読み込みボタン」クリック
- **適用対象**: 処理予約がある配信タブのみ
- **処理内容**:
  1. **初期表示時の条件**:
     - scenario_schedulesのステータスが「予約キャンセル」「保留」「失敗」以外
     - BKテーブル（scenario_schedules_bks）に退避させていないレコードのみ
  2. **ボタン押下時の動作**:
     - BKテーブルに退避済みのscenario_schedulesレコードを取得
     - 既存の表示データに追加（マージ処理）
     - 時系列順に再ソート
  3. **表示制御**:
     - 過去分データが存在する場合のみボタンを表示
     - 読み込み済みの場合はボタンを非表示化
- **リポジトリ名/ファイルパス**: app/javascript/src/components/scenarios/tabs/Running.vue

#### 8. 詳細表示処理
- **コンポーネント名**: Running.vue
- **トリガー**: 詳細ボタンクリック（DxCellTableValue内のアイコン）
- **処理内容**:
  1. 配信設定IDと配信タイプの取得
  2. 親コンポーネントへのshow-detailイベント発行
- **リポジトリ名/ファイルパス**: app/javascript/src/components/scenarios/tabs/Running.vue

## 3. データバインディング

### 3-1. Props
- **isLoading**: 
  - 型: Boolean
  - デフォルト値: false
  - 説明: データ取得中のローディング状態を親コンポーネントから受け取る。スピナーやローディング表示の制御に使用。

### 3-2. Data
- **currentScheduledTab**: 現在選択されているサブタブの状態を管理（初期値: 'scheduled'）
  - 'scheduled': 処理予約がある配信タブ
  - 'unscheduled': 処理予約がない配信タブ
- **sortColumn**: ソート対象のカラム名を保持（初期値: 'scheduled_time'）
- **sortOrder**: ソート順序を管理（初期値: 'asc'）
  - 'asc': 昇順
  - 'desc': 降順
- **filters**: 各カラムのフィルタ条件を格納するオブジェクト（初期値: {}）
- **isLoadingMore**: 無限スクロールでの追加データ読み込み状態を管理（初期値: false）
- **hasPastData**: BKテーブルに過去分データが存在するかを管理（初期値: false）
- **isPastDataLoaded**: 過去分データを読み込み済みかを管理（初期値: false）

### 3-3. Computed
- **scheduledHeaders**: スケジュール済みタブ用のテーブルヘッダー定義を返す
  - アカウントID、アカウント名、アプリ名、配信ID、配信名、配信開始日時、配信タスクID、配信実績開始日時、詳細の各カラムを定義
  - アカウントID、配信開始日時カラムはソート可能として設定
  - 各カラムに適切な型（number、string、stringIconType）と幅クラスを設定

- **unscheduledHeaders**: 未設定タブ用のテーブルヘッダー定義を返す
  - アカウントID、アカウント名、アプリ名、配信名、配信タイプ、更新日時、詳細の各カラムを定義
  - アカウントID、アカウント名、配信名、更新日時カラムはソート可能として設定
  - 配信タイプはstatusタイプとして、即時配信/イベント配信を識別可能に設定

- **displayData**: 現在のサブタブに応じた表示データを返す
  - currentSubTabが'scheduled'の場合: VuexストアからscheduledDeliveriesを取得
  - currentSubTabが'unscheduled'の場合: VuexストアからunscheduledDeliveriesを取得

- **hasMore**: 無限スクロール用の追加データ存在判定
  - 現在のサブタブのページネーション情報をVuexストアから取得
  - 現在のページ番号が総ページ数未満の場合にtrueを返す

- **showPastDataButton**: 過去分追加読み込みボタンの表示判定
  - currentScheduledTabが'scheduled'の場合のみ
  - hasPastDataがtrueかつisPastDataLoadedがfalseの場合にtrueを返す

### 3-4. Methods
- **handleSubTabChange**: サブタブ切り替え時の処理
  - 引数で受け取ったタブ名をcurrentSubTabに設定
  - フィルタ条件をリセット
  - 新しいタブのデータを取得

- **fetchData**: 配信設定データを取得する非同期処理
  - パラメータ:
    - append (Boolean): 追加読み込みかどうか（デフォルト: false）
  - 処理内容:
    - ソート条件、フィルタ条件、ページ番号をパラメータとして設定
    - 追加読み込みの場合は次のページ番号を、新規取得の場合は1ページ目を指定
    - currentSubTabに応じて適切なVuexアクションをディスパッチ

- **handleChecked**: チェックボックス選択時の処理
  - DxNestedCellTableから親ID配列と子ID配列を含むオブジェクトを受け取る
  - 現在のタブタイプを付与して親コンポーネントにイベントを発行

- **handleSort**: カラムのソート処理
  - クリックされたカラムが現在のソート対象と同じ場合は順序を反転
  - 異なるカラムの場合は新しいカラムを昇順でソート
  - ソート条件を更新後、データを再取得

- **handleApplyFilter**: フィルタ適用処理
  - カラム名とフィルタ値を受け取り、filtersオブジェクトに設定
  - フィルタ条件を適用してデータを再取得

- **handleScroll**: 無限スクロール処理
  - 追加データが存在し、読み込み中でない場合のみ実行
  - isLoadingMoreフラグを管理して重複読み込みを防止
  - appendフラグをtrueにしてfetchDataを呼び出し

- **handleShowDetail**: 詳細表示処理
  - 選択された行のIDとタイプを含むオブジェクトを作成
  - 親コンポーネントにshow-detailイベントを発行

- **loadPastData**: 過去分データ読み込み処理
  - BKテーブル（scenario_schedules_bks）からデータを取得するAPIを呼び出し
  - 取得したデータを既存のscheduledDeliveriesにマージ
  - scheduled_time（配信開始日時）で再ソート
  - isPastDataLoadedをtrueに設定してボタンを非表示化

## 4. イベント処理

### 4-1. 受信イベント
- `change-tab` (from f-frame-tab-gray): サブタブ切り替え
- `checked` (from DxNestedCellTable): チェックボックス選択
- `column-click` (from DxNestedCellTable): ソート実行
- `scroll` (from DxNestedCellTable): スクロールイベント
- `on-click-icon` (from DxCellTableValue): 詳細アイコンクリック
- `apply-filter` (from FilterPopover): フィルタ適用

### 4-2. 発行イベント
- `checked`: 選択状態の変更を親に通知
- `show-detail`: 詳細表示要求を親に通知

## 5. パフォーマンス考慮事項
- 大量データ対応のため、仮想スクロールを検討
- 親子関係のデータは事前に整形してレンダリング負荷を軽減
- フィルタとソートの同時実行を防ぐためのデバウンス処理
- 子レコードの展開状態はメモリに保持し、再レンダリング時に復元