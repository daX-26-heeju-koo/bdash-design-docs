## 1. 処理概要
Push通知(FANSHIP)のクライアント情報一覧を取得するAPIです。FANSHIPの設定状況や接続情報を確認する際に使用されます。

## 2. IF設計
### 2-1. リクエスト
- **HTTPメソッド**: `GET`
- **エンドポイント**: `/push_fanships/clients`
- **パスパラメータ**
  なし
- **リクエストパラメータ**
  なし

### 2-2. レスポンス
- 成功時 (200 OK)
  ```json
  {
    "clients": [
      {
        "id": 1,
        "name": "FANSHIP本番環境",
        "api_key": "********-****-****-****-************",
        "api_endpoint": "https://api.fanship.jp",
        "is_active": true,
        "is_sandbox": false,
        "created_at": "2024-01-01T00:00:00Z",
        "updated_at": "2024-01-01T00:00:00Z",
        "connection_status": "connected",
        "last_connected_at": "2024-01-20T10:00:00Z"
      },
      {
        "id": 2,
        "name": "FANSHIPテスト環境",
        "api_key": "********-****-****-****-************",
        "api_endpoint": "https://sandbox.api.fanship.jp",
        "is_active": true,
        "is_sandbox": true,
        "created_at": "2024-01-01T00:00:00Z",
        "updated_at": "2024-01-01T00:00:00Z",
        "connection_status": "connected",
        "last_connected_at": "2024-01-20T09:30:00Z"
      }
    ]
  }
  ```
- エラー発生時
  - 権限エラーの場合
    - エラーコード: 403
    - レスポンスボディ
    ```json
    {
      "error": "Push通知(FANSHIP)の利用権限がありません"
    }
    ```

## 3. モジュール設計

### 3-1. Controller
- リポジトリ名/ファイルパス: zelda-action4th/app/controllers/ajax/push_fanships/clients_controller.rb
- 権限制御: 通常のアカウント権限のみ（特別な権限チェックなし）
- 処理内容:
  - indexアクションでGETリクエストを処理
  - IndexUsecaseを呼び出してクライアント一覧取得
  - delivery4thデータベースに接続して情報取得

### 3-2. Formオブジェクト
なし（パラメータなしのため）

### 3-3. UseCase
- リポジトリ名/ファイルパス: zelda-action4th/app/usecases/push_fanships/clients/index_usecase.rb
- ビジネスロジック:
  1. 現在のアカウントに紐づくFANSHIPクライアント取得
  2. APIキーのマスキング処理
  3. 接続状態の確認
  4. 最終接続日時の取得
- データベース操作:
  - Delivery4th::PushFanshipClient.by_account(current_account)
  - 接続ステータスの動的チェック

### 3-4. Service
- リポジトリ名/ファイルパス: zelda-action4th/app/services/push_fanships/connection_checker_service.rb
- 処理内容:
  - FANSHIPエンドポイントへの疎通確認
  - 接続状態のキャッシュ（5分間）
  - エラー時の詳細情報取得

### 3-5. Model
- リポジトリ名/ファイルパス: zelda-delivery4th/app/models/push_fanship_client.rb
- 処理内容:
  - クライアント情報の管理
  - APIキーの暗号化/復号化
  - 接続履歴の記録

### 3-6. Viewオブジェクト
- リポジトリ名/ファイルパス: zelda-action4th/app/views/push_fanships/clients/index.json.jbuilder
- 処理内容: クライアント情報をJSON形式で返却（APIキーはマスキング）

## 4. 考慮事項

### 4-1. パフォーマンス

- **チェック内容**  
  - 要求されるパフォーマンスは満たせているか？  
  - 大量のリソース（履歴テーブルなど）が無制限に増えることはないか？  
  - 扱うリソースが多い場合、追加読込の対応が入っているか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  - クライアント数は通常1〜2件のため、パフォーマンスの問題は少ない
  - 接続状態チェックはキャッシュを使用（頻繁なAPI呼び出しを回避）
  - delivery4thデータベースへの接続は必要最小限に

### 4-2. 権限

- **チェック内容**  
  - 必要な権限制御が行われているか？  
  - アプリ権限や個別権限の考慮が必要か？  
  - オプションアプリ未契約時の考慮がされているか？  
  - ネットワークタブで見えてはならない情報が見えていないか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  - アカウントレベルでのアクセス制御（他アカウントの情報は見えない）
  - APIキーは必ずマスキング処理（セキュリティ保護）
  - FANSHIPオプション契約状態の確認
  - 機密情報（完全なAPIキー）は返却しない