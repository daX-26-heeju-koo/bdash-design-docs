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

## 3. バッチ処理との連携

バッチ処理の詳細は [backend_batch_01.md](./backend_batch_01.md) を参照。

### 3-1. 処理概要
- SQSメッセージをaction4th-batchが受信
- change_scenario_status_tasksテーブルにタスク登録
- バッチ処理で実際のステータス変更を実行
- 必要に応じてplatform4th-inへ承認依頼キャンセルを送信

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

## 5. 実装ファイル

### 5-1. バックエンド（zelda-sysadmin4th）
- **コントローラー**: `app/controllers/ajax/scenarios_controller.rb`
- **ユースケース**: `app/usecases/scenarios/change_status_usecase.rb`
- **サービス**: `app/services/scenarios/change_status_service.rb`

### 5-2. バッチ処理（zelda-action4th）
詳細は [backend_batch_01.md](./backend_batch_01.md) を参照。