# 【詳細設計書】配信設定一覧取得API（運用中・未設定）

## 1. 処理概要
全アカウントの運用中かつスケジュール未設定（即時配信・イベント配信）の配信設定一覧を取得するAPI。
即時配信やイベントトリガー配信など、特定の配信タイミングが設定されていない配信を管理する。
ページネーション、ソート、フィルタリング機能を提供する。

## 2. IF設計
### 2-1. リクエスト
- **HTTPメソッド**: `GET`
- **エンドポイント**: `/ajax/deliveries/running/unscheduled`
- **クエリパラメータ**
  - `page`: ページ番号（デフォルト: 1）
  - `per_page`: 1ページあたりのレコード数（デフォルト: 50、最大: 100）
  - `sort_by`: ソート対象カラム（`account_id`, `account_name`, `updated_at`）（デフォルト: `updated_at`）
  - `sort_order`: ソート順（`asc`, `desc`）（デフォルト: `desc`）
  - `filters[account_id]`: アカウントIDフィルタ（カンマ区切りで複数指定可）
  - `filters[account_name]`: アカウント名フィルタ（部分一致）
  - `filters[app_name]`: アプリ名フィルタ（部分一致）
  - `filters[scenario_name]`: 配信名フィルタ（部分一致）
  - `filters[scenario_type]`: 配信タイプフィルタ（`immediate`, `event`）

### 2-2. レスポンス
- 成功時
  ```json
  {
    "deliveries": [
      {
        "id": 1,
        "account_id": 1001,
        "account_name": "株式会社サンプル",
        "app_name": "マーケティングオートメーション",
        "scenario_name": "カート放棄フォローメール",
        "scenario_type": "event",
        "trigger_type": "cart_abandonment",
        "status": "running",
        "is_status_change_restricted": false,
        "created_at": "2024-01-15T14:30:00+09:00",
        "updated_at": "2024-01-18T09:45:00+09:00",
        "updated_by": {
          "id": 101,
          "name": "管理者太郎"
        }
      },
      {
        "id": 2,
        "account_id": 1002,
        "account_name": "テスト株式会社",
        "app_name": "マーケティングオートメーション",
        "scenario_name": "緊急告知メール",
        "scenario_type": "immediate",
        "trigger_type": null,
        "status": "running",
        "is_status_change_restricted": false,
        "created_at": "2024-01-18T11:00:00+09:00",
        "updated_at": "2024-01-18T11:00:00+09:00",
        "updated_by": {
          "id": 102,
          "name": "運用担当花子"
        }
      }
    ],
    "pagination": {
      "current_page": 1,
      "total_pages": 5,
      "total_count": 234,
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
        "filters[scenario_type]": ["許可されていない配信タイプです"]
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

    def unscheduled
      result = Deliveries::ListRunningUnscheduled.call(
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
        filters: [:account_id, :account_name, :app_name, :scenario_name, :scenario_type]
      )
    end
  end
  ```

### 3-2. Formオブジェクト
- **リポジトリ名/ファイルパス**: `zelda-sysadmin4th/app/forms/deliveries/list_running_unscheduled_form.rb`
- **バリデーション**
  - `page`: 1以上の整数
  - `per_page`: 1以上100以下の整数
  - `sort_by`: 許可されたカラム名のみ
  - `sort_order`: `asc`または`desc`
  - `filters[scenario_type]`: `immediate`または`event`のみ
- **追加処理**
  - デフォルト値の設定
  - フィルタパラメータの正規化

### 3-3. UseCase
- **リポジトリ名/ファイルパス**: `zelda-sysadmin4th/app/usecases/deliveries/list_running_unscheduled.rb`
- **ビジネスロジック**
  ```ruby
  module Deliveries
    class ListRunningUnscheduled < BaseUsecase
      def call
        # 1. パラメータのバリデーション
        form = ListRunningUnscheduledForm.new(form_params)
        return failure(form.errors) unless form.valid?
        
        # 2. action DBから未設定配信を取得
        deliveries = fetch_unscheduled_deliveries(form)
        
        # 3. アカウント情報の結合
        enrich_with_account_info(deliveries)
        
        # 4. 管理者情報の結合
        enrich_with_administrator_info(deliveries)
        
        # 5. ステータス変更制限情報の付与
        apply_status_restrictions(deliveries)
        
        # 6. ViewObjectの生成
        view_object = ListRunningUnscheduledView.new(
          deliveries: deliveries,
          pagination: build_pagination(form)
        )
        
        success(view_object)
      end
      
      private
      
      def fetch_unscheduled_deliveries(form)
        scope = Action4th::UnscheduledScenario.all
        
        # フィルタリング
        scope = apply_filters(scope, form)
        
        # ソート
        scope = apply_sorting(scope, form)
        
        # ページネーション
        scope.page(form.page).per(form.per_page)
      end
      
      def apply_filters(scope, form)
        filters = form.filters
        
        scope = scope.where(account_id: filters[:account_id]) if filters[:account_id].present?
        scope = scope.joins(:account).where('accounts.name LIKE ?', "%#{filters[:account_name]}%") if filters[:account_name].present?
        scope = scope.where('scenario_name LIKE ?', "%#{filters[:scenario_name]}%") if filters[:scenario_name].present?
        
        # scenario_typeでのフィルタリング（即時配信 or イベント配信）
        if filters[:scenario_type].present?
          case filters[:scenario_type]
          when 'immediate'
            scope = scope.where(trigger_type: nil)
          when 'event'
            scope = scope.where.not(trigger_type: nil)
          end
        end
        
        scope
      end
    end
  end
  ```
- **データベース操作**
  - `action DB`: unscheduled_scenariosテーブルから未設定配信取得
  - `auth DB`: accountsテーブルからアカウント情報取得
  - `sysadmin DB`: 
    - scenario_status_restricted_accountsテーブルから制限情報取得
    - sys_administratorsテーブルから更新者情報取得

### 3-4. Service
- **リポジトリ名/ファイルパス**: `zelda-sysadmin4th/app/services/deliveries/administrator_enrichment_service.rb`
- **ビジネスロジック**
  - 更新者IDから管理者情報を一括取得
  - 退職した管理者の場合は「（退職済み）」を付与
- **データベース操作**
  - sysadmin DBのsys_administratorsテーブルから管理者情報を取得

### 3-5. Model
- **リポジトリ名/ファイルパス**: `zelda-action4th/app/models/unscheduled_scenario.rb`
- **処理内容**
  - 新規テーブル`unscheduled_scenarios`のモデル定義
  ```ruby
  module Action4th
    class UnscheduledScenario < ApplicationRecord
      # アソシエーション
      belongs_to :account, class_name: 'Auth4th::Account'
      belongs_to :updated_by_administrator, 
                 class_name: 'Admin4th::SysAdministrator',
                 foreign_key: :updated_by
      
      # バリデーション
      validates :account_id, presence: true
      validates :scenario_name, presence: true, length: { maximum: 255 }
      
      # スコープ
      scope :immediate, -> { where(trigger_type: nil) }
      scope :event_triggered, -> { where.not(trigger_type: nil) }
      
      # 配信タイプを判定
      def scenario_type
        trigger_type.present? ? 'event' : 'immediate'
      end
    end
  end
  ```

### 3-6. Viewオブジェクト
- **リポジトリ名/ファイルパス**: `zelda-sysadmin4th/app/views/deliveries/list_running_unscheduled_view.rb`
- **処理内容**
  - レスポンスJSONの整形
  - 日付フォーマットの統一（ISO 8601形式）
  - 管理者情報の整形（IDと名前のみ返却）

## 4. 考慮事項

### 4-1. パフォーマンス

- **チェック内容**  
  - 要求されるパフォーマンスは満たせているか？  
  - 大量のリソース（履歴テーブルなど）が無制限に増えることはないか？  
  - 扱うリソースが多い場合、追加読込の対応が入っているか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  - 即時配信・イベント配信は継続的に追加される可能性があるため、ページネーションを実装（1ページ最大100件）
  - JOINを使用する箇所は最小限に抑え、必要な情報は別途取得してメモリ上で結合
  - インデックスを適切に設定（account_id, scenario_name, updated_at）
  - アカウント情報と管理者情報の取得はそれぞれ一括で行い、N+1問題を回避
  - 古いレコードは定期的にアーカイブすることを想定（将来的な実装）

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
  - 配信内容の詳細（メール本文、セグメント条件等）は返却しない
  - 更新者情報は管理者のIDと名前のみを返却し、メールアドレス等の個人情報は含めない