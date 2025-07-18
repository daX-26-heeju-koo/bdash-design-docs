# 【詳細設計書】配信設定一覧取得API（運用中・スケジュール済み）

## 1. 処理概要
全アカウントの運用中かつスケジュール済みの配信設定一覧を取得するAPI。
親子関係のある配信設定をネストした形式で返却し、フロントエンドでアコーディオン表示を可能にする。
ページネーション、ソート、フィルタリング機能を提供する。

## 2. IF設計
### 2-1. リクエスト
- **HTTPメソッド**: `GET`
- **エンドポイント**: `/ajax/deliveries/running/scheduled`
- **クエリパラメータ**
  - `page`: ページ番号（デフォルト: 1）
  - `per_page`: 1ページあたりの親レコード数（デフォルト: 50、最大: 100）
  - `sort_by`: ソート対象カラム（`account_id`, `scheduled_time`）（デフォルト: `scheduled_time`）
  - `sort_order`: ソート順（`asc`, `desc`）（デフォルト: `asc`）
  - `filters[account_id]`: アカウントIDフィルタ（カンマ区切りで複数指定可）
  - `filters[account_name]`: アカウント名フィルタ（部分一致）
  - `filters[app_name]`: アプリ名フィルタ（部分一致）
  - `filters[scenario_name]`: 配信名フィルタ（部分一致）
  - `scheduled_date_from`: 配信開始日時の範囲指定（開始）（ISO 8601形式）
  - `scheduled_date_to`: 配信開始日時の範囲指定（終了）（ISO 8601形式）

### 2-2. レスポンス
- 成功時
  ```json
  {
    "deliveries": [
      {
        "account_id": 1001,
        "account_name": "株式会社サンプル",
        "app_name": "マーケティングオートメーション",
        "scenario_id": 2001,
        "scenario_name": "新規会員向けウェルカムメール",
        "scenario_type": "mail",
        "scheduled_time": "2024-01-20T10:00:00+09:00",
        "status": 1,
        "is_status_change_restricted": false,
        "parent_tasks": [
          {
            "task_id": 3001,
            "task_type": "mail_delivery",
            "scheduled_time": "2024-01-20T10:00:00+09:00",
            "started_at": null,
            "finished_at": null,
            "status": 1,
            "children_tasks": [
              {
                "task_id": 3002,
                "task_type": "segment_extraction",
                "scheduled_time": "2024-01-20T09:50:00+09:00",
                "started_at": null,
                "finished_at": null,
                "status": 1
              },
              {
                "task_id": 3003,
                "task_type": "mail_content_generation",
                "scheduled_time": "2024-01-20T09:55:00+09:00",
                "started_at": null,
                "finished_at": null,
                "status": 1
              }
            ]
          }
        ]
      }
    ],
    "pagination": {
      "current_page": 1,
      "total_pages": 10,
      "total_count": 485,
      "per_page": 50
    }
  }
  ```
- エラー発生時
  - 認証エラーの場合
    - HTTPステータスコード: 401
    - レスポンスボディ
    ```json
    {
      "code": "SYSADM_AUTH_001",
      "message": "認証に失敗しました"
    }
    ```
  - 権限エラーの場合
    - HTTPステータスコード: 403
    - レスポンスボディ
    ```json
    {
      "code": "SYSADM_PERM_001",
      "message": "配信設定の閲覧権限がありません"
    }
    ```
  - パラメータエラーの場合
    - HTTPステータスコード: 400
    - レスポンスボディ
    ```json
    {
      "code": "SYSADM_PARAM_001",
      "message": "不正なパラメータです",
      "details": {
        "sort_by": ["許可されていないソートカラムです"]
      }
    }
    ```

## 3. モジュール設計

### 3-1. Controller
- **リポジトリ名/ファイルパス**: `zelda-sysadmin4th/app/controllers/ajax/deliveries/running_controller.rb`
- **権限制御**
  - ログイン認証の確認
  - 配信設定閲覧権限（`delivery:read`）の確認
- **処理内容**
  ```ruby
  class Ajax::Deliveries::RunningController < Ajax::ApplicationApiController
    before_action :authenticate_administrator!
    before_action :authorize_delivery_read!

    def scheduled
      result = Deliveries::ListRunningScheduled.call(
        form_params: list_params,
        administrator: current_administrator
      )
      
      if result.success?
        render json: result.view_object, status: :ok
      else
        render_error(result.error)
      end
    end

    private

    def list_params
      params.permit(
        :page, :per_page, :sort_by, :sort_order,
        :scheduled_date_from, :scheduled_date_to,
        filters: [:account_id, :account_name, :app_name, :scenario_name]
      )
    end
  end
  ```

### 3-2. Formオブジェクト
- **リポジトリ名/ファイルパス**: `zelda-sysadmin4th/app/forms/deliveries/list_running_scheduled_form.rb`
- **バリデーション**
  - `page`: 1以上の整数
  - `per_page`: 1以上100以下の整数
  - `sort_by`: 許可されたカラム名のみ
  - `sort_order`: `asc`または`desc`
  - 日付パラメータ: ISO 8601形式
- **追加処理**
  - デフォルト値の設定
  - 日付文字列のパース

### 3-3. UseCase
- **リポジトリ名/ファイルパス**: `zelda-sysadmin4th/app/usecases/deliveries/list_running_scheduled.rb`
- **ビジネスロジック**
  ```ruby
  module Deliveries
    class ListRunningScheduled < BaseUsecase
      def call
        # 1. パラメータのバリデーション
        form = ListRunningScheduledForm.new(form_params)
        return failure(form.errors) unless form.valid?
        
        # 2. 各データベースからデータ取得
        deliveries = fetch_scheduled_deliveries(form)
        
        # 3. アカウント情報の結合
        enrich_with_account_info(deliveries)
        
        # 4. ステータス変更制限情報の付与
        apply_status_restrictions(deliveries)
        
        # 5. ViewObjectの生成
        view_object = ListRunningScheduledView.new(
          deliveries: deliveries,
          pagination: build_pagination(form)
        )
        
        success(view_object)
      end
      
      private
      
      def fetch_scheduled_deliveries(form)
        # common-batch DBから親タスクを取得
        parent_scope = CommonBatch::ScenarioSchedule
          .where(status: CommonBatch::ScenarioSchedule::STATUS_SCHEDULED)
          .where(parent_task_id: nil)
          
        # フィルタリング
        parent_scope = apply_filters(parent_scope, form)
        
        # ソート
        parent_scope = apply_sorting(parent_scope, form)
        
        # ページネーション
        parent_tasks = parent_scope.page(form.page).per(form.per_page)
        
        # 子タスクを含めて取得
        parent_tasks.includes(:child_tasks)
      end
    end
  end
  ```
- **データベース操作**
  - `common-batch DB`: scenario_schedulesテーブルから配信スケジュール取得
  - `auth DB`: accountsテーブルからアカウント情報取得
  - `sysadmin DB`: scenario_status_restricted_accountsテーブルから制限情報取得

### 3-4. Service
- **リポジトリ名/ファイルパス**: `zelda-sysadmin4th/app/services/deliveries/account_enrichment_service.rb`
- **ビジネスロジック**
  - 複数のアカウントIDから一括でアカウント情報を取得
  - キャッシュを活用して性能を最適化
- **データベース操作**
  - auth DBのaccountsテーブルからアカウント名を取得

### 3-5. Model
- **リポジトリ名/ファイルパス**: `zelda-common-batch/app/models/scenario_schedule.rb`
- **処理内容**
  - 既存のscenario_schedulesテーブルに`scenario_name`カラムを追加
  - 親子関係のアソシエーション定義
  ```ruby
  class ScenarioSchedule < ApplicationRecord
    # ステータス定数
    STATUS_SCHEDULED = 1
    STATUS_RUNNING = 2
    STATUS_COMPLETED = 3
    STATUS_FAILED = 4
    
    # アソシエーション
    belongs_to :parent_task, class_name: 'ScenarioSchedule', optional: true
    has_many :child_tasks, class_name: 'ScenarioSchedule', 
             foreign_key: 'parent_task_id'
    
    # スコープ
    scope :parent_tasks, -> { where(parent_task_id: nil) }
    scope :scheduled, -> { where(status: STATUS_SCHEDULED) }
  end
  ```

### 3-6. Viewオブジェクト
- **リポジトリ名/ファイルパス**: `zelda-sysadmin4th/app/views/deliveries/list_running_scheduled_view.rb`
- **処理内容**
  - レスポンスJSONの整形
  - 日付フォーマットの統一（ISO 8601形式）
  - 親子関係のあるタスクをネストした構造に変換

## 4. 考慮事項

### 4-1. パフォーマンス

- **チェック内容**  
  - 要求されるパフォーマンスは満たせているか？  
  - 大量のリソース（履歴テーブルなど）が無制限に増えることはないか？  
  - 扱うリソースが多い場合、追加読込の対応が入っているか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  - 配信設定は大量に存在する可能性があるため、ページネーションを実装（1ページ最大100件）
  - 親子関係のあるタスクは`includes`を使用してN+1問題を回避
  - アカウント情報の取得は一括で行い、メモリキャッシュを活用
  - インデックスを適切に設定（account_id, scheduled_time, status）
  - 2秒以内のレスポンスを実現するため、複雑なフィルタリングはDBレベルで実行

### 4-2. 権限

- **チェック内容**  
  - 必要な権限制御が行われているか？  
  - アプリ権限や個別権限の考慮が必要か？  
  - オプションアプリ未契約時の考慮がされているか？  
  - ネットワークタブで見えてはならない情報が見えていないか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  - 配信設定閲覧権限（`delivery:read`）を必須とする
  - ロールベースアクセス制御（RBAC）により、権限のないユーザーはAPIを実行できない
  - 全アカウントの情報を扱うため、SysAdmin権限を持つユーザーのみアクセス可能
  - 個人情報（メールアドレス等）は返却しない