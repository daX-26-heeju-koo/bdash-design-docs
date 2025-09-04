# 【詳細設計書】配信設定一覧取得API

## 1. 処理概要
全アカウントの配信設定（シナリオ）一覧を取得するAPIです。タブタイプ（scheduled/unscheduled/stopped）に基づいてシナリオを分類して表示します。
各タブの特性に応じて最適化されたレスポンス構造を返却し、効率的なデータ管理を実現します。

## 2. IF設計
### 2-1. リクエスト
- **HTTPメソッド**: GET
- **エンドポイント**: /ajax/scenarios
- **クエリパラメータ**
  - **tab_type**: タブタイプ（デフォルト値：scheduled）
    - scheduled: スケジュール済み（配信タイミング決定済み）
    - unscheduled: 未スケジュール（配信タイミング未決定）
    - stopped: 停止中
  - **offset**: オフセット（デフォルト値は0）
  - **limit**: 取得件数（デフォルト値は50）
  - **sort_condition[column]**: ソート対象カラム（scheduled_timeのみ対応）
  - **sort_condition[direction]**: ソート順序（昇順：asc、降順：desc）
  - **filters[account_id]**: アカウントIDでのフィルタリング
  - **filters[account_name]**: アカウント名での部分一致検索
  - **filters[app_name]**: アプリ名でのフィルタリング
    - ※以下の選択肢から絞り込み条件を選択できる：
      - メール/MA
      - シナリオ
      - SMS配信
      - Push通知
      - LINE連携
      - LINE連携（リッチメニュー）
  - **filters[scenario_name]**: シナリオ名での部分一致検索
  - **filters[scheduled_time][from]**: 配信開始日時の範囲指定開始日（scheduledタブのみ使用可能）
  - **filters[scheduled_time][to]**: 配信開始日時の範囲指定終了日（scheduledタブのみ使用可能）

### 2-2. レスポンス

```json
{
  "items": [
    {
      // 共通フィールド（すべてのタブで使用）
      "account_id": 1001,
      "account_name": "株式会社サンプル",
      "app_name": "mail",
      "scenario_id": 2001,
      "scenario_name": "新規会員向けウェルカムメール",
      "disabled_reason": "", // 非活性理由：「stop_restricted」「line_richmenu」「start_restricted」または空文字
      
      // scheduledタブ専用フィールド
      "schedules": [
        {
          "scheduled_time": "2024-01-20T10:00:00+09:00",
          "task_id": 3001,
          "started_at": null
        }
      ],
      
      // stoppedタブ専用フィールド
      "stopped_at": "2024-01-15T15:30:00+09:00", // 停止日時
      "stopped_by": "管理者名" // 停止実行者名
    }
  ],
  "is_editable": true // シナリオステータス変更権限の有無
}
```

#### タブごとの使用フィールド一覧

| フィールド名 | scheduled | unscheduled | stopped |
|------------|-----------|-------------|---------|
| account_id | ○ | ○ | ○ |
| account_name | ○ | ○ | ○ |
| app_name | ○ | ○ | ○ |
| scenario_id | ○ | ○ | ○ |
| scenario_name | ○ | ○ | ○ |
| disabled_reason | ○ | ○ | ○ |
| schedules | ○ | 空配列 | 空配列 |
| stopped_at | - | - | ○ |
| stopped_by | - | - | ○ |

#### disabled_reasonの詳細

| 値 | 説明 | 表示タブ | UI表示 |
|---|---|---|---|
| 空文字 | 制限なし | 全タブ | チェックボックス活性 |
| stop_restricted | 停止制限アカウント | scheduled/unscheduled | チェックボックス非活性＋ツールチップ「このアカウントは配信停止が制限されています」 |
| line_richmenu | LINEリッチメニュー配信 | scheduled/unscheduled | チェックボックス非活性＋ツールチップ「LINEリッチメニューの配信設定は停止/再開できません」 |
| start_restricted | 再開制限アカウント | stopped | チェックボックス非活性＋ツールチップ「このアカウントは配信再開が制限されています」 |

**備考**:
- LINEリッチメニューの配信設定（campaign_type: line_richmenu）は、配信停止/再開の操作対象外
- 制限アカウントはAdmin4th::Sys::AccountSettingテーブルで管理
- フロントエンド側でdisabled_reasonに基づいてチェックボックスの活性/非活性とツールチップを制御

### 2-3. エラーレスポンス

#### 2-3-1. 認証エラー（401 Unauthorized）
```json
{
  "error": "Donkey::OAuth2::OAuthUnauthorizedError",
  "message": "認証の有効期限が切れました"
}
```

#### 2-3-2. リソース未検出エラー（404 Not Found）
```json
{}
```

#### 2-3-3. サーバーエラー（500 Internal Server Error）
```json
{
  "error": "StandardError",
  "message": "システムエラーが発生しました"
}
```

## 3. モジュール設計

### モジュール構成図

```mermaid
flowchart TD
    Client[Client/Frontend]
    
    Client -->|GET /ajax/deliveries?status=running&timing_type=scheduled| Controller
    
    subgraph Controller Layer
        Controller[Ajax::DeliveriesController<br/>- リクエストパラメータ受信<br/>- UseCase呼び出し<br/>- JSONレスポンス返却]
    end
    
    Controller -->|params| Form
    
    subgraph Form Layer
        Form[Deliveries::ListForm<br/>- デフォルト値設定<br/>- バリデーション<br/>- パラメータ正規化]
    end
    
    Form -->|validated_params| UseCase
    
    subgraph UseCase Layer
        UseCase[Deliveries::List<br/>- 権限チェック<br/>- タブ判定による内部分岐<br/>- データ取得処理<br/>- アカウント情報付与<br/>- ViewObject経由でレスポンス生成<br/><br/>内部メソッド:<br/>・fetch_running_scheduled<br/>・fetch_running_unscheduled<br/>・fetch_stopped]
    end
    
    UseCase --> Service
    UseCase --> Model
    
    subgraph Service/Model Layer
        Service[AccountEnrichmentService<br/>- アカウント情報一括取得<br/>- キャッシュ管理]
        Model[ScenarioSchedule Model<br/>- データ永続化<br/>- スコープ定義<br/>- 親子関係管理]
    end
    
    Service --> AuthDB
    Model --> CommonBatchDB
    Model --> SysadminDB
    
    subgraph Database Layer
        CommonBatchDB[(common-batch DB)]
        AuthDB[(auth DB)]
        SysadminDB[(sysadmin DB)]
    end
    
    UseCase --> ViewObject[Deliveries::ListView<br/>- 統一レスポンス形式生成<br/>- タブ固有フィールド設定<br/>- metadataセクション生成]
    
    ViewObject -->|JSON整形| Response[Response]
```

### 3-1. Controller
- **リポジトリ名/ファイルパス**: app/controllers/ajax/scenarios_controller.rb
- **クラス名**: Ajax::ScenariosController
- **権限制御**: なし（UseCaseレイヤーで権限チェックを実施）
- **処理内容**
  - クエリパラメータを受け取る
  - Scenarios::IndexUsecaseを呼び出す
  - UseCaseからの戻り値に基づいてJSONレスポンスを生成
  - エラー発生時の適切なHTTPステータスコードとエラーメッセージの返却
  - ビジネスロジックの分岐は行わず、すべてUseCaseに委譲する

### 3-2. Formオブジェクト
- **リポジトリ名/ファイルパス**: app/forms/scenarios/index_form.rb
- **クラス名**: Scenarios::IndexForm
- **デフォルト値設定**
  - tab_type: 未指定の場合は「scheduled」を自動設定
  - offset: 未指定の場合は0を設定
  - limit: 未指定の場合は50を設定
  - sort_condition: デフォルトで{column: 'scheduled_time', direction: 'asc'}を設定
- **バリデーション内容**
  - tab_type: scheduled、unscheduled、stoppedのみ許可
  - offset: 0以上の整数値
  - limit: 1以上100以下の整数値
  - sort_condition[column]: 現在はscheduled_timeのみ許可
  - sort_condition[direction]: ascまたはdescのみ許可
- **追加処理**
  - 日付文字列の適切なフォーマットへの変換
  - フィルタパラメータの正規化処理
  - タブの組み合わせに応じたコンテキスト固有のデフォルト値設定

### 3-3. UseCase
- **リポジトリ名/ファイルパス**: app/usecases/scenarios/index_usecase.rb
- **クラス名**: Scenarios::IndexUsecase（IndexBaseUsecaseを継承）
- **主な処理内容**
  - Formオブジェクトを使用したパラメータのバリデーション
  - 権限チェック（change_scenario_status権限の確認）
  - tab_typeに基づいた処理の内部分岐
  - 各タブに応じたデータ取得処理の実行
  - エラーハンドリングと適切なエラーメッセージの生成
  - is_editableフラグの設定（権限に基づく）

- **内部メソッド構成**
  - call: メインの処理フロー制御
    - Formオブジェクトによるバリデーション実行
    - 権限チェック（change_scenario_status権限の確認）
    - fetch_scenarios_with_sliceを呼び出してデータ取得
    - レスポンスにitemsとis_editableフラグを設定
  - editable?: シナリオステータス変更権限の確認
    - available?(:change_scenario_status, :edit)を呼び出して権限チェック

### 3-4. BaseUsecase
- **リポジトリ名/ファイルパス**: app/usecases/scenarios/index_base_usecase.rb
- **クラス名**: Scenarios::IndexBaseUsecase
- **内部メソッド構成**
  - scenario_schedules: シナリオスケジュールをscheduled_time昇順で取得
    - Action4th::Batches::ScenarioScheduleのレコードを取得
    - メモ化によるキャッシュ
  - account_name_map: アカウントIDと名前のマッピングを取得
    - Auth4th::Accountから全アカウントのIDと名前を取得
    - ハッシュ形式でマッピングを作成
  - administrator_name_map: 管理者IDと名前のマッピングを取得
    - Admin4th::Sys::Administratorから全管理者のIDと名前を取得
  - fetch_scenarios_with_slice: オフセットとリミットでスライス
    - fetch_scenariosで取得したデータをsliceメソッドで切り出し
  - fetch_scenarios: タブタイプに応じたデータ取得処理の振り分け
    - 'scheduled': fetch_scheduled_scenariosを呼び出し
    - 'unscheduled': fetch_unscheduled_scenariosを呼び出し  
    - 'stopped': fetch_stopped_scenariosを呼び出し
  - operatable_scenarios: Action4th::OperatableScenarioの全レコードを取得
  - fetch_scheduled_scenarios（プライベートメソッド）: スケジュール済みシナリオの取得
    - operatable_scenariosからproc_status: :runningのレコードを取得
    - scenario_schedulesをaccount_id、scenario_idでグループ化
      - ※scenario_schedulesテーブルの仕様により、過去1週間〜未来1ヶ月以内のデータを表示
    - 全て親子形式でレコード表示（単発配信の場合も親子構造）
    - 親レコード間のソート：各グループの最初のレコード（未配信の最古）のscheduled_timeでソート
    - 子レコード間のソート：scheduled_time昇順で表示（最大10件まで取得）
    - アコーディオンの開閉状態による表示制御（フロントエンド側で実装）：
      - 閉じている場合：未配信の最古の配信予約を親レコードに表示
      - 開いている場合：親レコードには配信予約を表示せず、子レコードの一番上に未配信の最古の配信予約を表示
    - disabled_reasonの設定（stop_restricted/line_richmenu）
    - array_filter_serviceでフィルタリング適用
  - fetch_unscheduled_scenarios（プライベートメソッド）: 未スケジュールシナリオの取得
    - operatable_scenariosからproc_status: :runningのレコードを取得
    - scenario_schedulesに存在しないシナリオのみ抽出
    - operatable_scenariosテーブルから直接取得するため、親レコード（account_id + scenario_idの組み合わせごとに1レコード）のみが表示される
    - schedulesは空配列を設定
    - disabled_reasonの設定
    - array_filter_serviceでフィルタリング適用
  - fetch_stopped_scenarios（プライベートメソッド）: 停止中シナリオの取得
    - operatable_scenariosからproc_status: :stoppedのレコードを取得
    - stopped_at、stopped_by情報を付与（administrator_name_mapを使用）
    - disabled_reasonの設定（start_restricted）
    - schedulesは空配列を設定
    - array_filter_serviceでフィルタリング適用
  - fetch_disabled_reason: 非活性理由の判定
    - 運用中の場合：stop_restricted_account_idsまたはline_richmenuチェック
    - 停止中の場合：start_restricted_account_idsチェック
  - stop_restricted_account_ids: 停止制限アカウントIDの取得
    - Admin4th::Sys::AccountSettingからrestrict_scenario_stopタイプを取得
  - start_restricted_account_ids: 再開制限アカウントIDの取得
    - Admin4th::Sys::AccountSettingからrestrict_scenario_startタイプを取得
  - array_filter_service: ArrayFilterServiceのインスタンスを作成
    - Common::ArrayFilterServiceにフィルタ条件を渡して初期化

### 3-5. Service
- **リポジトリ名/ファイルパス**: app/services/common/array_filter_service.rb
- **クラス名**: Common::ArrayFilterService
- **主な責務**
  - 配列データに対してフィルタ条件を適用
  - アカウントID、アカウント名、アプリ名、シナリオ名でのフィルタリング
  - 日付範囲でのフィルタリング
- **メソッド**
  - execute: フィルタ条件に基づいて配列をフィルタリング

### 3-6. Model

#### 3-6-1. Action4th::Batches::ScenarioSchedule
- **リポジトリ名**: fs-action4thdb (gem)
- **ファイルパス**: lib/fs/action4thdb/models/batches/scenario_schedule.rb
- **対応テーブル**: common-batch DBのscenario_schedulesテーブル
- **主な機能**
  - スケジュール済みシナリオの情報管理
  - アカウントID、シナリオID、配信予定時刻などの属性管理
  - scheduled_timeによるソート

#### 3-6-2. Action4th::OperatableScenario
- **リポジトリ名**: zelda-action4th, fs-action4thdb (gem)
- **ファイルパス**: app/models/action4th/operatable_scenario.rb
- **対応テーブル**: action DBのoperatable_scenariosテーブル
- **主な機能**
  - 運用中および停止中のシナリオ情報管理
  - proc_statusカラムで状態管理
    - :running (値: 2): 運用中
    - :stopped (値: 1): 停止中
  - campaign_typeでキャンペーンタイプを管理
  - stopped_by、stopped_atで停止情報を管理

#### 3-6-3. Auth4th::Account
- **リポジトリ名**: fs-auth4thdb (gem)
- **ファイルパス**: lib/fs/auth4thdb/models/account.rb
- **対応テーブル**: auth DBのaccountsテーブル
- **主な機能**
  - アカウント情報の管理
  - idとnameのマッピングに使用

#### 3-6-4. Admin4th::Sys::Administrator
- **リポジトリ名**: fs-admin4thdb (gem)
- **ファイルパス**: lib/fs/admin4thdb/models/sys/administrator.rb
- **対応テーブル**: sysadmin DBのsys_administratorsテーブル
- **主な機能**
  - 管理者情報の管理
  - idとnameのマッピングに使用

#### 3-6-5. Admin4th::Sys::AccountSetting
- **リポジトリ名**: fs-admin4thdb (gem)
- **ファイルパス**: lib/fs/admin4thdb/models/sys/account_setting.rb
- **対応テーブル**: sysadmin DBのaccount_settingsテーブル
- **主な機能**
  - アカウント単位の設定管理
  - setting_typeで機能を識別
    - :restrict_scenario_stop: シナリオ停止制限
    - :restrict_scenario_start: シナリオ開始制限
  - ステータス変更制限の判定に使用

### 3-7. レスポンス構築
- **責務**: UseCase内で直接レスポンスを構築
- **処理内容**
  - items配列にシナリオデータを設定
  - is_editableフラグを権限に基づいて設定
  - タブごとに必要なフィールドのみを含む

## 4. 考慮事項

### 4-1. パフォーマンス

- **チェック内容**  
  - 要求されるパフォーマンスは満たせているか  
  - 大量のリソース（履歴テーブルなど）が無制限に増えることはないか  
  - 扱うリソースが多い場合、追加読込の対応が入っているか

- **検討要否**  
  要

- **理由 / 対応内容**  
  - 本機能ではアカウント横断での配信設定の情報を表示する必要があるが、アカウント共通DBのテーブルから取得できるように仕様調整しており、満たせる見込み

### 4-2. 権限

- **チェック内容**  
  - 必要な権限制御が行われているか  
  - アプリ権限や個別権限の考慮が必要か  
  - オプションアプリ未契約時の考慮がされているか  
  - ネットワークタブで見えてはならない情報が見えていないか

- **検討要否**  
  要

- **理由 / 対応内容**  
  - シナリオステータス変更権限（change_scenario_status）をチェック
  - AuthorizationSupportモジュールを使用した権限確認
  - 権限の有無をis_editableフラグで明示的に返却
  - 全アカウントの情報を扱うため、SysAdmin権限を持つユーザーのみがアクセス可能
  - 個人情報（メールアドレス、電話番号など）はレスポンスに含めない