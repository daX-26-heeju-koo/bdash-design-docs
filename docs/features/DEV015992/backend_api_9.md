## 1. 処理概要
Push通知(FANSHIP)のコンテンツを複製するAPIです。既存のコンテンツをベースに新しいコンテンツを作成します。

## 2. IF設計
### 2-1. リクエスト
- **HTTPメソッド**: `GET`（複製元の情報取得）
- **エンドポイント**: `/push_fanships/contents/:id/copy`
- **パスパラメータ**
  - `id`: 複製元のコンテンツID

### 2-2. レスポンス
- 成功時 (200 OK)
  ```json
  {
    "original_content": {
      "id": 123,
      "name": "新年キャンペーン",
      "message": "あけましておめでとうございます",
      "notice_title": "新年のお知らせ",
      "notice_message": "アプリからの新年のご挨拶",
      "notice_image_url": "https://example.com/image.png",
      "notice_redirect_url": "https://example.com/newyear",
      "folder_id": 45
    },
    "suggested_name": "新年キャンペーン（コピー）"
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

## 3. モジュール設計

### 3-1. Controller
- リポジトリ名/ファイルパス: zelda-action4th/app/controllers/ajax/push_fanships/contents_controller.rb
- 権限制御: p_push_notification_operation権限（read_only以上）の確認
- 処理内容:
  - copyアクションでGETリクエストを処理
  - 複製元コンテンツの情報を取得
  - 複製用の名前を自動生成
  - フロントエンドで編集可能な形式で返却

### 3-2. Formオブジェクト
なし（情報取得のみのため）

### 3-3. UseCase
- リポジトリ名/ファイルパス: zelda-action4th/app/usecases/push_fanships/contents/copy_usecase.rb
- ビジネスロジック:
  1. 複製元コンテンツの存在確認
  2. アクセス権限の確認（同一アカウント内）
  3. コンテンツ情報の取得
  4. 複製用の名前生成（「元の名前（コピー）」形式）
  5. 画像URLの有効性確認
- データベース操作:
  - PushFanships::Content.find（読み取りのみ）

### 3-4. Service
なし

### 3-5. Model
- リポジトリ名/ファイルパス: zelda-action4th/app/models/push_fanships/content.rb
- 処理内容:
  - duplicatableスコープ（複製可能なコンテンツ）
  - generate_copy_nameメソッド（複製名の生成）

### 3-6. Viewオブジェクト
- リポジトリ名/ファイルパス: zelda-action4th/app/views/push_fanships/contents/copy.json.jbuilder
- 処理内容: 複製元情報と推奨名をJSON形式で返却

---

## 1. 処理概要（複製の作成）
Push通知(FANSHIP)のコンテンツ複製を実際に作成するAPIです。copyアクションで取得した情報を元に新規コンテンツを作成します。

## 2. IF設計
### 2-1. リクエスト
- **HTTPメソッド**: `POST`
- **エンドポイント**: `/push_fanships/contents/create_copy`
- **パスパラメータ**
  なし
- **リクエストボディ**
  ```json
  {
    "content": {
      "original_id": 123,
      "name": "新年キャンペーン2024",
      "message": "あけましておめでとうございます。2024年もよろしくお願いします。",
      "notice_title": "2024年新年のお知らせ",
      "notice_message": "アプリからの新年のご挨拶",
      "notice_image_url": "https://example.com/image2024.png",
      "notice_redirect_url": "https://example.com/newyear2024",
      "folder_id": 45
    }
  }
  ```

### 2-2. レスポンス
- 成功時 (201 Created)
  ```json
  {
    "id": 456,
    "name": "新年キャンペーン2024",
    "message": "あけましておめでとうございます。2024年もよろしくお願いします。",
    "notice_title": "2024年新年のお知らせ",
    "notice_message": "アプリからの新年のご挨拶",
    "notice_image_url": "https://example.com/image2024.png",
    "notice_redirect_url": "https://example.com/newyear2024",
    "folder_id": 45,
    "created_at": "2024-01-01T00:00:00Z",
    "updated_at": "2024-01-01T00:00:00Z",
    "copied_from_id": 123
  }
  ```

## 3. モジュール設計

### 3-1. Controller
- リポジトリ名/ファイルパス: zelda-action4th/app/controllers/ajax/push_fanships/contents_controller.rb
- 権限制御: p_push_notification_operation権限（read_only以上）の確認
- 処理内容:
  - create_copyアクションでPOSTリクエストを処理
  - 通常のcreateと同様の処理
  - original_idを保持して複製元との関連を記録

### 3-2. Formオブジェクト
- リポジトリ名/ファイルパス: zelda-action4th/app/forms/push_fanships/contents/create_form.rb
- 追加フィールド:
  - original_id: 任意、整数（複製元のID）
- バリデーション:
  - CreateFormと同じバリデーションを適用

### 3-3. UseCase
- リポジトリ名/ファイルパス: zelda-action4th/app/usecases/push_fanships/contents/create_usecase.rb
- ビジネスロジック:
  - 通常のcreate処理に加えて複製元の記録
  - 複製履歴の作成

## 4. 考慮事項

### 4-1. パフォーマンス

- **チェック内容**  
  - 要求されるパフォーマンスは満たせているか？  
  - 大量のリソース（履歴テーブルなど）が無制限に増えることはないか？  
  - 扱うリソースが多い場合、追加読込の対応が入っているか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  - 複製は単一レコードの作成のため高速
  - 画像URLの検証は非同期で実行
  - 複製履歴は別テーブルで管理（パフォーマンス影響なし）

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
  - 複製元へのアクセス権限を確認
  - 複製操作者情報を記録