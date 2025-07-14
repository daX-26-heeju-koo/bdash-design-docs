## 1. 処理概要
Push通知(FANSHIP)の配信結果を取得するバッチ処理です。FANSHIP APIから配信結果を定期的に問い合わせ、配信成功・失敗などの結果情報をデータベースに保存します。これにより、配信レポートの生成や配信失敗時の原因分析が可能になります。

## 2. バッチ処理詳細設計

- **起動形式**: 定刻起動

### 2-1. 定刻起動の場合は以下を記載
- **起動タイミング**  
  - 毎日13時に起動（cron: */4 * * * *）

### 2-2. トリガー起動の場合は以下を記載
N/A（定刻起動のため）

## 3. モジュール設計

### 3-1. rake
- リポジトリ名/ファイルパス: zelda-delivery4th/lib/tasks/push_fanships/results.rake
- 処理内容:
  - push_fanships:inquire_resultsタスクを定義
  - 結果取得対象の配信を抽出：
    - ステータスがdelivering
    - 作成日時が24時間以内かつ5分以上前
  - find_eachを使用してメモリ効率的に処理
  - 各配信に対してEnqueueUsecaseを呼び出し
  - エラー発生時はログ出力とSentry通知
  - 処理開始・完了ログを出力

### 3-2. UseCase
- リポジトリ名/ファイルパス: push/app/usecases/push_fanship/results/enqueue_usecase.rb
- ビジネスロジック:
  1. FANSHIPクライアントの存在チェック
     - クライアントが存在しない場合は処理をスキップ
  2. FANSHIPの初回配信日のチェック
     - 初回配信日が存在しない場合は処理をスキップ
  3. 結果取得対象の日付を取得
     - 引数に日付が渡されていたら、引数の日付とする
     - 前回の成功したタスクが存在していたら、その日~タスク実行日の前日までの日付
     - 前回の成功したタスクが存在していなければ、初回配信日~タスク実行日の前日の日付
  4. 3の日付の数だけ、PushFanshipDeliveryResultTaskの登録
     - account_id: 引数のアカウントID
     - push_fanship_client_id: 最新のクライアントID
     - target_date: 3で取得した日付
  6. エラーハンドリング
     - タスク登録に失敗した場合はロガーに出力
- データベース操作:
  - Batches::PushFanshipDeliveryResultTaskの作成

- リポジトリ名/ファイルパス: app/usecases/batches/launch_process/push_fanship/result_inquiry_usecase.rb
- ビジネスロジック:
  1. 結果取得可能タスクの取得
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
     - InquireUsecaseを呼び出して実際の配信処理
     - 成功時はcompleted、失敗時はfailedに更新
  4. エラーハンドリング
     - リトライ回数をインクリメント
     - エラーメッセージを保存
     - RailsロガーとSentryにエラー通知
- データベース操作:
  - Batches::PushFanshipDeliveryResultTaskの取得と更新

- リポジトリ名/ファイルパス: zelda-delivery4th/push/app/usecases/push_fanship/results/inquire_usecase.rb
- ビジネスロジック:
  1. 配信結果の取得
     - 引数のtaskから対象の日付を取得して、get_delivery_resultsで結果取得
     - responseに応じてtaskに値をセット
  2. S3に結果をアップロード
     - 1が成功した場合のみs3に結果をアップロード
  3. Snowflakeにタスク登録
     - PushFanship::Deliveries::StoreDeliveryResultServiceを読んでSnowflakeに登録
- データベース操作:
  - Batches::PushFanshipDeliveryResultTaskの更新

### 3-3. Service
- リポジトリ名/ファイルパス: push/app/services/push_fanship/deliveries/store_delivery_result_service.rb
- ビジネスロジック:
  1. クエリタグのセット
     - クエリ判別用のタグをセット
  2. Snowflakeに配信結果を登録
     - activities_push_fanship_logsにs3から新規ログをinsert
- データベース操作:
  - 配信結果の登録処理（読み取りのみ）

### 3-4. Model
- リポジトリ名/ファイルパス: zelda-delivery4th/push/app/models/push_fanship/delivery_result.rb
- 処理内容:
  - ステータス管理：success(0)、failure(1)、partial_failure(2)、pending(3)
  - アソシエーション：belongs_to :delivery（配信情報）
  - バリデーション：
    - push_fanship_delivery_id、status、target_countが必須
    - 各種カウントは0以上の数値
  - JSONカラムの管理：
    - error_details: エラータイプ、エラーメッセージ
    - request_params: 通知タイトル、通知本文
    - response_data: 処理時間、FANSHIPレスポンスコード
  - スコープ：
    - successful: 成功した結果のみ
    - failed: 失敗または一部失敗
    - with_clicks: クリックがある結果
  - 主要メソッド：
    - success_rate: 成功率を計算（配信成功数/ターゲット数×100）
    - has_errors?: エラーがあるか判定
    - processing_completed?: 処理が完了しているか判定

## 4. 考慮事項

### 4-1. パフォーマンス

- **チェック内容**  
  - 要求されるパフォーマンスは満たせているか？  
  - 大量のリソース（履歴テーブルなど）が無制限に増えることはないか  
  - 扱うリソースの数が多い場合、追加読込などの対応が入っているか

- **検討要否**  
  要

- **理由 / 対応内容**  
  - 5分間隔の実行により、API負荷を分散（一度に大量の問い合わせを避ける）
  - find_eachを使用してメモリ効率的に配信を処理
  - 24時間以上前の配信は自動的に問い合わせ対象から除外
  - delivery_resultsテーブルは配信IDでインデックス化し、検索性能を確保

### 4-2. 権限

- **チェック内容**  
  - 必要な権限制御が行われているか？  
  - アプリ権限、個別権限の考慮が必要か  
  - オプションアプリが未契約の場合の考慮は必要か  
  - ネットワークタブで見えては行けない情報が見えていないか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  - バッチ処理のため直接的なユーザー権限チェックは不要
  - FANSHIP APIへのアクセスは暗号化された認証情報を使用
  - ログ出力時に顧客個人情報（user_id等）はマスキング処理
  - 結果データのエクスポート機能は別途権限チェックが必要（レポートAPI側で実装）
  - エラー通知には最小限の情報のみ含める（配信IDとエラー種別のみ）