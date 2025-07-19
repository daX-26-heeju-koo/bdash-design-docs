# 【詳細設計書】配信設定一覧取得API

## 1. 処理概要
全アカウントの配信設定一覧を取得するAPIです。運用状態（運用中・停止中）をメインタブとし、運用中の場合はさらに配信タイミング（タイミングが決まっている・決まっていない）でサブタブに分類して表示します。
各タブの特性に応じて最適化されたレスポンス構造を返却し、効率的なデータ管理を実現します。

## 2. IF設計
### 2-1. リクエスト
- **HTTPメソッド**: GET
- **エンドポイント**: /ajax/deliveries
- **クエリパラメータ**
  - **status**: 運用状態（デフォルト値：running）
    - running: 運用中
    - stopped: 停止中
  - **timing_type**: タイミング種別（デフォルト値：scheduled、statusがrunningの場合のみ使用）
    - scheduled: タイミングが決まっている
    - unscheduled: タイミングが決まっていない
  - **page**: ページ番号（デフォルト値は1）
  - **limit**: 1ページあたりのレコード数（デフォルト値は50）
  - **sort_by**: ソート対象カラム（タブごとに使用可能なカラムが異なる）
  - **sort_order**: ソート順序（昇順：asc、降順：desc）
  - **filters[account_id]**: アカウントIDでのフィルタリング（カンマ区切りで複数指定可能）
  - **filters[account_name]**: アカウント名での部分一致検索
  - **filters[app_name]**: アプリ名での部分一致検索
  - **filters[scenario_name]**: 配信名での部分一致検索
  - **filters[scenario_type]**: 配信タイプでのフィルタリング（immediate：即時配信、event：イベント配信、運用中・タイミングが決まっていないタブのみ使用可能）
  - **filters[stop_reason]**: 停止理由でのフィルタリング（manual：手動停止、error：エラー停止、schedule_end：スケジュール終了、停止中タブのみ使用可能）
  - **scheduled_date_from**: 配信開始日時の範囲指定開始日（運用中・タイミングが決まっているタブのみ使用可能）
  - **scheduled_date_to**: 配信開始日時の範囲指定終了日（運用中・タイミングが決まっているタブのみ使用可能）

### 2-2. レスポンス

統一されたレスポンス形式を使用し、すべてのタブで同じ構造を返却します。使用されないフィールドはnullを設定します。

```json
{
  "deliveries": [
    {
      // 共通フィールド（すべてのタブで使用）
      "account_id": 1001,
      "account_name": "株式会社サンプル",
      "app_name": "マーケティングオートメーション",
      "scenario_id": 2001,
      "scenario_name": "新規会員向けウェルカムメール",
      "is_status_change_restricted": false,
      
      // 運用中・タイミングが決まっている専用フィールド
      "scheduled_time": "2024-01-20T10:00:00+09:00",
      "task_id": 2001,
      "children_tasks": [
        {
          "task_id": 3001,
          "scheduled_time": "2024-01-20T10:00:00+09:00"
        }
      ],
      
      // 運用中・タイミングが決まっていない専用フィールド
      "updated_at": null, // 最終更新日時 (unscheduled_scenarios.updated_at)
      
      // 停止中専用フィールド
      "stop_reason": null, // 停止理由 (unscheduled_scenarios.stop_reason)
      "stopped_at": null // 停止日時 (unscheduled_scenarios.stopped_at)
    }
  ],
  "pagination": {
    "current_page": 1,
    "limit": 50,
    "total_count": 150,
    "total_pages": 3
  }
}
```

#### タブごとの使用フィールド一覧

| フィールド名 | 運用中・タイミングが決まっている | 運用中・タイミングが決まっていない | 停止中 |
|------------|--------------------------------|----------------------------------|--------|
| account_id | ○ | ○ | ○ |
| account_name | ○ | ○ | ○ |
| app_name | ○ | ○ | ○ |
| scenario_id | ○ | ○ | ○ |
| scenario_name | ○ | ○ | ○ |
| is_status_change_restricted | ○ | ○ | ○ |
| scheduled_time | ○ | - | - |
| task_id | ○ | - | - |
| children_tasks | ○ | - | - |
| updated_at | - | ○ | - |
| stop_reason | - | - | ○ |
| stopped_at | - | - | ○ |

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
- **リポジトリ名/ファイルパス**: app/controllers/ajax/deliveries_controller.rb
- **権限制御**: なし（UseCaseレイヤーで権限チェックを実施）
- **処理内容**
  - クエリパラメータを受け取る
  - 統一UseCaseであるDeliveries::Listを呼び出す
  - UseCaseからの戻り値に基づいてJSONレスポンスを生成
  - エラー発生時の適切なHTTPステータスコードとエラーメッセージの返却
  - ビジネスロジックの分岐は行わず、すべてUseCaseに委譲する

### 3-2. Formオブジェクト
- **リポジトリ名/ファイルパス**: app/forms/deliveries/list_form.rb
- **デフォルト値設定**
  - status: 未指定の場合は「running」を自動設定
  - timing_type: statusがrunningで未指定の場合は「scheduled」を自動設定
  - page: 未指定の場合は1を設定
  - limit: 未指定の場合は50を設定
  - sort_by: タブの組み合わせに応じた適切なデフォルトカラムを設定
  - sort_order: 未指定の場合は適切なデフォルト順序を設定
- **バリデーション内容**
  - status: runningまたはstoppedのみ許可（デフォルト値設定後）
  - timing_type: scheduledまたはunscheduledのみ許可（statusがrunningの場合のみチェック）
  - page: 1以上の整数値
  - limit: 1以上100以下の整数値
  - sort_by: タブごとに異なる許可されたカラム名
  - sort_order: ascまたはdescのみ許可
- **追加処理**
  - 日付文字列の適切なフォーマットへの変換
  - フィルタパラメータの正規化処理
  - タブの組み合わせに応じたコンテキスト固有のデフォルト値設定

### 3-3. UseCase
- **リポジトリ名/ファイルパス**: app/usecases/deliveries/list.rb
- **主な処理内容**
  - Formオブジェクトを使用したパラメータのバリデーション
  - 権限チェック（配信一覧機能に対する編集可権限があることを確認）
  - statusとtiming_typeの組み合わせに基づいた処理の内部分岐
  - 各タブに応じたデータ取得処理の実行
  - エラーハンドリングと適切なエラーメッセージの生成
  - ViewObjectを使用したレスポンスの整形

- **内部メソッド構成**
  - call: メインの処理フロー制御
    - Formオブジェクトによるバリデーション実行
    - 権限チェックの実施
    - データ取得処理の呼び出し
    - アカウント情報の付与
    - ViewObjectを使用したレスポンス生成
  - fetch_deliveries: タブに応じたデータ取得処理の振り分け
  - fetch_running_scheduled（プライベートメソッド）: 運用中・タイミングが決まっている配信の取得
    - common-batch DBのscenario_schedulesテーブルからスケジュール済み配信を取得
    - 親子関係を持つタスクの階層構造を構築
    - 配信予定時刻を基準とした並び替え処理
    - 指定された日付範囲でのフィルタリング処理
    - メモ化による最適化
  - fetch_running_unscheduled（プライベートメソッド）: 運用中・タイミングが決まっていない配信の取得
    - unscheduled_scenariosテーブルからstatus=1（運用中・未設定）の配信を取得
    - 最終更新日時（updated_at）を基準とした並び替え処理
    - 配信タイプによるフィルタリング
    - メモ化による最適化
  - fetch_stopped（プライベートメソッド）: 停止中の配信の取得
    - unscheduled_scenariosテーブルからstatus=2（停止中）の配信を取得
    - 停止理由（stop_reason: manual/error/expired/other）によるフィルタリング
    - 停止実行者情報（stopped_by）と停止日時（stopped_at）の取得
    - メモ化による最適化
  - enrich_with_account_info（プライベートメソッド）: アカウント情報の一括付与
    - 各配信設定が持つaccount_idから、対応するアカウント名を取得して付与する処理
    - 配信設定テーブル（scenario_schedules、unscheduled_scenarios）にはaccount_idのみ保存されているため、画面表示用にアカウント名が必要
    - AccountEnrichmentServiceを使用してauth DBのaccountsテーブルからアカウント情報を一括取得
    - N+1問題を避けるため、すべての配信設定のaccount_idを収集してから一度のクエリで取得
    - 取得したアカウント情報（ID→名前のマッピング）を各配信設定レコードに付与
  - build_response（プライベートメソッド）: ViewObjectを使用したレスポンス構築
    - 取得したデータをViewObjectに渡してレスポンス形式に整形
    - ページネーション情報の付与

### 3-4. Service
- **リポジトリ名/ファイルパス**: app/services/deliveries/account_enrichment_service.rb
- **主な責務**
  - 複数のアカウントIDを受け取り、一括でアカウント名を取得する処理
  - メモリキャッシュを活用したアカウント情報の効率的な管理
  - auth DBへのアクセスを最小限に抑える最適化処理
- **データベース操作**
  - auth DBのaccountsテーブルに対するSELECT処理
  - アカウントIDをキーとしたアカウント名の取得

### 3-5. Model

#### 3-5-1. ScenarioSchedule
- **リポジトリ名**: zelda-action4th
- **ファイルパス**: app/models/scenario_schedule.rb
- **対応テーブル**: common-batch DBのscenario_schedulesテーブル
- **主な機能**
  - スケジュール済み配信（運用中・タイミングが決まっている）の情報管理
  - 親タスクと子タスクの関連付け（自己参照関連でparent_task_idを使用）
  - アカウントID、シナリオID、配信予定時刻などの属性管理
  - 各種スコープの定義
    - with_account: 指定アカウントの配信を取得
    - scheduled_between: 日付範囲でフィルタリング
    - parent_tasks_only: 親タスクのみを取得（parent_task_idがNULL）

#### 3-5-2. ScenarioScheduleBk
- **リポジトリ名**: zelda-action4th
- **ファイルパス**: app/models/scenario_schedule_bk.rb
- **対応テーブル**: common-batch DBのscenario_schedule_bksテーブル
- **主な機能**
  - 配信スケジュールのバックアップ情報管理
  - 停止前の状態を保持（再開時に使用）
  - ScenarioScheduleと同じカラム構造を持つ

#### 3-5-3. ManagedScenario
- **リポジトリ名**: zelda-action4th
- **ファイルパス**: app/models/managed_scenario.rb
- **対応テーブル**: action DBのunscheduled_scenariosテーブル
- **主な機能**
  - 運用中（タイミングが決まっていない）および停止中の配信情報管理
  - ステータス定数の定義
    - STATUS_RUNNING_UNSCHEDULED = 1（運用中・未設定）
    - STATUS_STOPPED = 2（停止中）
  - 停止理由の定数定義（manual、error、expired、other）
  - 各種スコープの定義
    - running_unscheduled: status=1の配信を取得
    - stopped: status=2の配信を取得
    - with_stop_reason: 特定の停止理由でフィルタリング
    - updated_after: 更新日時でフィルタリング

#### 3-5-4. AccountSetting
- **リポジトリ名**: zelda-sysadmin4th
- **ファイルパス**: app/models/account_option.rb
- **対応テーブル**: sysadmin DBのaccount_settingsテーブル
- **主な機能**
  - アカウント単位の各種オプション設定を管理
  - option_typeで機能を識別（scenario_status_restricted等）
  - option_valueはJSON形式で拡張可能な設定値を保持
  - ステータス変更制限の判定に使用
  - 各種スコープの定義
    - by_option_type: 特定のoption_typeのレコードを取得
    - for_accounts: 複数のアカウントIDに対する設定を一括取得

### 3-6. Viewオブジェクト
- **リポジトリ名/ファイルパス**: app/views/deliveries/list_view.rb
- **主な責務**
  - 統一されたレスポンス形式の生成
  - タブごとに使用しないフィールドへのnull設定
  - ページネーション情報の生成
- **処理内容**
  - 共通フィールドの設定
  - タブ固有フィールドの設定（使用しないフィールドはnull）
  - 親子関係のネスト構造への変換（運用中・タイミングが決まっているタブの場合）
  - 停止理由の整形（停止中タブの場合）
  - ページネーション情報の計算と設定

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
  - 配信設定閲覧権限（delivery:read）を必須条件として設定
  - ロールベースアクセス制御（RBAC）を実装し、権限のないユーザーはAPIを実行できないよう制御
  - 全アカウントの情報を扱うため、SysAdmin権限を持つユーザーのみがアクセス可能
  - 個人情報（メールアドレス、電話番号など）はレスポンスに含めない
  - ステータス変更権限（delivery:write）の有無をpermissionsオブジェクトで明示的に返却