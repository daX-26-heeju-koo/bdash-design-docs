## 1. 処理概要
Push通知(FANSHIP)の配信結果を取得するバッチ処理です。FANSHIP APIから配信結果を定期的に問い合わせ、配信成功・失敗などの結果情報をデータベースに保存します。これにより、配信レポートの生成や配信失敗時の原因分析が可能になります。

## 2. バッチ処理詳細設計

- **起動形式**: 定刻起動

### 2-1. 定刻起動の場合は以下を記載
- **起動タイミング**  
  - 5分ごとに起動（cron: */5 * * * *）
  - 配信完了後、最大24時間まで結果を取得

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
- リポジトリ名/ファイルパス: zelda-delivery4th/push/app/usecases/push_fanship/results/inquire_usecase.rb
- ビジネスロジック:
  1. 結果取得対象のチェック
     - 配信から5分以上経過しているか確認
     - すでに結果取得済みの場合はスキップ
  2. FANSHIPクライアントの初期化
     - 認証情報でGatewayを作成
     - auth_tokenが期限切れの場合は再認証
     - 新しいtokenを取得して1時間の有効期限を設定
  3. 配信レポートの取得
     - ReportGatewayを使用してFANSHIP APIからレポート取得
     - fanship_draft_idを使用して特定の配信を照会
  4. レポートデータの解析と保存
     - JSONパースしてレポートデータを取得
     - ステータス判定：
       - completedかつfailed_count=0 → success
       - completedかつfailed_count>0 → partial_failure
       - failed → failure
       - それ以外 → pending
     - DeliveryResultレコードを作成して各種カウントを保存
  5. 配信ステータスの更新
     - completedの場合：deliveredに更新
     - failedの場合：failedに更新しエラーメッセージ保存
     - processingの場合：何もしない
  6. エラーハンドリング
     - 24時間以上経過した配信は調査中止
     - 失敗ステータスに更新してエラーメッセージを記録
- データベース操作:
  - PushFanship::DeliveryResultの作成
  - PushFanship::Deliveryのステータス更新
  - PushFanship::Clientの認証トークン更新

### 3-3. Service
- リポジトリ名/ファイルパス: zelda-delivery4th/push/app/services/push_fanship/report_service.rb
- ビジネスロジック:
  1. サマリーレポートの生成
     - 配信情報（ID、シナリオ名、コンテンツ名、配信日時）
     - 結果集計：
       - delivered: 配信成功数の合計
       - failed: 配信失敗数の合計
       - pending: 処理中数の合計
       - clicked: クリック数の合計
     - 配信率の計算：(配信成功数 / ターゲット数) × 100
     - クリック率の計算：(クリック数 / 配信成功数) × 100
     - エラーサマリーの作成
  2. 詳細レポートのエクスポート
     - CSV形式：
       - ヘッダー：配信ID、配信日時、ターゲット数等
       - データ：各種集計値とパーセンテージ
     - JSON形式：構造化されたデータとして出力
  3. エラー集計
     - error_detailsからエラータイプを抽出
     - エラータイプごとの発生回数をカウント
     - タイプが指定されていない場合は'unknown'として扱う
  4. ゼロ除算対策
     - 分母が0の場合は0.0を返却
     - 小数点以下2桁で丸め処理
- データベース操作:
  - 配信結果の集計処理（読み取りのみ）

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
  - 古い結果データは90日後に自動アーカイブ（別テーブルへ移動）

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