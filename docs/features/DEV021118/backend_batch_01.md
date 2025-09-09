# 【バックエンド_バッチ処理仕様書】配信ステータス切り替えリクエスト処理
## 1. 処理概要
配信設定の運用ステータス（運用停止/再開）を一括で更新するバッチ処理。
zelda-sysadmin4thから発行されたSNS/SQSメッセージを受信し、タスク管理テーブル（change_scenario_status_tasks）を経由して以下を実行する：
- 対象シナリオの運用ステータスを更新
- 運用停止時は承認依頼中のものを強制キャンセル（Platform4thへのAPI連携）
- タスクの実行状況を管理・記録
- 楽観的ロックによる排他制御で複数インスタンス間の競合を防止

## 2. バッチ処理詳細設計

- **起動形式**: トリガー起動

### 2-2. トリガー起動の場合は以下を記載
- **キューの管理方法**  
  - AWS SQS (change_scenario_status キュー) を使用
  - 継続的にSQSをポーリング（最大20件/回）
  - 受信したメッセージは即座にタスク管理テーブル（change_scenario_status_tasks）に登録
  - 重複チェック：sqs_message_idのUNIQUE制約で二重登録を防止
  - タスク管理テーブルから処理前（ready）のタスクを取得して実行

- **キューに含まれる情報**  
  ```json
  {
    "message_type": "change_scenario_status",
    "account_id": 123,
    "scenario_id": "abc123",
    "scenario_name": "配信シナリオA",
    "target_status": "stopped", // "stopped" or "active"
    "sys_administrator_id": 456,
    "requested_at": "2024-01-01T00:00:00Z"
  }
  ```

- **排他制御のロジック**  
  - Rails の optimistic locking（lock_version）を使用
  - processableスコープで同一account_id・scenario_idで処理中のタスクを除外
  - 処理開始時にstatusを「processing」に更新
  - ActiveRecord::StaleObjectError発生時は他プロセスが取得済みと判断
  - SQSメッセージIDのUNIQUE制約で二重実行を防止

- **並列化の有無（並列化させる場合は、並列化の方針まで）**  
  - ForkProcessManagerによるマルチプロセス並列処理
  - 最大並列数：Settings.change_scenario_status.parallel_capacity で設定
  - 同一account_id・scenario_idの処理は排他制御により順次処理
  - プロセスごとにDBコネクションを管理

## 3. モジュール設計

### 3-1. rake
- **リポジトリ名/ファイルパス**: 
  - zelda-action4th/lib/tasks/daemon/change_scenario_status.rake
  
- **処理内容**:
  - `daemon:change_scenario_status:polling` - SQSポーリング＆タスク登録
    - ConvertSqsMessageUsecaseを実行
    - 継続的にSQSをポーリング（最大20件/回）
    - 受信メッセージをタスク管理テーブルに登録
    - 重複チェック（sqs_message_idのUNIQUE制約）
  
  - `daemon:change_scenario_status:launch_process` - タスク実行
    - LaunchProcessUsecaseを実行
    - タスク管理テーブルからprocessableタスクを取得
    - ForkProcessManagerでマルチプロセス実行
    - ステータス更新処理の実行

### 3-2. UseCase
- **リポジトリ名/ファイルパス**: 
  - zelda-action4th/app/usecases/change_scenario_status/convert_sqs_message_usecase.rb
  - zelda-action4th/app/usecases/change_scenario_status/launch_process_usecase.rb
  - zelda-action4th/app/usecases/scenarios/change_status_usecase.rb

- **ビジネスロジック**:
  - `ConvertSqsMessageUsecase`
    - SQSからメッセージを取得（最大20件）
    - ConvertMessageServiceでメッセージをタスクに変換
    - change_scenario_status_tasksテーブルに保存
    - SQSメッセージを削除
  
  - `LaunchProcessUsecase`
    - processableスコープでタスクを取得
    - optimistic lockingで排他制御
    - ForkProcessManagerでfork管理
    - シナリオステータス変更処理
    - 承認依頼がある場合はplatform_gatewayで強制キャンセル
    - エラーコードを設定してタスクを完了
  
  - `Scenarios::ChangeStatusUsecase`
    - シナリオのステータス変更処理本体
    - force_stopパラメータで強制停止対応

- **データベース操作**:
  - change_scenario_status_tasksテーブルのCRUD
  - scenariosテーブルのstatus更新
  - mails_campaignsテーブルのstatus更新（mailタイプの場合）
  - platform4th_approval_requestsテーブルの承認依頼確認
  - マルチDB接続（アカウント別DB、Platform4thDB、Recommend4thDB、VortexDB等）

### 3-3. Service
- **リポジトリ名/ファイルパス**: 
  - zelda-action4th/app/services/change_scenario_status/convert_message_service.rb
  - zelda-action4th/app/gateways/sqs_gateway.rb
  - zelda-action4th/app/gateways/typhoeus_api_gateway/platform_gateway.rb

- **ビジネスロジック**:
  - `ConvertMessageService`
    - SQSメッセージをChangeScenarioStatusTaskオブジェクトに変換
    - JSONパースと属性マッピング
  
  - `SqsGateway`
    - AWS SQSクライアントのラッパー
    - メッセージの受信・削除機能
  
  - `PlatformGateway`
    - platform4thへのAPI通信
    - force_cancel_approval_requestメソッドで承認依頼キャンセル

- **データベース操作**: なし

### 3-4. Model
- **リポジトリ名/ファイルパス**: 
  - zelda-action4th/app/models/change_scenario_status_task.rb

- **処理内容**:
  - タスク管理レコードのモデル定義
  - ステータス: ready(0), processing(1), success(2), failed(9)
  - campaign_type: scenario, mail, line, push, sms, line_richmenu, yappli
  - バリデーション（sqs_message_idの一意性）
  - processableスコープ：同一account_id/scenario_idでprocessingのタスクを除外
  - start!, finish!, finish_with_error! メソッドでステータス管理

## 4. 考慮事項

### 4-1. パフォーマンス

- **チェック内容**  
  - 要求されるパフォーマンスは満たせているか  
  - 大量のリソース（履歴テーブルなど）が無制限に増えることはないか  
  - 扱うリソースの数が多い場合、追加読込などの対応が入っているか

- **検討要否**  
  要

- **理由 / 対応内容**  
  - タスク管理テーブルは別途cronタスク（lib/tasks/crons/change_scenario_status_task.rake）で古いレコードを削除
  - ForkProcessManagerによるマルチプロセス並列処理
  - 1回のSQSポーリングで最大20メッセージまで受信
  - processableスコープとoptimistic lockingで排他制御
  - リトライ処理（RetryUtil使用、最大10回）

### 4-2. 権限

- **チェック内容**  
  - 必要な権限制御が行われているか  
  - アプリ権限、個別権限の考慮が必要か  
  - オプションアプリが未契約の場合の考慮は必要か  
  - ネットワークタブで見えてはいけない情報が見えていないか

- **検討要否**  
  要

- **理由 / 対応内容**  
  - sys_administrator_idを記録し、実行者の追跡を可能にする
  - バッチ処理のため、エンドユーザーの権限チェックは不要
  - システムオペレーター（id: 0）として実行
  - is_system_update: true パラメータを指定してシステム更新であることを明示する
  - ログには個人情報を含めず、IDのみを記録