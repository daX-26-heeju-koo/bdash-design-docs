## 1. 処理概要
配信制御操作（配信設定の運用停止/再開）の履歴を取得し、管理画面に表示するためのAPIです。
change_scenario_status_tasksテーブルから操作履歴を取得し、関連するアカウント情報や実行者情報と結合してレスポンスを返します。

## 2. IF設計
### 2-1. リクエスト
- **HTTPメソッド**: `GET`
- **エンドポイント**: `/api/v1/sys_admin/scenario_operation_histories`
- **クエリパラメータ**
  - `page`: ページ番号 (Integer, デフォルト: 1)
  - `limit`: 1ページあたりの表示件数 (Integer, デフォルト: 50, 最大: 100)
  - `status`: 処理ステータスでのソート (「処理失敗」→「処理前」→「処理中」→「処理成功」のソート)
  - `sort_by`: ソート項目 (String, デフォルト: "status")
  - `sort_order`: ソート順 (String, "asc" or "desc", デフォルト: "desc")

### 2-2. レスポンス
- 成功時
  ```json
  {
    "histories": [
      {
        "account_id": 1001,                    // action DB: change_scenario_status_tasks.account_id
        "account_name": "テストアカウント",      // auth DB: accounts.name
        "app_name": "メール/MA",               // action DB: change_scenario_status_tasks.status
        "scenario_id" // action DB: change_scenario_status_tasks.scenario_id
        "scenario_name" // action DB: change_scenario_status_tasks.scenario_name
        "error_message" // action DB: change_scenario_status_tasks.error_message
        "status": "2",                           // action DB: change_scenario_status_tasks.status
      }
    ],
    "pagination": {
      "total_count": 150,
      "total_pages": 3,
      "current_page": 1,
      "per_page": 50
    }
  }
  ```
- エラー発生時
  - 認証エラーの場合
    - エラーコード: `SYS_AUTH_001`
    - レスポンスボディ
    ```json
    {
      "code": "SYS_AUTH_001",
      "message": "認証に失敗しました"
    }
    ```
  - 権限エラーの場合
    - エラーコード: `SYS_PERM_001`
    - レスポンスボディ
    ```json
    {
      "code": "SYS_PERM_001",
      "message": "この機能へのアクセス権限がありません"
    }
    ```
  - パラメータエラーの場合
    - エラーコード: `SYS_PARAM_001`
    - レスポンスボディ
    ```json
    {
      "code": "SYS_PARAM_001",
      "message": "不正なパラメータです"
    }
    ```

## 3. モジュール設計
### 3-1. Controller
- リポジトリ名/ファイルパス: `sysadmin4th/app/controllers/api/v1/sys_admin/scenario_operation_histories_controller.rb`
- 権限制御
  - ログイン必須
  - 「配信設定管理」権限のread権限以上が必要
- 処理内容
  - パラメータの受け取りとバリデーション
  - UseCaseの呼び出し
  - レスポンスの生成

### 3-2. Formオブジェクト
- リポジトリ名/ファイルパス: `sysadmin4th/app/forms/api/v1/sys_admin/scenario_operation_histories/index_form.rb`
- バリデーション
  - page: 1以上の整数
  - per_page: 1〜100の整数
  - from_date, to_date: 有効な日時形式
  - status: "0", "1", "2", "9"のいずれか（複数可）
  - sort_by: "created_at", "updated_at", "account_name"のいずれか
  - sort_order: "asc", "desc"のいずれか
- 追加処理
  - 日付パラメータのタイムゾーン変換

### 3-3. UseCase
- リポジトリ名/ファイルパス: `sysadmin4th/app/use_cases/sys_admin/scenario_operation_histories/index_use_case.rb`
- ビジネスロジック
  - フィルタリング条件の構築
  - ページネーション処理
  - ソート処理
- データベース操作
  - action DBのchange_scenario_status_tasksテーブルから履歴取得
  - auth DBのaccountsテーブルからアカウント名取得
  - sysadmin DBのsys_administratorsテーブルから実行者名取得

### 3-4. Service
- リポジトリ名/ファイルパス: `sysadmin4th/app/services/sys_admin/scenario_operation_history_service.rb`
- ビジネスロジック
  - 複数DBからのデータ取得と結合
  - ステータスのラベル変換
- データベース操作
  - 効率的なJOINクエリの実行

### 3-5. Model
なし

### 3-6. Viewオブジェクト
- リポジトリ名/ファイルパス: `sysadmin4th/app/views/api/v1/sys_admin/scenario_operation_histories/index_view.rb`
- 処理内容
  - 履歴データのJSON形式への変換
  - ページネーション情報の付与
  - 日時のフォーマット


## 4. 考慮事項

### 4-1. パフォーマンス

- **チェック内容**  
  - 要求されるパフォーマンスは満たせているか？  
  - 大量のリソース（履歴テーブルなど）が無制限に増えることはないか？  
  - 扱うリソースが多い場合、追加読込の対応が入っているか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  - change_scenario_status_tasksテーブルは履歴データのため、レコード数が増加し続ける
  - created_at, account_id, statusに複合インデックスを設定し、検索性能を確保
  - 1ページあたり最大100件までの制限を設け、ページネーション必須とする
  - アカウント名と実行者名は一定期間キャッシュし、JOINクエリの負荷を軽減

### 4-2. 権限

- **チェック内容**  
  - 必要な権限制御が行われているか？  
  - アプリ権限や個別権限の考慮が必要か？  
  - オプションアプリ未契約時の考慮がされているか？  
  - ネットワークタブで見えてはならない情報が見えていないか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  - sys_role_policiesテーブルで「配信設定管理」権限のread権限以上を持つユーザーのみアクセス可能とする
  - 全アカウントの履歴が閲覧可能だが、これはSysAdmin管理者としての正当な権限範囲内
  - APIレスポンスには機密情報（パスワード等）を含まないよう設計