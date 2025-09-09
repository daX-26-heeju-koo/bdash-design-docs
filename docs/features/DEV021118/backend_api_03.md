# 【バックエンド_API仕様書】配信制御操作履歴取得API

## 1. 概要
**機能名**: 配信制御操作履歴取得  
**機能概要**: 配信設定の運用停止/再開操作の履歴を取得し、管理画面に表示するAPI

## 2. API仕様

### 2-1. リクエスト

**URL**: `/ajax/scenarios/histories`  
**Method**: GET  
**Authorization**: ログイン済みSysAdmin管理者

**リクエストパラメータ**:
| 項目名 | 型 | 必須 | 説明 |
| --- | --- | --- | --- |
| keyword | String | × | 検索キーワード（アカウントIDまたはシナリオ名での部分一致検索） |

### 2-2. レスポンス

**レスポンスフォーマット**: JSON

**レスポンス項目**:
| 項目名 | 型 | 必須 | 説明 |
| --- | --- | --- | --- |
| histories | Array | ○ | 履歴配列（sqs_message_idで集約済み） |
| histories[].id | Integer | ○ | タスクID（グループの最初のタスクのID） |
| histories[].changed_at | String | ○ | 操作実行日時 |
| histories[].changed_by | String | ○ | 実行者名 |
| histories[].target_status | String | ○ | 変更先ステータス（running/stopped） |
| histories[].details | Array | ○ | 詳細情報配列（同一操作の全シナリオ） |
| histories[].details[].id | Integer | ○ | 個別タスクID |
| histories[].details[].account_id | String | ○ | アカウントID |
| histories[].details[].account_name | String | ○ | アカウント名 |
| histories[].details[].scenario_id | Integer | ○ | シナリオID |
| histories[].details[].scenario_name | String | ○ | シナリオ名 |
| histories[].details[].status | String | ○ | 処理ステータス（ready/processing/success/failed） |
| histories[].details[].campaign_type | String | ○ | キャンペーンタイプ |
| histories[].details[].error_code | String | ○ | エラーコード（エラー時のみ） |

**レスポンス例**:
```json
{
  "histories": [
    {
      "id": 123,
      "changed_at": "2024-01-20T10:00:00+09:00",
      "changed_by": "管理者A",
      "target_status": "stopped",
      "details": [
        {
          "id": 123,
          "account_id": "1001",
          "account_name": "テストアカウント",
          "scenario_id": 2001,
          "scenario_name": "新規会員向けウェルカムメール",
          "status": "success",
          "campaign_type": "mail",
          "error_code": ""
        },
        {
          "id": 124,
          "account_id": "1002",
          "account_name": "サンプルアカウント",
          "scenario_id": 2002,
          "scenario_name": "誕生日メール",
          "status": "failed",
          "campaign_type": "mail",
          "error_code": "SCENARIO_NOT_FOUND"
        }
      ]
    }
  ]
}
```

**備考**:
- 履歴はsqs_message_idで集約され、同一操作のタスクがグループ化される
- detailsはステータス優先度順にソート（failed → ready → processing → success）
- 履歴全体は作成日時の降順（最新が最初）

### 2-3. エラーパターン

配信再開/停止処理で発生する可能性のあるエラーコード：

| エラーコード | 説明 | 発生条件 |
| --- | --- | --- |
| ACTION_E_000024 | 本配信設定がb→dash上で削除された | 対象のシナリオが削除されている場合 |
| ACTION_E_000025 | 本配信設定がb→dash上でアーカイブされた | 対象のシナリオがアーカイブされている場合 |
| ACTION_E_000026 | 本配信設定がb→dash上で運用終了された | 対象のシナリオが運用終了している場合 |
| ACTION_E_000027 | 本配信設定がb→dash上で運用停止された | 既に運用停止状態のシナリオを停止しようとした場合 |
| ACTION_E_000028 | 本配信設定がb→dash上で運用開始された | 既に運用中のシナリオを開始しようとした場合 |
| ACTION_E_000029 | 運用期間設定が不正 | シナリオの運用期間設定に問題がある場合 |
| ACTION_E_000030 | その他エラーが発生した | 上記以外の理由で処理が失敗した場合（DB接続エラー、タイムアウト等） |

### エラー判定優先順位

#### 運用開始時
| 優先度 | エラーコード |
| --- | --- |
| 1 | ACTION_E_000024 |
| 2 | ACTION_E_000028 / ACTION_E_000026 |
| 3 | ACTION_E_000025 |
| 4 | ACTION_E_000029 |
| 5 | ACTION_E_000030 |

#### 運用停止時
| 優先度 | エラーコード |
| --- | --- |
| 1 | ACTION_E_000024 |
| 2 | ACTION_E_000027 / ACTION_E_000026 |
| 3 | ACTION_E_000025 |
| 4 | ACTION_E_000030 |

**エラー時のレスポンス例**:
```json
{
  "histories": [
    {
      "id": 125,
      "changed_at": "2024-01-20T11:00:00+09:00",
      "changed_by": "管理者B",
      "target_status": "running",
      "details": [
        {
          "id": 125,
          "account_id": "1003",
          "account_name": "テストアカウント3",
          "scenario_id": 3001,
          "scenario_name": "削除済みキャンペーン",
          "status": "failed",
          "campaign_type": "scenario",
          "error_code": "ACTION_E_000024"
        },
        {
          "id": 126,
          "account_id": "1004",
          "account_name": "テストアカウント4",
          "scenario_id": 3002,
          "scenario_name": "アーカイブ済みメール",
          "status": "failed",
          "campaign_type": "mail",
          "error_code": "ACTION_E_000025"
        },
        {
          "id": 127,
          "account_id": "1005",
          "account_name": "テストアカウント5",
          "scenario_id": 3003,
          "scenario_name": "既に運用中のシナリオ",
          "status": "failed",
          "campaign_type": "scenario",
          "error_code": "ACTION_E_000028"
        }
      ]
    }
  ]
}
```

## 3. モジュール設計

### 3-1. Controller
- **リポジトリ名**: zelda-sysadmin4th
- **ファイルパス**: app/controllers/ajax/scenarios_controller.rb
- **クラス名**: Ajax::ScenariosController
- **主な責務**
  - リクエストの受付とUseCaseへの委譲
  - レスポンスの返却
- **メソッド**
  - histories: 履歴取得処理

### 3-2. UseCase
- **リポジトリ名**: zelda-sysadmin4th
- **ファイルパス**: app/usecases/scenarios/histories_usecase.rb
- **クラス名**: Scenarios::HistoriesUsecase
- **主な責務**
  - タスクデータの取得とフィルタリング
  - アカウント名、管理者名のマッピング
  - ViewObjectへのデータ渡し
- **メソッド**
  - call: ユースケース実行
  - filtered_tasks: キーワード検索によるフィルタリング
  - account_name_map: Auth4th::Accountからアカウント名取得
  - administrator_name_map: Admin4th::Sys::Administratorから管理者名取得

### 3-3. Form
- **リポジトリ名**: zelda-sysadmin4th
- **ファイルパス**: app/forms/scenarios/histories_form.rb
- **クラス名**: Scenarios::HistoriesForm
- **主な責務**
  - パラメータのバリデーション
  - ListDisplayBaseFormを継承
- **属性**
  - keyword: 検索キーワード

### 3-4. ViewObject
- **リポジトリ名**: zelda-sysadmin4th
- **ファイルパス**: app/view_objects/scenarios/histories_view_object.rb
- **クラス名**: Scenarios::HistoriesViewObject
- **主な責務**
  - 履歴データの整形と集約
  - sqs_message_idによるグルーピング
  - ステータス優先度によるソート
- **メソッド**
  - as_json: JSON形式への変換
  - format_histories: 履歴データの整形
    - sqs_message_idで同一操作をグループ化
    - 最初のタスクから操作情報（実行日時、実行者等）を取得
    - 詳細はステータス優先度でソート
  - extract_original_sqs_message_id: sqs_message_idの解析
    - フォーマット: "#{sqs_message_id}_#{account_id}_#{scenario_id}"
  - status_priority: ステータスの優先順位決定

### 3-5. Model
- **リポジトリ名**: zelda-action4th
- **ファイルパス**: app/models/change_scenario_status_task.rb
- **クラス名**: ChangeScenarioStatusTask
- **対応テーブル**: action DBのchange_scenario_status_tasksテーブル
- **主な機能**
  - 配信設定ステータス変更タスクの管理
  - ステータス管理（enum）
    - ready: 0（処理前）
    - processing: 1（処理中）
    - success: 2（処理成功）
    - failed: 9（処理失敗）
  - キャンペーンタイプ管理（enum）
    - scenario: 0
    - mail: 1
    - line: 2
    - push: 3
    - sms: 4
    - line_richmenu: 5
    - yappli: 6
- **主要カラム**
  - sqs_message_id: SQSメッセージID（ユニーク）
  - account_id: アカウントID
  - scenario_id: シナリオID
  - scenario_name: シナリオ名
  - status: 処理ステータス
  - campaign_type: キャンペーンタイプ
  - target_status: 変更先ステータス
  - sys_administrator_id: 実行管理者ID
  - error_code: エラーコード
  - error_message: エラーメッセージ
  - started_at: 処理開始日時
  - finished_at: 処理完了日時

### 3-6. レスポンス構築
- **責務**: ViewObject内で直接レスポンスを構築
- **処理内容**
  - 同一操作（sqs_message_id）でグループ化
  - ステータス優先度によるソート
  - 新しい履歴を先頭に配置

## 4. 考慮事項

### 4-1. パフォーマンス

- **チェック内容**
  - 大量の履歴データに対する検索性能
  - アカウント名、管理者名取得のN+1問題回避

- **検討要否**
  要

- **理由 / 対応内容**
  - change_scenario_status_tasksテーブルのレコード増加に対応
  - アカウント名と管理者名は事前に一括取得しハッシュ化
  - sqs_message_idによるグルーピングをメモリ上で実施
  - Action4th::ChangeScenarioStatusTask.allを使用（zelda-sysadmin4thからAction4thのDBへのアクセス）

### 4-2. 権限

- **チェック内容**
  - 必要な権限制御が行われているか
  - 全アカウントの履歴閲覧権限の妥当性

- **検討要否**
  要

- **理由 / 対応内容**
  - SysAdmin権限を持つユーザーのみがアクセス可能
  - 全アカウントの履歴が閲覧可能だが、これはSysAdmin管理者としての正当な権限範囲内
  - 機密情報（パスワード等）は含まない設計

### 4-3. データ保持期間

- **自動削除仕様**
  - 最終更新から3ヶ月前より古いレコードを自動削除
  - 削除処理は日次バッチで実行（ChangeScenarioStatus::CleanupUsecase ）
  - 件数による制限なし（3ヶ月経過したレコードは全て削除対象）

- **削除対象テーブル**
  - change_scenario_status_tasksテーブル

- **削除条件**
  - updated_at < 3.months.ago