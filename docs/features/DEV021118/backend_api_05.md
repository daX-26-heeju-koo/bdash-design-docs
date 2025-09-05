# 【バックエンド_API仕様書】配信ステータス切り替えリクエスト処理API

## 1. 概要
**機能名**: 配信ステータス切り替えリクエスト処理  
**機能概要**: 配信設定の運用停止/再開リクエストを受け付け、非同期処理を開始するAPI

### 1-1. 処理フロー概要
1. SysAdminからステータス変更リクエストを受信
2. リクエストをSNS/SQS経由でaction4th-batchに送信
3. change_scenario_status_tasksテーブルにタスク登録
4. バッチ処理で実際のステータス変更を実行
5. platform4th-inに対して承認依頼キャンセルを要求（停止時）

## 2. API仕様

### 2-1. 配信ステータス一括変更リクエストAPI

#### 2-1-1. リクエスト

**URL**: `/ajax/scenarios/change_status`  
**Method**: POST  
**Authorization**: ログイン済みSysAdmin管理者

**リクエストパラメータ**:
| 項目名 | 型 | 必須 | 説明 |
| --- | --- | --- | --- |
| scenarios | Array | ○ | 変更対象のシナリオ配列 |
| scenarios[].account_id | Integer | ○ | アカウントID |
| scenarios[].scenario_id | Integer | ○ | シナリオID |
| scenarios[].scenario_name | String | ○ | シナリオ名 |
| target_status | String | ○ | 変更先ステータス（running/stopped） |
| sys_administrator_id | Integer | ○ | 実行者の管理者ID |

**リクエスト例**:
```json
{
  "scenarios": [
    {
      "account_id": 1001,
      "scenario_id": 2001,
      "scenario_name": "新規会員向けウェルカムメール"
    },
    {
      "account_id": 1002,
      "scenario_id": 2002,
      "scenario_name": "誕生日メール"
    }
  ],
  "target_status": "stopped",
  "sys_administrator_id": 1
}
```

#### 2-1-2. レスポンス

**レスポンスフォーマット**: JSON

**レスポンス項目**:
| 項目名 | 型 | 必須 | 説明 |
| --- | --- | --- | --- |
| status | String | ○ | 処理結果（success/error） |
| message | String | ○ | 処理結果メッセージ |
| sqs_message_id | String | ○ | SQSメッセージID（追跡用） |
| task_count | Integer | ○ | 登録されたタスク数 |

**正常レスポンス例**:
```json
{
  "status": "success",
  "message": "ステータス変更リクエストを受け付けました",
  "sqs_message_id": "msg_123456789",
  "task_count": 2
}
```

**エラーレスポンス例**:
```json
{
  "status": "error",
  "message": "リクエストの処理に失敗しました",
  "error_code": "REQUEST_FAILED",
  "details": "SQSへのメッセージ送信に失敗しました"
}
```

### 2-2. SNS/SQS メッセージフォーマット

#### 2-2-1. SNSトピック
- **トピック名**: `scenario-status-change-topic`
- **リージョン**: ap-northeast-1

#### 2-2-2. SQSキュー
- **キュー名**: `action-queue`
- **リージョン**: ap-northeast-1
- **メッセージ保持期間**: 14日
- **可視性タイムアウト**: 5分

#### 2-2-3. メッセージ形式

```json
{
  "sqs_message_id": "msg_123456789",
  "action": "change_scenario_status",
  "timestamp": "2024-01-20T10:00:00Z",
  "data": {
    "scenarios": [
      {
        "account_id": 1001,
        "scenario_id": 2001,
        "scenario_name": "新規会員向けウェルカムメール"
      }
    ],
    "target_status": "stopped",
    "sys_administrator_id": 1,
    "sys_administrator_name": "管理者A"
  }
}
```

## 3. バッチ処理仕様

### 3-1. タスク管理テーブル（change_scenario_status_tasks）

#### 3-1-1. テーブル定義
| カラム名 | 型 | 必須 | 説明 |
| --- | --- | --- | --- |
| id | BIGINT | ○ | プライマリキー |
| sqs_message_id | VARCHAR(255) | ○ | SQSメッセージID（ユニーク） |
| account_id | INT | ○ | アカウントID |
| scenario_id | INT | ○ | シナリオID |
| scenario_name | VARCHAR(255) | ○ | シナリオ名 |
| status | INT | ○ | ステータス（0:処理前, 1:処理中, 2:処理完了, 9:処理失敗） |
| target_status | VARCHAR(50) | ○ | 変更先ステータス |
| sys_administrator_id | INT | ○ | 実行者の管理者ID |
| error_code | VARCHAR(50) | × | エラーコード |
| error_message | TEXT | × | エラーメッセージ |
| started_at | DATETIME | × | 処理開始日時 |
| finished_at | DATETIME | × | 処理終了日時 |
| created_at | DATETIME | ○ | 作成日時 |
| updated_at | DATETIME | ○ | 更新日時 |

### 3-2. バッチ処理フロー

#### 3-2-1. SQSポーリング処理（action4th-batch）
1. **ポーリング間隔**: 10秒
2. **処理内容**:
   - SQSからメッセージを取得
   - change_scenario_status_tasksテーブルにレコード挿入
   - メッセージをSQSから削除

#### 3-2-2. タスク実行処理（action4th-batch）
1. **実行間隔**: 1分
2. **並列処理数**: 最大10
3. **処理内容**:
   - status=0（処理前）のタスクを取得
   - status=1（処理中）に更新
   - operatable_scenariosテーブルのproc_statusを更新
   - 停止時はplatform4th-inへ承認依頼キャンセルリクエスト送信
   - status=2（処理完了）または9（処理失敗）に更新

### 3-3. platform4th-in連携（承認依頼キャンセル）

#### 3-3-1. リクエスト
**URL**: `http://platform4th-in/api/approval_requests/cancel`  
**Method**: POST  
**Content-Type**: application/json

**リクエストボディ**:
```json
{
  "account_id": 1001,
  "scenario_id": 2001,
  "reason": "sysadmin_stopped"
}
```

#### 3-3-2. レスポンス
```json
{
  "status": "success",
  "cancelled_count": 3
}
```

## 4. エラーハンドリング

### 4-1. リトライ処理
- **リトライ回数**: 最大3回
- **リトライ間隔**: 30秒、60秒、120秒（指数バックオフ）
- **リトライ対象エラー**:
  - ネットワークエラー
  - タイムアウト
  - 一時的なDB接続エラー

### 4-2. デッドレターキュー
- **キュー名**: `action-queue-dlq`
- **最大受信回数**: 3回失敗後にDLQへ移動
- **メッセージ保持期間**: 14日

### 4-3. 監視・アラート
- **監視項目**:
  - SQSメッセージ数（閾値: 1000件）
  - 処理中タスクの滞留時間（閾値: 15分）
  - エラー率（閾値: 10%）
- **通知先**: 輪番チームのSlackチャンネル

## 5. パフォーマンス要件

### 5-1. 処理時間
- **5,000,000レコード**のステータス切り替えが**10分以内**に完了すること
- アカウント数5,000件 × 配信設定数平均1,000件を想定

### 5-2. スケーラビリティ
- action4th-batchサーバーの水平スケールで対応
- 排他制御により同時実行時の競合を回避
- バルク処理により効率的な更新を実現

## 6. データ保持期間

### 6-1. タスクレコードの削除
- **保持期間**: 最終更新から3ヶ月
- **削除バッチ**: 日次で実行（深夜2時）
- **削除対象**: status IN (2, 9) かつ updated_at < 3ヶ月前

## 7. 実装ファイル

### 7-1. バックエンド
- **コントローラー**: `app/controllers/ajax/scenarios_controller.rb`
- **ユースケース**: `app/usecases/scenarios/change_status_usecase.rb`
- **ジョブ**: `app/jobs/change_scenario_status_job.rb`
- **モデル**: `app/models/action4th/change_scenario_status_task.rb`

### 7-2. バッチ処理
- **SQSポーリング**: `lib/batch/sqs_poller.rb`
- **タスク実行**: `lib/batch/scenario_status_changer.rb`
- **Platform連携**: `lib/client/platform_client.rb`