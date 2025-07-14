## 1. 処理概要
Push通知(FANSHIP)のコンテンツを一括でアーカイブするAPIです。複数のコンテンツを選択してアーカイブ状態に変更します。

## 2. IF設計
### 2-1. リクエスト
- **HTTPメソッド**: `PUT`
- **エンドポイント**: `/push_fanships/contents/bulk_archive`
- **パスパラメータ**
  なし
- **リクエストボディ**
  ```json
  {
    "content_ids": [123, 456, 789],
    "archive_reason": "過去のキャンペーン"
  }
  ```

### 2-2. レスポンス
- 成功時 (200 OK)
  ```json
  {
    "archived_count": 3,
    "message": "3件のコンテンツをアーカイブしました",
    "archived_contents": [
      {
        "id": 123,
        "name": "新年キャンペーン2023"
      },
      {
        "id": 456,
        "name": "夏季セール2023"
      },
      {
        "id": 789,
        "name": "クリスマスキャンペーン2023"
      }
    ]
  }
  ```
- エラー発生時
  - 一部のコンテンツがアーカイブできない場合
    - エラーコード: 422
    - レスポンスボディ
    ```json
    {
      "error": "配信中のコンテンツはアーカイブできません",
      "failed_contents": [
        {
          "id": 456,
          "name": "夏季セール2023",
          "reason": "配信中"
        }
      ]
    }
    ```

## 3. モジュール設計

### 3-1. Controller
- リポジトリ名/ファイルパス: zelda-action4th/app/controllers/ajax/push_fanships/contents_controller.rb
- 権限制御: p_push_notification_operation権限（edit以上）の確認
- 処理内容:
  - bulk_archiveアクションでPUTリクエストを処理
  - 対象コンテンツIDの配列を受け取る
  - BulkArchiveUsecaseを呼び出して一括アーカイブ
  - 成功/失敗の詳細をレスポンスで返却

### 3-2. Formオブジェクト
- リポジトリ名/ファイルパス: zelda-action4th/app/forms/push_fanships/contents/bulk_archive_form.rb
- バリデーション:
  - content_ids: 必須、配列、最大100件
  - archive_reason: 任意、最大200文字
- 追加処理:
  - 重複IDの除去
  - 空配列のチェック

### 3-3. UseCase
- リポジトリ名/ファイルパス: zelda-action4th/app/usecases/push_fanships/contents/bulk_archive_usecase.rb
- ビジネスロジック:
  1. 対象コンテンツの一括取得
  2. 各コンテンツのアーカイブ可否チェック
  3. 配信中でないことの確認
  4. is_archivedフラグを一括更新
  5. アーカイブ履歴の記録
  6. 成功/失敗の集計
- データベース操作:
  - PushFanships::Content.where(id: content_ids).update_all(is_archived: true)
  - UserActivity::Log.create!（アーカイブログ）
  - トランザクション内で実行

### 3-4. Service
なし

### 3-5. Model
- リポジトリ名/ファイルパス: zelda-action4th/app/models/push_fanships/content.rb
- 処理内容:
  - archivableスコープ（アーカイブ可能なコンテンツ）
  - can_archive?メソッド（個別のアーカイブ可否判定）
  - アーカイブ時のコールバック処理

### 3-6. Viewオブジェクト
- リポジトリ名/ファイルパス: zelda-action4th/app/views/push_fanships/contents/bulk_archive.json.jbuilder
- 処理内容: アーカイブ結果の詳細をJSON形式で返却

## 4. 考慮事項

### 4-1. パフォーマンス

- **チェック内容**  
  - 要求されるパフォーマンスは満たせているか？  
  - 大量のリソース（履歴テーブルなど）が無制限に増えることはないか？  
  - 扱うリソースが多い場合、追加読込の対応が入っているか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  - 一括処理は最大100件までに制限
  - update_allを使用して一括更新（N+1問題回避）
  - アーカイブ可否チェックは事前に一括で実行
  - 部分的な成功を許可（全件失敗を回避）

### 4-2. 権限

- **チェック内容**  
  - 必要な権限制御が行われているか？  
  - アプリ権限や個別権限の考慮が必要か？  
  - オプションアプリ未契約時の考慮がされているか？  
  - ネットワークタブで見えてはならない情報が見えていないか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  - p_push_notification_operation権限（edit以上）を必須とする
  - 他アカウントのコンテンツはアーカイブ不可
  - 配信中のコンテンツはアーカイブを禁止
  - アーカイブ操作者と理由を記録（監査ログ）