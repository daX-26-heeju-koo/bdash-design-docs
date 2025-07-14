## 1. 処理概要
Push通知(FANSHIP)の配信を実行するAPIです。作成済みの配信レコードに対して、実際の配信処理をトリガーします。このAPIは手動での即時配信実行や、配信の再実行時に使用されます。

## 2. IF設計
### 2-1. リクエスト
- **HTTPメソッド**: `PUT`
- **エンドポイント**: `/api/v1/pushes_fanship/deliveries/:id/deliver`
- **パスパラメータ**
  - `id`: 配信ID
- **リクエストボディ**
  ```json
  {
    "force": false  // 強制実行フラグ（オプション）
  }
  ```

### 2-2. レスポンス
- 成功時 (200 OK)
  ```json
  {
    "status": "success",
    "message": "Delivery has been queued for processing",
    "delivery": {
      "id": 12345,
      "status": "delivering",
      "delivery_time": "2024-01-01T09:00:00Z",
      "target_count": 1000,
      "tried_count": 0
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
  - すでに配信済みの場合
    - エラーコード: 422
    - レスポンスボディ
    ```json
    {
      "error": "Delivery has already been completed",
      "status": "delivered"
    }
    ```
  - 配信がキャンセル済みの場合
    - エラーコード: 422
    - レスポンスボディ
    ```json
    {
      "error": "Delivery has been canceled",
      "status": "canceled"
    }
    ```

## 3. モジュール設計

### 3-1. Controller
- リポジトリ名/ファイルパス: zelda-delivery4th/app/grapes/api/pushes_fanship/deliveries_api.rb
- 権限制御: 認証必須、配信の所有アカウント確認
- 処理内容:
  - パスパラメータから配信IDを取得
  - オプションでforce（強制実行）フラグを受け取る
  - 配信レコードの存在確認（存在しない場合は404エラー）
  - アクセス権限の確認（現在のユーザーが配信のアカウントにアクセス可能か）
  - DeliverUsecaseを呼び出して配信実行をトリガー
  - 実行結果に応じたレスポンス返却：
    - 成功時：配信がキューに追加された旨のメッセージ
    - 配信済み：422エラーで配信済みメッセージ
    - キャンセル済み：422エラーでキャンセル済みメッセージ

### 3-2. Formオブジェクト
なし（シンプルなパラメータのため不要）

### 3-3. UseCase
- リポジトリ名/ファイルパス: zelda-delivery4th/push/app/usecases/push_fanship/deliveries/deliver_usecase.rb
- ビジネスロジック:
  1. 配信可能状態のチェック
     - 通常：deliveringまたはfailed状態の場合のみ実行可能
     - 強制実行（force=true）：failed状態からの再実行を許可
     - 配信済みやキャンセル済みの場合はエラー返却
  2. トランザクション内での処理
     - 既存の待機中タスクがあれば再利用、なければ新規作成
     - タスクの優先度は100（手動実行は高優先度）
     - EnqueueServiceを使用してRedisキューに追加
     - 配信ステータスを「delivering」に更新
     - 配信時刻を現在時刻に設定
  3. エラーハンドリング
     - エラー発生時はログ出力とエラーステータス返却
- データベース操作:
  - PushFanship::Deliveryのステータスと配信時刻の更新
  - Batches::PushFanshipDeliveryTaskの検索と作成

### 3-4. Service
- リポジトリ名/ファイルパス: zelda-delivery4th/push/app/services/push_fanship/deliveries/enqueue_service.rb
- ビジネスロジック:
  1. Redisキューへのタスク追加
     - 優先度別のキューを使用（キー: push_fanship:delivery:queue:{priority}）
     - タスクデータをJSON形式で保存（task_id、delivery_id、account_id、priority、enqueued_at）
     - Sorted Set（ZADD）を使用して優先度順に管理
  2. ワーカープロセスへの通知
     - Redis Pub/Subを使用してワーカーに新規タスクを通知
     - チャンネル: push_fanship:delivery:notify
  3. エラーハンドリング
     - エラー時はログ出力後、例外を再スロー
- データベース操作: なし（Redisのみ使用）

### 3-5. Model
- リポジトリ名/ファイルパス: 既存のPushFanship::Deliveryモデルを使用
- 処理内容: 配信実行に関する追加メソッド
  - can_execute?: 配信実行可能な状態（deliveringまたはfailed）かを判定
  - execution_time_passed?: 配信予定時刻を過ぎているかを判定
  - retry_limit_exceeded?: 失敗した配信結果が3回以上あるかを確認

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
  - 配信実行APIは非同期処理のトリガーのみで高速レスポンス（目標: 50ms以内）
  - Redisを使用した優先度付きキューで効率的なタスク管理
  - 同一配信の重複実行を防ぐため、既存タスクの再利用を実装
  - 大量配信時も実際の処理はバッチで行うため、API性能への影響なし

### 4-2. 権限

- **チェック内容**  
  - 必要な権限制御が行われているか？  
  - アプリ権限や個別権限の考慮が必要か？  
  - オプションアプリ未契約時の考慮がされているか？  
  - ネットワークタブで見えてはならない情報が見えていないか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  - 配信の所有アカウント確認により、他アカウントの配信実行を防止
  - Push通知(FANSHIP)の利用権限を配信作成時に確認済み
  - 強制実行（force）オプションは管理者権限が必要（別途実装）
  - レスポンスには最小限の情報のみ含め、詳細な顧客情報は含めない