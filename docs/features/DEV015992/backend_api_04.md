## 1. 処理概要
Push通知(FANSHIP)のコンテンツをプレビュー表示するAPIです。シナリオ詳細画面で配信前に通知の見た目を確認する際に使用されます。

## 2. IF設計
### 2-1. リクエスト
- **HTTPメソッド**: `GET`
- **エンドポイント**: `/push_fanships/contents/:id/preview`
- **パスパラメータ**
  - `id`: コンテンツID
- **リクエストパラメータ**
  - `device`: デバイスタイプ (String, optional, values: ios/android)
  - `preview_token`: プレビュー用トークン (String, optional)

### 2-2. レスポンス
- 成功時 (200 OK)
  ```json
  {
    "content": {
      "id": 12345,
      "title": "新年のお知らせ",
      "message": "あけましておめでとうございます",
      "image_url": "https://example.com/image.png",
      "deep_link": "https://example.com/newyear",
      "updated_by": {
        "id": 1,
        "name": "管理者"
      }
    },
    "insert_lists": {
      "customer_name": ["田中太郎", "佐藤花子"],
      "product_name": ["商品A", "商品B"]
    },
    "test_item_settings": [
      {
        "id": 1,
        "name": "テスト設定1",
        "value": "test_value"
      }
    ],
    "df_testdata_values": [
      {
        "column_name": "customer_name",
        "value": "テスト太郎"
      }
    ],
    "has_deleted_insertion": false,
    "push_clients": [
      {
        "id": 1,
        "name": "iOS Client",
        "platform": "ios"
      }
    ],
    "has_unreadable_data_file_insertion": false
  }
  ```

## 3. モジュール設計

### 3-1. Controller
- リポジトリ名/ファイルパス: zelda-action4th/app/controllers/ajax/push_fanships/contents_controller.rb
- 権限制御: p_push_notification_operation権限（read_only以上）の確認
- 処理内容:
  - previewアクションでGETリクエストを処理
  - PreviewUsecaseを呼び出してプレビュー生成

### 3-2. Formオブジェクト
なし（シンプルなGETパラメータのため）

### 3-3. UseCase
- リポジトリ名/ファイルパス: zelda-action4th/app/usecases/push_fanships/contents/preview_usecase.rb
- ビジネスロジック:
  1. コンテンツの存在確認
  4. プレビューURLの生成（一時的）

### 3-4. Service
なし（UseCaseで処理を完結）

### 3-5. Model
なし（プレビューは一時的なデータのため）

### 3-6. Viewオブジェクト
- リポジトリ名/ファイルパス: app/view_objects/push_fanships/contents/detail_view_object.rb
- 処理内容: プレビューデータをJSON形式で返却

## 4. 考慮事項

### 4-1. パフォーマンス

- **チェック内容**  
  - 要求されるパフォーマンスは満たせているか？  
  - 大量のリソース（履歴テーブルなど）が無制限に増えることはないか？  
  - 扱うリソースが多い場合、追加読込の対応が入っているか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  - 集計処理はキャッシュを活用（Redis、5分間）
  - 大量データの場合は事前集計テーブルを使用
  - 期間指定により集計対象を制限
  - インデックス最適化（content_id、created_at）

### 4-2. 権限

- **チェック内容**  
  - 必要な権限制御が行われているか？  
  - アプリ権限や個別権限の考慮が必要か？  
  - オプションアプリ未契約時の考慮がされているか？  
  - ネットワークタブで見えてはならない情報が見えていないか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  - p_push_notification_operation権限（read_only以上）を必須とする
  - 他アカウントの利用状況は閲覧不可
  - 個人を特定できる情報は含めない（集計値のみ）