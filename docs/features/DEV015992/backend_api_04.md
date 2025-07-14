## 1. 処理概要
Push通知(FANSHIP)のコンテンツ一覧を取得するAPIです。フォルダ階層、検索条件、ページネーションに対応し、コンテンツの管理画面で使用されます。

## 2. IF設計
### 2-1. リクエスト
- **HTTPメソッド**: `GET`
- **エンドポイント**: `/push_fanships/contents`
- **パスパラメータ**
  なし
- **リクエストパラメータ**
  - `page`: ページ番号 (Integer, optional, default: 1)
  - `per_page`: 1ページあたりの件数 (Integer, optional, default: 20)
  - `folder_id`: フォルダID (Integer, optional)
  - `search`: 検索キーワード (String, optional)
  - `status`: ステータス (String, optional, values: active/archived)

### 2-2. レスポンス
- 成功時 (200 OK)
  ```json
  {
    "contents": [
      {
        "id": 123,
        "name": "新年のご挨拶",
        "message": "あけましておめでとうございます",
        "notice_title": "新年のお知らせ",
        "notice_message": "アプリからの新年のご挨拶",
        "notice_image_url": "https://example.com/image.png",
        "notice_redirect_url": "https://example.com/newyear",
        "folder_id": 45,
        "folder_name": "2024年キャンペーン",
        "is_archived": false,
        "created_at": "2024-01-01T00:00:00Z",
        "updated_at": "2024-01-01T00:00:00Z",
        "created_by": "山田太郎",
        "updated_by": "山田太郎"
      }
    ],
    "meta": {
      "current_page": 1,
      "total_pages": 5,
      "total_count": 100,
      "per_page": 20
    }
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
- リポジトリ名/ファイルパス: zelda-action4th/app/controllers/push_fanships/contents_controller.rb
- 権限制御: p_push_notification_fanship権限の確認
- 処理内容:
  - before_actionで権限チェック
  - パラメータを元にUseCaseを呼び出し
  - 検索条件、フォルダ指定、ページネーションのパラメータを処理
  - JSONレスポンスとして整形して返却

### 3-2. Formオブジェクト
なし（シンプルなGETパラメータのため）

### 3-3. UseCase
- リポジトリ名/ファイルパス: zelda-action4th/app/usecases/push_fanships/contents/index_usecase.rb
- ビジネスロジック:
  1. 現在のアカウントに紐づくコンテンツを取得
  2. フォルダIDが指定されている場合はフィルタリング
  3. 検索キーワードがある場合は名前で部分一致検索
  4. ステータスによるフィルタリング（active/archived）
  5. ページネーション処理
  6. 作成者・更新者の情報を結合
- データベース操作:
  - PushFanships::Content.by_account(current_account)
  - includes(:folder, :created_by_user, :updated_by_user)でN+1問題を回避
  - ページネーション用のoffset/limit

### 3-4. Service
なし

### 3-5. Model
- リポジトリ名/ファイルパス: zelda-action4th/app/models/push_fanships/content.rb
- 処理内容:
  - スコープ定義：
    - by_account: アカウントでフィルタ
    - by_folder: フォルダIDでフィルタ
    - searchable: 名前での部分一致検索
    - active: アーカイブされていないもの
    - archived: アーカイブされたもの

### 3-6. Viewオブジェクト
- リポジトリ名/ファイルパス: zelda-action4th/app/views/push_fanships/contents/index.json.jbuilder
- 処理内容:
  - コンテンツの配列をJSON形式に整形
  - ページネーション情報をmetaとして付加
  - 関連情報（フォルダ名、作成者名）を含める

## 4. 考慮事項

### 4-1. パフォーマンス

- **チェック内容**  
  - 要求されるパフォーマンスは満たせているか？  
  - 大量のリソース（履歴テーブルなど）が無制限に増えることはないか？  
  - 扱うリソースが多い場合、追加読込の対応が入っているか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  - includesを使用してN+1問題を回避
  - ページネーション実装により一度の取得件数を制限（デフォルト20件）
  - インデックス設定：account_id、folder_id、name、is_archived
  - 検索処理はLIKE句を使用するため、件数が多い場合は全文検索の導入を検討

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
  - アカウント単位でデータを分離（他アカウントのコンテンツは見えない）
  - FANSHIPクライアントの契約状態も確認
  - レスポンスに機密情報（APIキーなど）を含めない