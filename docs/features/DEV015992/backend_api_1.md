## 1. 処理概要
Push通知(FANSHIP)の配信を登録するAPIです。FANSHIPを使用したプッシュ通知の配信情報を作成し、配信準備を行います。このAPIはシナリオボードやテスト配信から呼び出され、配信レコードを作成して非同期バッチ処理にキューイングします。

## 2. IF設計
### 2-1. リクエスト
- **HTTPメソッド**: `POST`
- **エンドポイント**: `/api/v1/pushes_fanship/deliveries`
- **リクエストボディ**
  ```json
  {
    "account_id": 12345,
    "scenario_id": 456,
    "task_id": 789,
    "task_execution_id": 1234,
    "push_fanship_content_id": 567,
    "scenario_template_id": null,
    "scenario_type": "scenario",
    "immediate_delivery": true,
    "delivery_time": "2024-01-01T09:00:00Z",
    "target_count": 1000,
    "scenario_name": "新年キャンペーン",
    "content_name": "新年のご挨拶",
    "scenario_template_name": null
  }
  ```

### 2-2. レスポンス
- 成功時 (200 OK)
  ```json
  {
    "id": 12345,
    "push_fanship_client_id": 123,
    "scenario_id": 456,
    "task_id": 789,
    "task_execution_id": 1234,
    "push_fanship_content_id": 567,
    "scenario_template_id": null,
    "status": "delivering",
    "scenario_type": "scenario",
    "immediate_delivery": true,
    "delivery_time": "2024-01-01T09:00:00Z",
    "target_count": 1000,
    "tried_count": 0,
    "tried_customer_count": 0,
    "s3_path": null,
    "scenario_name": "新年キャンペーン",
    "content_name": "新年のご挨拶",
    "scenario_template_name": null,
    "fanship_draft_id": null,
    "created_at": "2024-01-01T08:00:00Z",
    "updated_at": "2024-01-01T08:00:00Z"
  }
  ```
- エラー発生時
  - 認証エラーの場合
    - エラーコード: 401
    - レスポンスボディ
    ```json
    {
      "error": "Unauthorized"
    }
    ```
  - バリデーションエラーの場合
    - エラーコード: 422
    - レスポンスボディ
    ```json
    {
      "error": "Validation failed",
      "details": {
        "account_id": ["は必須です"],
        "scenario_type": ["は必須です"],
        "delivery_time": ["は必須です"],
        "target_count": ["は必須です"]
      }
    }
    ```
  - PushFanshipクライアントが存在しない場合
    - エラーコード: 404
    - レスポンスボディ
    ```json
    {
      "error": "PushFanship client not found"
    }
    ```

## 3. モジュール設計

### 3-1. Controller
- リポジトリ名/ファイルパス: zelda-delivery4th/app/grapes/api/pushes_fanship/deliveries_api.rb
- 権限制御: 認証が必要（Api::Unauthorizableをinclude）
- 処理内容:
  - 必須パラメータ：account_id、task_execution_id、scenario_type、delivery_time、target_count
  - オプションパラメータ：scenario_id、task_id、content_idなど配信関連情報
  - scenario_typeは「push_fanship」「scenario」「customer_watch」「test」のいずれか
  - 受け取ったパラメータをFormオブジェクトに渡してバリデーション
  - CreateUsecaseを呼び出して配信レコードを作成
  - 成功時は作成された配信情報を返却、エラー時は422エラー

### 3-2. Formオブジェクト
- リポジトリ名/ファイルパス: zelda-delivery4th/push/app/forms/push_fanship/deliveries/create_form.rb
- バリデーション:
  - 必須項目：account_id、task_execution_id、scenario_type、delivery_time、target_count
  - scenario_typeは指定された4種類のみ許可
  - 即時配信でない場合、delivery_timeは現在時刻より未来である必要がある
- 追加処理: 
  - Virtus.modelによる属性の型変換
  - delivery_attributesメソッドで配信作成用のハッシュを返却

### 3-3. UseCase
- リポジトリ名/ファイルパス: zelda-delivery4th/push/app/usecases/push_fanship/deliveries/create_usecase.rb
- ビジネスロジック:
  1. フォームのバリデーションチェック
  2. 最新のPushFanshipクライアント情報を取得
  3. 契約状態の確認（未契約の場合はエラー）
  4. トランザクション内で配信レコードを作成
     - クライアントIDを設定
     - ステータスを「delivering」に設定
     - scenario_idとtask_idが両方0の場合はテスト配信として扱う
  5. 即時配信の場合はEnqueueUsecaseを呼び出してキューに追加
  6. 成功時は[:ok, delivery]、エラー時は[:validation_error, エラーメッセージ]を返却
- データベース操作:
  - PushFanship::Client.latestで最新クライアントを取得
  - PushFanship::Deliveryの新規作成と保存
  - 即時配信の場合はバッチタスクテーブルへの登録

### 3-4. Service
- リポジトリ名/ファイルパス: zelda-delivery4th/push/app/services/push_fanship/deliveries/store_delivery_service.rb
- ビジネスロジック:
  1. 配信用CSVファイルのS3パスを生成（アカウントID/配信IDの階層構造）
  2. 配信レコードのs3_pathとstatusを更新
  3. バッチタスクを作成
     - 即時配信は優先度100、予約配信は優先度50
     - ステータスは「waiting」で作成
- データベース操作:
  - deliveryレコードの更新（s3_path、status）
  - Batches::PushFanshipDeliveryTaskの作成

### 3-5. Model
- リポジトリ名/ファイルパス: zelda-delivery4th/push/app/models/push_fanship/delivery.rb
- 処理内容:
  - ステータス管理：delivering(0)、delivered(1)、failed(2)、canceled(254)
  - シナリオタイプ：push_fanship(0)、scenario(1)、customer_watch(2)、test(3)
  - アソシエーション：
    - belongs_to :client（PushFanshipクライアント）
    - has_many :delivery_results（配信結果）
  - スコープ：
    - deliverable: 配信可能な状態（deliveringまたはfailed）かつ配信時刻を過ぎたもの
    - by_account: アカウントIDでフィルタ
  - 主要メソッド：
    - test?: scenario_idとtask_idが両方0の場合true
    - can_deliver?: 配信可能状態かどうかを判定
    - complete!: 配信完了状態に更新

### 3-6. Viewオブジェクト
- リポジトリ名/ファイルパス: なし
- 処理内容: Grape APIがJSONを直接返却するため不要


## 4. 考慮事項

### 4-1. パフォーマンス

- **チェック内容**  
  - 要求されるパフォーマンスは満たせているか？  
  - 大量のリソース（履歴テーブルなど）が無制限に増えることはないか？  
  - 扱うリソースが多い場合、追加読込の対応が入っているか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  - 配信登録APIは同期処理で高速レスポンスを実現（目標: 100ms以内）
  - 実際の配信処理は非同期バッチで実行し、API応答性能への影響を排除
  - push_fanship_deliveriesテーブルに複合インデックスを設定：
    - index: [status, delivery_time] - 配信対象の効率的な抽出
    - index: [scenario_id] - シナリオベースの検索高速化
  - 配信履歴は90日で自動削除するバッチを別途実装予定

### 4-2. 権限

- **チェック内容**  
  - 必要な権限制御が行われているか？  
  - アプリ権限や個別権限の考慮が必要か？  
  - オプションアプリ未契約時の考慮がされているか？  
  - ネットワークタブで見えてはならない情報が見えていないか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  - Api::Unauthorizableによる基本認証チェック
  - PushFanship::Clientのis_contractedフラグで契約状態を確認
  - 未契約時は403 Forbiddenエラーを返却
  - アカウントIDによる配信情報の分離（他アカウントの情報にアクセス不可）
  - FANSHIPの認証情報（パスワード、auth_token）はAPIレスポンスに含めない