# 【詳細設計書】配信設定一覧取得API（停止中）

## 1. 処理概要
全アカウントの停止中の配信設定一覧を取得するAPI。
手動で停止された配信、エラーにより停止した配信、期間終了により停止した配信などを統合して管理する。
ページネーション、ソート、フィルタリング機能を提供する。

## 2. IF設計
### 2-1. リクエスト
- **HTTPメソッド**: `GET`
- **エンドポイント**: `/ajax/deliveries/stopped`
- **クエリパラメータ**
  - `page`: ページ番号（デフォルト: 1）
  - `per_page`: 1ページあたりのレコード数（デフォルト: 50、最大: 100）
  - `sort_by`: ソート対象カラム（`account_id`, `account_name`, `app_name`, `scenario_name`, `status`, `stopped_at`）（デフォルト: `stopped_at`）
  - `sort_order`: ソート順（`asc`, `desc`）（デフォルト: `desc`）
  - `filters[account_id]`: アカウントIDフィルタ（カンマ区切りで複数指定可）
  - `filters[account_name]`: アカウント名フィルタ（部分一致）
  - `filters[app_name]`: アプリ名フィルタ（部分一致）
  - `filters[scenario_name]`: 配信名フィルタ（部分一致）
  - `filters[status]`: 停止理由フィルタ（`manual`, `error`, `expired`, `other`）
  - `stopped_date_from`: 停止日時の範囲指定（開始）（ISO 8601形式）
  - `stopped_date_to`: 停止日時の範囲指定（終了）（ISO 8601形式）

### 2-2. レスポンス
- 成功時
  ```json
  {
    "deliveries": [
      {
        "id": 101,
        "account_id": 1001,
        "account_name": "株式会社サンプル",
        "app_name": "マーケティングオートメーション",
        "scenario_id": 2001,
        "scenario_name": "週次メールマガジン",
        "scenario_type": "scheduled",
        "status": "manual",
        "status_label": "手動停止",
        "stopped_at": "2024-01-18T15:30:00+09:00",
        "stopped_by": {
          "id": 201,
          "name": "運用担当者A"
        },
        "stop_reason": "データファイル更新エラーのため一時停止",
        "last_execution_at": "2024-01-17T10:00:00+09:00",
        "task_id": 5001,
        "is_status_change_restricted": false
      },
      {
        "id": 102,
        "account_id": 1002,
        "account_name": "テスト株式会社",
        "app_name": "メール配信",
        "scenario_id": 2002,
        "scenario_name": "誕生日お祝いメール",
        "scenario_type": "event",
        "status": "error",
        "status_label": "エラー停止",
        "stopped_at": "2024-01-16T23:45:00+09:00",
        "stopped_by": null,
        "stop_reason": "配信エラー: SMTP接続エラー",
        "last_execution_at": "2024-01-16T23:30:00+09:00",
        "task_id": 5002,
        "is_status_change_restricted": true
      }
    ],
    "pagination": {
      "current_page": 1,
      "total_pages": 8,
      "total_count": 387,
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
        "stopped_date_from": ["日付形式が正しくありません"]
      }
    }
    ```

## 3. モジュール設計

### 3-1. Controller
- **リポジトリ名/ファイルパス**: `zelda-sysadmin4th/app/controllers/ajax/deliveries_controller.rb`
- **権限制御**
  - ログイン認証の確認
  - 配信設定閲覧権限（`delivery:read`）の確認
- **処理内容**
  ```ruby
  class Ajax::DeliveriesController < Ajax::ApplicationApiController
    before_action :authenticate_administrator!
    before_action :authorize_delivery_read!

    def stopped
      result = Deliveries::ListStopped.call(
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
        :stopped_date_from, :stopped_date_to,
        filters: [:account_id, :account_name, :app_name, :scenario_name, :status]
      )
    end
  end
  ```

### 3-2. Formオブジェクト
- **リポジトリ名/ファイルパス**: `zelda-sysadmin4th/app/forms/deliveries/list_stopped_form.rb`
- **バリデーション**
  - `page`: 1以上の整数
  - `per_page`: 1以上100以下の整数
  - `sort_by`: 許可されたカラム名のみ
  - `sort_order`: `asc`または`desc`
  - `filters[status]`: 許可されたステータスのみ
  - 日付パラメータ: ISO 8601形式
- **追加処理**
  - デフォルト値の設定
  - 日付文字列のパースとタイムゾーン変換

### 3-3. UseCase
- **リポジトリ名/ファイルパス**: `zelda-sysadmin4th/app/usecases/deliveries/list_stopped.rb`
- **ビジネスロジック**
  ```ruby
  module Deliveries
    class ListStopped < BaseUsecase
      def call
        # 1. パラメータのバリデーション
        form = ListStoppedForm.new(form_params)
        return failure(form.errors) unless form.valid?
        
        # 2. action DBから停止中配信を取得
        deliveries = fetch_stopped_deliveries(form)
        
        # 3. アカウント情報の結合
        enrich_with_account_info(deliveries)
        
        # 4. 管理者情報の結合（停止実行者）
        enrich_with_administrator_info(deliveries)
        
        # 5. 最終実行情報の取得
        enrich_with_last_execution_info(deliveries)
        
        # 6. ステータス変更制限情報の付与
        apply_status_restrictions(deliveries)
        
        # 7. ViewObjectの生成
        view_object = ListStoppedView.new(
          deliveries: deliveries,
          pagination: build_pagination(form)
        )
        
        success(view_object)
      end
      
      private
      
      def fetch_stopped_deliveries(form)
        scope = Action4th::StoppedScenario.all
        
        # フィルタリング
        scope = apply_filters(scope, form)
        
        # 日付範囲フィルタ
        scope = scope.where('stopped_at >= ?', form.stopped_date_from) if form.stopped_date_from.present?
        scope = scope.where('stopped_at <= ?', form.stopped_date_to) if form.stopped_date_to.present?
        
        # ソート
        scope = apply_sorting(scope, form)
        
        # ページネーション
        scope.page(form.page).per(form.per_page)
      end
      
      def enrich_with_last_execution_info(deliveries)
        scenario_ids = deliveries.map(&:scenario_id).uniq
        
        # 最終実行情報を一括取得
        last_executions = CommonBatch::ScenarioSchedule
          .where(scenario_id: scenario_ids)
          .where(status: [
            CommonBatch::ScenarioSchedule::STATUS_COMPLETED,
            CommonBatch::ScenarioSchedule::STATUS_FAILED
          ])
          .group(:scenario_id)
          .maximum(:finished_at)
        
        deliveries.each do |delivery|
          delivery.last_execution_at = last_executions[delivery.scenario_id]
        end
      end
    end
  end
  ```
- **データベース操作**
  - `action DB`: stopped_scenariosテーブルから停止中配信取得
  - `auth DB`: accountsテーブルからアカウント情報取得
  - `common-batch DB`: scenario_schedulesテーブルから最終実行情報取得
  - `sysadmin DB`: 
    - scenario_status_restricted_accountsテーブルから制限情報取得
    - sys_administratorsテーブルから停止実行者情報取得

### 3-4. Service
- **リポジトリ名/ファイルパス**: `zelda-sysadmin4th/app/services/deliveries/stop_reason_formatter_service.rb`
- **ビジネスロジック**
  - 停止理由コードを日本語ラベルに変換
  - エラーコードからエラーメッセージを生成
- **データベース操作**
  - なし（メモリ上でのデータ変換のみ）

### 3-5. Model
- **リポジトリ名/ファイルパス**: `zelda-action4th/app/models/stopped_scenario.rb`
- **処理内容**
  - 新規テーブル`stopped_scenarios`のモデル定義
  ```ruby
  module Action4th
    class StoppedScenario < ApplicationRecord
      # ステータス定数
      STATUS_MANUAL = 'manual'      # 手動停止
      STATUS_ERROR = 'error'        # エラー停止
      STATUS_EXPIRED = 'expired'    # 期間終了
      STATUS_OTHER = 'other'        # その他
      
      # アソシエーション
      belongs_to :account, class_name: 'Auth4th::Account'
      belongs_to :stopped_by_administrator, 
                 class_name: 'Admin4th::SysAdministrator',
                 foreign_key: :stopped_by,
                 optional: true
      
      # バリデーション
      validates :account_id, presence: true
      validates :scenario_id, presence: true
      validates :scenario_name, presence: true, length: { maximum: 255 }
      validates :status, inclusion: { in: [STATUS_MANUAL, STATUS_ERROR, STATUS_EXPIRED, STATUS_OTHER] }
      
      # スコープ
      scope :manually_stopped, -> { where(status: STATUS_MANUAL) }
      scope :error_stopped, -> { where(status: STATUS_ERROR) }
      scope :recently_stopped, -> { order(stopped_at: :desc) }
      
      # ステータスラベルを取得
      def status_label
        case status
        when STATUS_MANUAL then '手動停止'
        when STATUS_ERROR then 'エラー停止'
        when STATUS_EXPIRED then '期間終了'
        when STATUS_OTHER then 'その他'
        end
      end
    end
  end
  ```

### 3-6. Viewオブジェクト
- **リポジトリ名/ファイルパス**: `zelda-sysadmin4th/app/views/deliveries/list_stopped_view.rb`
- **処理内容**
  - レスポンスJSONの整形
  - 日付フォーマットの統一（ISO 8601形式）
  - 停止実行者情報の整形（IDと名前のみ返却）
  - ステータスラベルの付与

## 4. 考慮事項

### 4-1. パフォーマンス

- **チェック内容**  
  - 要求されるパフォーマンスは満たせているか？  
  - 大量のリソース（履歴テーブルなど）が無制限に増えることはないか？  
  - 扱うリソースが多い場合、追加読込の対応が入っているか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  - 停止中の配信は蓄積される可能性があるため、ページネーションを実装（1ページ最大100件）
  - 最終実行情報の取得は一括で行い、N+1問題を回避
  - インデックスを適切に設定（account_id, scenario_name, status, stopped_at）
  - 古い停止配信（2年以上前）は定期的にアーカイブする仕組みを検討
  - ソートやフィルタリングはDBレベルで実行し、アプリケーション側での処理を最小化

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
  - 停止理由に含まれる可能性のある機密情報（エラー詳細等）は適切にマスキング
  - 停止実行者情報は管理者のIDと名前のみを返却し、メールアドレス等の個人情報は含めない