## 1. 処理概要
Push通知(FANSHIP)のコンテンツを更新するAPIです。既存コンテンツの内容を編集し、更新履歴を記録します。

## 2. IF設計
### 2-1. リクエスト
- **HTTPメソッド**: `PATCH` / `PUT`
- **エンドポイント**: `/push_fanships/contents/:id`
- **パスパラメータ**
  - `id`: コンテンツID
- **リクエストボディ**
  ```json
  {
    "content": {
      "name": "新年キャンペーン（更新）",
      "message": "あけましておめでとうございます。特別クーポン配布中！",
      "notice_title": "新年の特別キャンペーン",
      "notice_message": "今すぐアプリを開いて確認",
      "notice_image_url": "https://example.com/newyear_v2.png",
      "notice_redirect_url": "https://example.com/campaign/2024",
      "folder_id": 123
    }
  }
  ```

### 2-2. レスポンス
- 成功時 (200 OK)
  ```json
  {
    "id": 456,
    "name": "新年キャンペーン（更新）",
    "message": "あけましておめでとうございます。特別クーポン配布中！",
    "notice_title": "新年の特別キャンペーン",
    "notice_message": "今すぐアプリを開いて確認",
    "notice_image_url": "https://example.com/newyear_v2.png",
    "notice_redirect_url": "https://example.com/campaign/2024",
    "folder_id": 123,
    "created_at": "2024-01-01T00:00:00Z",
    "updated_at": "2024-01-01T10:00:00Z",
    "updated_by": "田中花子"
  }
  ```
- エラー発生時
  - コンテンツが見つからない場合
    - エラーコード: 404
    - レスポンスボディ
    ```json
    {
      "error": "指定されたコンテンツが見つかりません"
    }
    ```
  - バリデーションエラーの場合
    - エラーコード: 422
    - レスポンスボディ
    ```json
    {
      "errors": {
        "message": ["は240文字以内で入力してください"]
      }
    }
    ```

## 3. モジュール設計

### 3-1. Controller
- リポジトリ名/ファイルパス: zelda-action4th/app/controllers/push_fanships/contents_controller.rb
- 権限制御: p_push_notification_fanship権限の確認
- 処理内容:
  - updateアクションでPATCH/PUTリクエストを処理
  - 対象コンテンツの存在確認
  - UpdateFormでパラメータをバリデーション
  - UpdateUsecaseを呼び出してコンテンツ更新
  - 更新履歴の記録

### 3-2. Formオブジェクト
- リポジトリ名/ファイルパス: zelda-action4th/app/forms/push_fanships/contents/update_form.rb
- バリデーション:
  - CreateFormと同様のバリデーションルール
  - 部分更新に対応（送信されたフィールドのみ更新）
- 追加処理:
  - 変更があったフィールドの検出
  - 更新前後の値の比較

### 3-3. UseCase
- リポジトリ名/ファイルパス: zelda-action4th/app/usecases/push_fanships/contents/update_usecase.rb
- ビジネスロジック:
  1. コンテンツの所有権確認（同一アカウント内）
  2. 配信中のコンテンツは更新不可のチェック
  3. フォルダの存在確認（変更された場合）
  4. コンテンツレコードの更新
  5. 更新者情報の記録（updated_by_user_id）
  6. 更新履歴の作成
- データベース操作:
  - PushFanships::Content.update!
  - PushFanships::ContentLog.create!
  - トランザクション内で実行

### 3-4. Service
なし

### 3-5. Model
- リポジトリ名/ファイルパス: zelda-action4th/app/models/push_fanships/content.rb
- 処理内容:
  - 更新時のコールバック処理
  - バージョン管理（更新回数のカウント）
  - 配信中ステータスの確認メソッド

### 3-6. Viewオブジェクト
- リポジトリ名/ファイルパス: zelda-action4th/app/views/push_fanships/contents/update.json.jbuilder
- 処理内容: 更新されたコンテンツ情報をJSON形式で返却

## 4. 考慮事項

### 4-1. パフォーマンス

- **チェック内容**  
  - 要求されるパフォーマンスは満たせているか？  
  - 大量のリソース（履歴テーブルなど）が無制限に増えることはないか？  
  - 扱うリソースが多い場合、追加読込の対応が入っているか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  - 更新履歴は最新100件のみ保持（古いものは定期削除）
  - 楽観的ロックによる同時更新の制御
  - 更新処理は1トランザクション内で完結

### 4-2. 権限

- **チェック内容**  
  - 必要な権限制御が行われているか？  
  - アプリ権限や個別権限の考慮が必要か？  
  - オプションアプリ未契約時の考慮がされているか？  
  - ネットワークタブで見えてはならない情報が見えていないか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  - p_push_notification_fanship権限を必須とする
  - 他アカウントのコンテンツは更新不可
  - 配信中のコンテンツは更新を制限（管理者権限で上書き可能）
  - 更新者情報を自動記録（改ざん防止）