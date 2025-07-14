## 1. 処理概要
Push通知(FANSHIP)の配信を実行するバッチ処理です。配信予定時刻に達した配信タスクを取得し、kirby-superdx4thで生成された配信リストを使用してFANSHIP APIに配信リクエストを送信します。大量配信に対応するため、並列処理制限とレート制限を実装しています。

## 2. バッチ処理詳細設計

- **起動形式**: トリガー起動（daemon化）

### 2-1. 定刻起動の場合は以下を記載
- **起動タイミング**  
N/A（daemonプロセスとして常時起動）

### 2-2. トリガー起動の場合は以下を記載
- **キューの管理方法**  
  - push_fanship_delivery_tasksテーブルでタスクを管理
  - statusカラムで処理状態を管理（waiting: 0, processing: 1, completed: 2, failed: 3）
  - priorityカラムで優先度制御（即時配信: 100、予約配信: 50）

- **キューに含まれる情報**  
  ```ruby
  {
    account_id: Integer,          # アカウントID
    delivery_id: Integer,         # 配信ID
    status: Integer,              # タスクステータス
    priority: Integer,            # 優先度
    retry_count: Integer,         # リトライ回数
    error_message: String,        # エラーメッセージ
    started_at: DateTime,         # 処理開始時刻
    completed_at: DateTime        # 処理完了時刻
  }
  ```

- **排他制御のロジック**  
  - アカウント単位でのロック制御（同一アカウントのAPI実行は同時に1件のみ）
  - Redisを使用した分散ロック実装
  - ロックキー: `<env>-Push-Fanship-Result-Inquiry-<account_id>`
  - ロック有効期限: 5分（処理が長引いた場合の自動解放）

- **レート制限のロジック**  
  - アカウント×API単位での分間制御（分間1000件）
  - Redisを使用した分散ロック実装
  - レート制限カウンターキー: `<env>s-Push-Fanship-Result-Inquiry-Rate-Limit-<account_id>-<api_type>`

- **並列化の有無（並列化させる場合は、並列化の方針まで）**  
  - 並列化あり
  - 最大並列数: 10スレッド
  - アカウントごとに1配信のみ同時実行
  - 異なるアカウントの配信は並列実行可能

## 3. モジュール設計

### 3-1. rake
- リポジトリ名/ファイルパス: zelda-delivery4th/lib/tasks/deliveries/daemons/delivery.rake
- 処理内容:
  - deliveries:daemons:deliveryタスクを定義
  - PushFanship配信デーモンを起動
  - DeliveryDaemonクラスのrunメソッドを実行して常駐プロセスとして稼働

### 3-2. UseCase
- リポジトリ名/ファイルパス: zelda-delivery4th/app/usecases/batches/launch_process/push_fanship/delivery_usecase.rb
- ビジネスロジック:
  1. 配信可能タスクの取得
     - ステータスがwaitingまたはfailed
     - リトライ回数が3回未満
     - 優先度降順、作成日時昇順でソート
     - 最大100件まで取得
  2. 並列処理の実装
     - スレッドプールを使用（最小1、最大10スレッド）
     - キューサイズは最大100
     - 各タスクを並列で処理
  3. 配信タスクの処理
     - Redisを使用したアカウント単位の分散ロック
     - ロックキー: `<env>-Push-Fanship-Result-Inquiry-<account_id>`
     - ロック有効期限: 5分
     - タスクステータスをprocessingに更新
     - DeliverUsecaseを呼び出して実際の配信処理
     - 成功時はcompleted、失敗時はfailedに更新
  4. エラーハンドリング
     - リトライ回数をインクリメント
     - エラーメッセージを保存
     - RailsロガーとSentryにエラー通知
- データベース操作:
  - Batches::PushFanshipDeliveryTaskの取得と更新
  - PushFanship::Deliveryの取得
  - トランザクション内での状態更新

- リポジトリ名/ファイルパス: push/app/usecases/push_fanship/deliveries/deliver_usecase.rb
- ビジネスロジック:
  1. 配信処理
     - DeliverServiceを呼び出して実際の配信処理
     - タスクのステータスにsuccessをセット
     - テスト送信でない場合
       - クエリタグのセット
       - Snowflakeにtried登録
       - Snowflakeにdelivereis登録
       - PushFanship::ReportServiceを呼び出して、レポート作成
     - PushFanship::Deliveryのステータスをdeliveredに更新
     - タスクのfinished_atを更新
  4. エラーハンドリング
     - RailsロガーとSentryにエラー通知
     - タスクのエラーメッセージにエラーメッセージをセット
     - タスクのステータスにabendをセット
     - PushFanship::Deliveryのステータスをfailedに更新
- データベース操作:
  - Batches::PushFanshipDeliveryTaskの取得と更新
  - PushFanship::Deliveryの取得
  - トランザクション内での状態更新

### 3-3. Service
- リポジトリ名/ファイルパス: zelda-delivery4th/push/app/services/push_fanship/deliveries/deliver_service.rb
- ビジネスロジック:
  1. 配信リストの取得
     - S3から配信対象者のCSVファイルを取得
     - CSVパースしてヘッダー付きで読み込み
  2. FANSHIP APIクライアントの初期化
     - 認証情報（user_id、復号化したパスワード、auth_token）を設定
     - AuthenticatedGatewayを使用して認証済みクライアントを作成
  3. 配信パラメータの構築
     - draft_id: FANSHIP下書きID
     - type: 配信種別
     - platform: 配信対象のプラットフォーム
     - customer_id: 顧客ID
  4. APIレート制限付き配信実行
     - ApiRateLimitableモジュールをinclude
     - with_rate_limitブロック内でAPI呼び出し
     - deliver_specified_draftで下書き配信を実行
  5. 配信結果の保存
     - DeliveryResultに結果を保存
     - 成功時はdelivery.complete!で完了ステータスに更新
     - 失敗時はfailedステータスとエラーメッセージを保存
- データベース操作:
  - 配信結果の保存（DeliveryResultテーブル）
  - 配信ステータスの更新

### 3-4. Model
- リポジトリ名/ファイルパス: zelda-delivery4th/app/models/batches/push_fanship_delivery_task.rb
- 処理内容:
  - ステータス管理：waiting(0)、processing(1)、completed(2)、failed(3)
  - アソシエーション：belongs_to :delivery（配信情報）
  - スコープ：
    - processable: 処理可能なタスク（waitingまたはfailedかつリトライ回数3回未満）
    - high_priority: 優先度降順でソート
  - バリデーション：
    - account_id、delivery_id、priorityが必須
    - retry_countは0以上の数値
  - デフォルト値：
    - status: waiting
    - priority: 50
    - retry_count: 0
  - 主要メソッド：
    - can_retry?: リトライ可能か判定（failedかつリトライ回数3回未満）
    - mark_as_processing!: 処理中ステータスに更新
    - mark_as_completed!: 完了ステータスに更新
    - mark_as_failed!: 失敗ステータスに更新しリトライ回数をインクリメント

## 4. 考慮事項

### 4-1. パフォーマンス

- **チェック内容**  
  - 要求されるパフォーマンスは満たせているか？  
  - 大量のリソース（履歴テーブルなど）が無制限に増えることはないか  
  - 扱うリソースの数が多い場合、追加読込などの対応が入っているか

- **検討要否**  
  要

- **理由 / 対応内容**  
  - 並列処理により大量配信時のスループットを向上（目標: 10,000件/分）
  - S3からの配信リスト取得はストリーミング処理でメモリ効率を最適化
  - バッチタスクテーブルの定期クリーンアップ（30日以上前の完了タスクを削除）
  - APIレート制限により外部サービスへの負荷を適切に制御（100リクエスト/分）

### 4-2. 権限

- **チェック内容**  
  - 必要な権限制御が行われているか？  
  - アプリ権限、個別権限の考慮が必要か  
  - オプションアプリが未契約の場合の考慮は必要か  
  - ネットワークタブで見えては行けない情報が見えていないか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  - バッチ処理のため直接的な権限チェックは不要（配信作成時に実施済み）
  - S3アクセスはIAMロールによる権限制御
  - ログ出力時に個人情報をマスキング（user_id、電話番号など）
  - エラー通知にはアカウントIDのみ含め、詳細情報は含めない