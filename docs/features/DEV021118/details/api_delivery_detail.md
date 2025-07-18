# 【詳細設計書】配信設定詳細取得API

## 1. 処理概要
指定された配信設定の詳細情報を取得するAPI。
配信設定の基本情報、実行履歴、関連するタスク情報、エラー情報などを統合して返却する。
運用中・停止中を問わず、すべての配信設定の詳細を取得可能。

## 2. IF設計
### 2-1. リクエスト
- **HTTPメソッド**: `GET`
- **エンドポイント**: `/ajax/deliveries/:delivery_type/:id`
- **パスパラメータ**
  - `delivery_type`: 配信タイプ（`scheduled`, `unscheduled`, `stopped`）
  - `id`: 配信設定ID（各テーブルのプライマリキー）
- **クエリパラメータ**
  - `include_history`: 実行履歴を含めるか（`true`, `false`）（デフォルト: `true`）
  - `history_limit`: 取得する履歴の件数（デフォルト: 10、最大: 50）

### 2-2. レスポンス
- 成功時
  ```json
  {
    "delivery": {
      "id": 2001,
      "delivery_type": "scheduled",
      "account": {
        "id": 1001,
        "name": "株式会社サンプル",
        "status": "active"
      },
      "scenario": {
        "id": 3001,
        "name": "新規会員向けウェルカムメール",
        "type": "mail",
        "description": "会員登録後3日以内に送信するウェルカムメール"
      },
      "schedule": {
        "type": "recurring",
        "frequency": "daily",
        "time": "10:00",
        "timezone": "Asia/Tokyo",
        "next_execution": "2024-01-21T10:00:00+09:00"
      },
      "status": {
        "current": "running",
        "is_changeable": true,
        "restriction_reason": null
      },
      "tasks": {
        "parent": {
          "id": 4001,
          "type": "mail_delivery",
          "scheduled_time": "2024-01-21T10:00:00+09:00"
        },
        "children": [
          {
            "id": 4002,
            "type": "segment_extraction",
            "scheduled_time": "2024-01-21T09:50:00+09:00"
          },
          {
            "id": 4003,
            "type": "mail_content_generation",
            "scheduled_time": "2024-01-21T09:55:00+09:00"
          }
        ]
      },
      "execution_history": [
        {
          "id": 5001,
          "executed_at": "2024-01-20T10:00:00+09:00",
          "status": "completed",
          "duration_seconds": 145,
          "target_count": 1523,
          "success_count": 1520,
          "error_count": 3,
          "error_details": null
        },
        {
          "id": 5002,
          "executed_at": "2024-01-19T10:00:00+09:00",
          "status": "failed",
          "duration_seconds": 23,
          "target_count": 0,
          "success_count": 0,
          "error_count": 0,
          "error_details": {
            "code": "SEGMENT_ERROR",
            "message": "セグメント抽出エラー: データソース接続失敗"
          }
        }
      ],
      "metadata": {
        "created_at": "2024-01-01T09:00:00+09:00",
        "created_by": {
          "id": 201,
          "name": "管理者A"
        },
        "updated_at": "2024-01-15T14:30:00+09:00",
        "updated_by": {
          "id": 202,
          "name": "管理者B"
        }
      }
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
  - 配信設定が存在しない場合
    - HTTPステータスコード: 404
    - レスポンスボディ
    ```json
    {
      "code": "SYSADM_DELIVERY_001",
      "message": "指定された配信設定が見つかりません"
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

    def show
      result = Deliveries::GetDetail.call(
        delivery_type: params[:delivery_type],
        delivery_id: params[:id],
        options: detail_params,
        administrator: current_administrator
      )
      
      if result.success?
        render json: result.view_object, status: :ok
      else
        case result.error_type
        when :not_found
          render_error(result.error, status: :not_found)
        else
          render_error(result.error)
        end
      end
    end

    private

    def detail_params
      params.permit(:include_history, :history_limit)
    end
  end
  ```

### 3-2. Formオブジェクト
- **リポジトリ名/ファイルパス**: `zelda-sysadmin4th/app/forms/deliveries/get_detail_form.rb`
- **バリデーション**
  - `delivery_type`: 許可された配信タイプのみ（`scheduled`, `unscheduled`, `stopped`）
  - `delivery_id`: 正の整数
  - `include_history`: boolean値
  - `history_limit`: 1以上50以下の整数
- **追加処理**
  - デフォルト値の設定
  - パラメータの型変換

### 3-3. UseCase
- **リポジトリ名/ファイルパス**: `zelda-sysadmin4th/app/usecases/deliveries/get_detail.rb`
- **ビジネスロジック**
  ```ruby
  module Deliveries
    class GetDetail < BaseUsecase
      def call
        # 1. パラメータのバリデーション
        form = GetDetailForm.new(
          delivery_type: delivery_type,
          delivery_id: delivery_id,
          include_history: options[:include_history],
          history_limit: options[:history_limit]
        )
        return failure(form.errors) unless form.valid?
        
        # 2. 配信設定の基本情報を取得
        delivery = fetch_delivery(form)
        return failure_not_found unless delivery
        
        # 3. アカウント情報の取得
        account = fetch_account_info(delivery.account_id)
        
        # 4. シナリオ情報の取得
        scenario = fetch_scenario_info(delivery)
        
        # 5. スケジュール情報の取得（該当する場合）
        schedule = fetch_schedule_info(delivery) if form.delivery_type == 'scheduled'
        
        # 6. タスク情報の取得
        tasks = fetch_task_info(delivery)
        
        # 7. 実行履歴の取得（オプション）
        history = fetch_execution_history(delivery, form) if form.include_history
        
        # 8. ステータス変更制限情報の確認
        status_info = build_status_info(delivery)
        
        # 9. メタデータ（作成者・更新者情報）の取得
        metadata = fetch_metadata(delivery)
        
        # 10. ViewObjectの生成
        view_object = DeliveryDetailView.new(
          delivery: delivery,
          account: account,
          scenario: scenario,
          schedule: schedule,
          tasks: tasks,
          history: history,
          status_info: status_info,
          metadata: metadata
        )
        
        success(view_object)
      end
      
      private
      
      def fetch_delivery(form)
        case form.delivery_type
        when 'scheduled'
          CommonBatch::ScenarioSchedule.find_by(id: form.delivery_id)
        when 'unscheduled'
          Action4th::UnscheduledScenario.find_by(id: form.delivery_id)
        when 'stopped'
          Action4th::StoppedScenario.find_by(id: form.delivery_id)
        end
      end
      
      def fetch_execution_history(delivery, form)
        CommonBatch::ScenarioScheduleBk
          .where(scenario_id: delivery.scenario_id)
          .where(status: [
            CommonBatch::ScenarioSchedule::STATUS_COMPLETED,
            CommonBatch::ScenarioSchedule::STATUS_FAILED
          ])
          .order(finished_at: :desc)
          .limit(form.history_limit)
          .map { |record| build_history_item(record) }
      end
      
      def build_history_item(record)
        {
          id: record.id,
          executed_at: record.scheduled_time,
          status: record.status == CommonBatch::ScenarioSchedule::STATUS_COMPLETED ? 'completed' : 'failed',
          duration_seconds: calculate_duration(record),
          target_count: record.target_count,
          success_count: record.success_count,
          error_count: record.error_count,
          error_details: parse_error_details(record.error_message)
        }
      end
    end
  end
  ```
- **データベース操作**
  - `common-batch DB`: 
    - scenario_schedulesテーブルから配信設定取得
    - scenario_schedule_bksテーブルから実行履歴取得
  - `action DB`: 
    - unscheduled_scenariosテーブルから未設定配信取得
    - stopped_scenariosテーブルから停止中配信取得
    - scenariosテーブルからシナリオ情報取得
  - `auth DB`: accountsテーブルからアカウント情報取得
  - `sysadmin DB`: 
    - scenario_status_restricted_accountsテーブルから制限情報取得
    - sys_administratorsテーブルから作成者・更新者情報取得

### 3-4. Service
- **リポジトリ名/ファイルパス**: `zelda-sysadmin4th/app/services/deliveries/scenario_info_service.rb`
- **ビジネスロジック**
  - シナリオIDからシナリオの詳細情報を取得
  - 配信タイプ別の追加情報を付与
- **データベース操作**
  - action DBのscenariosテーブルからシナリオ情報を取得

### 3-5. Model
なし（既存のモデルを使用）

### 3-6. Viewオブジェクト
- **リポジトリ名/ファイルパス**: `zelda-sysadmin4th/app/views/deliveries/delivery_detail_view.rb`
- **処理内容**
  - レスポンスJSONの整形
  - 日付フォーマットの統一（ISO 8601形式）
  - 配信タイプ別の情報構造の統一
  - エラー情報の整形とマスキング

## 4. 考慮事項

### 4-1. パフォーマンス

- **チェック内容**  
  - 要求されるパフォーマンスは満たせているか？  
  - 大量のリソース（履歴テーブルなど）が無制限に増えることはないか？  
  - 扱うリソースが多い場合、追加読込の対応が入っているか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  - 実行履歴の取得は最大50件に制限し、デフォルトは10件とする
  - 複数のデータベースへのアクセスが必要だが、並列実行可能な箇所は並列化
  - 頻繁にアクセスされる配信設定の情報はキャッシュを検討
  - 各テーブルには適切なインデックスを設定（scenario_id, account_id）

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
  - エラー詳細に含まれる可能性のあるシステム内部情報は適切にマスキング
  - 配信内容の詳細（メール本文、個人情報等）は返却しない
  - 作成者・更新者情報は管理者のIDと名前のみを返却