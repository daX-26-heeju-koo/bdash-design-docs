## 1. 処理概要
Push通知(FANSHIP)の配信をキャンセルするAPIです。まだ配信されていない予約配信や、配信中のタスクを停止します。一度キャンセルした配信は再開できません。

## 2. IF設計
### 2-1. リクエスト
- **HTTPメソッド**: `DELETE`
- **エンドポイント**: `/api/v1/pushes_fanship/deliveries/:id`
- **パスパラメータ**
  - `id`: 配信ID
- **リクエストボディ**
  なし

### 2-2. レスポンス
- 成功時 (200 OK)
  ```json
  {
    "status": "success",
    "message": "Delivery has been canceled",
    "delivery": {
      "id": 12345,
      "status": "canceled",
      "canceled_at": "2024-01-01T10:00:00Z"
    }
  }
  ```
- エラー発生時
  - 配信が見つからない場合
    - エラーコード: 404
    - レスポンスボディ
    ```json
    {
      "error": "Delivery not found"
    }
    ```
  - すでに配信完了している場合
    - エラーコード: 422
    - レスポンスボディ
    ```json
    {
      "error": "Cannot cancel completed delivery",
      "status": "delivered"
    }
    ```
  - すでにキャンセル済みの場合
    - エラーコード: 422
    - レスポンスボディ
    ```json
    {
      "error": "Delivery has already been canceled",
      "status": "canceled"
    }
    ```

## 3. モジュール設計

### 3-1. Controller
- リポジトリ名/ファイルパス: zelda-delivery4th/app/grapes/api/pushes_fanship/deliveries_api.rb
- 権限制御: 認証必須、配信の所有アカウント確認
- 処理内容:
  - パスパラメータから配信IDを取得
  - 配信レコードの存在確認（存在しない場合は404エラー）
  - アクセス権限の確認（現在のユーザーが配信のアカウントにアクセス可能か）
  - CancelUsecaseを呼び出してキャンセル処理を実行
  - 実行結果に応じたレスポンス返却：
    - 成功時：キャンセル完了メッセージと配信情報
    - 配信済み：422エラーで完了済み配信はキャンセル不可
    - キャンセル済み：422エラーでキャンセル済みメッセージ

### 3-2. Formオブジェクト
なし（パラメータが配信IDのみのため不要）

### 3-3. UseCase
- リポジトリ名/ファイルパス: zelda-delivery4th/push/app/usecases/push_fanship/deliveries/cancel_usecase.rb
- ビジネスロジック:
  1. キャンセル可能状態のチェック
     - deliveringまたはfailed状態の場合のみキャンセル可能
     - 配信済みやキャンセル済みの場合はエラー返却
  2. トランザクション内での処理
     - 配信タスクのキャンセル
       - waitingまたはprocessing状態のタスクをcanceledに更新
       - Redisキューから該当タスクを削除（全優先度キューを検索）
     - FANSHIP APIへのキャンセルリクエスト
       - fanship_draft_idが存在する場合はFANSHIP側でもキャンセル
       - 失敗しても内部的にはキャンセル扱いとする
     - 配信ステータスの更新
       - statusをcanceledに更新
       - キャンセル時刻と実行者を記録
     - キャンセル履歴の作成
       - 監査証跡として履歴テーブルに記録
       - キャンセル前の状態や配信数を保存
  3. エラーハンドリング
     - エラー発生時はログ出力とエラーステータス返却
- データベース操作:
  - PushFanship::Deliveryのステータス更新
  - Batches::PushFanshipDeliveryTaskのキャンセル処理
  - PushFanship::DeliveryHistoryの作成

### 3-4. Service
なし（UseCaseで処理を完結）

### 3-5. Model
- リポジトリ名/ファイルパス: zelda-delivery4th/push/app/models/push_fanship/delivery_history.rb（新規）
- 処理内容:
  - アクション管理：created(0)、updated(1)、delivered(2)、canceled(3)、failed(4)
  - アソシエーション：belongs_to :delivery（配信情報）
  - バリデーション：
    - push_fanship_delivery_id、action、performed_by、performed_atが必須
  - JSONカラム（details）で追加情報を保存：
    - previous_status: 変更前のステータス
    - target_count: ターゲット数
    - tried_count: 試行数
    - error_message: エラーメッセージ
  - スコープ：
    - recent: 最新順に並び替え
    - by_user: ユーザーIDでフィルタ
    - cancellations: キャンセルアクションのみ抽出

### 3-6. Viewオブジェクト
なし（JSONレスポンスを直接返却）

## 4. 考慮事項

### 4-1. パフォーマンス

- **チェック内容**  
  - 要求されるパフォーマンスは満たせているか？  
  - 大量のリソース（履歴テーブルなど）が無制限に増えることはないか？  
  - 扱うリソースが多い場合、追加読込の対応が入っているか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  - キャンセル処理は即座に完了する必要があるため、同期処理として実装
  - Redisキューからの削除は効率的なzrem操作を使用
  - FANSHIP APIへのキャンセルリクエストは非同期化を検討（失敗してもキャンセル扱い）
  - 履歴テーブルは定期的にアーカイブ（1年以上前のデータ）

### 4-2. 権限

- **チェック内容**  
  - 必要な権限制御が行われているか？  
  - アプリ権限や個別権限の考慮が必要か？  
  - オプションアプリ未契約時の考慮がされているか？  
  - ネットワークタブで見えてはならない情報が見えていないか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  - 配信の所有アカウント確認により、他アカウントの配信キャンセルを防止
  - キャンセル実行者の記録により、監査証跡を確保
  - 配信完了後のキャンセルは不可とし、データの整合性を保持
  - レスポンスには最小限の情報のみ含め、顧客情報は含めない