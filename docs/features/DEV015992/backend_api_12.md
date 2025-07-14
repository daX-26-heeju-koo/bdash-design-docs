## 1. 処理概要
Push通知(FANSHIP)のコンテンツをプレビュー表示するAPIです。実際の配信前に通知の見た目を確認する際に使用されます。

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
    "preview": {
      "ios": {
        "alert": {
          "title": "新年のお知らせ",
          "body": "あけましておめでとうございます"
        },
        "badge": 1,
        "sound": "default",
        "image_url": "https://example.com/image.png",
        "deep_link": "https://example.com/newyear"
      },
      "android": {
        "notification": {
          "title": "新年のお知らせ",
          "body": "あけましておめでとうございます",
          "icon": "notification_icon",
          "color": "#FF0000"
        },
        "data": {
          "image_url": "https://example.com/image.png",
          "deep_link": "https://example.com/newyear"
        }
      }
    },
    "preview_url": "https://preview.fanship.jp/xxxxx",
    "qr_code": "data:image/png;base64,..."
  }
  ```

## 3. モジュール設計

### 3-1. Controller
- リポジトリ名/ファイルパス: zelda-action4th/app/controllers/ajax/push_fanships/contents_controller.rb
- 権限制御: p_push_notification_operation権限（read_only以上）の確認
- 処理内容:
  - previewアクションでGETリクエストを処理
  - PreviewUsecaseを呼び出してプレビュー生成
  - デバイスタイプ別のプレビューデータを返却

### 3-2. Formオブジェクト
なし（シンプルなGETパラメータのため）

### 3-3. UseCase
- リポジトリ名/ファイルパス: zelda-action4th/app/usecases/push_fanships/contents/preview_usecase.rb
- ビジネスロジック:
  1. コンテンツの存在確認
  2. アクセス権限の確認
  3. OS別の通知フォーマット生成
  4. プレビューURLの生成（一時的）
  5. QRコードの生成（プレビューURL用）
- 外部連携:
  - FANSHIPプレビューAPIとの連携
  - QRコード生成ライブラリの使用

### 3-4. Service
- リポジトリ名/ファイルパス: zelda-action4th/app/services/push_fanships/preview_service.rb
- 処理内容:
  - iOS/Android別の通知ペイロード生成
  - FANSHIPプレビューAPIへのリクエスト
  - プレビュートークンの生成と管理

### 3-5. Model
なし（プレビューは一時的なデータのため）

### 3-6. Viewオブジェクト
- リポジトリ名/ファイルパス: zelda-action4th/app/views/push_fanships/contents/preview.json.jbuilder
- 処理内容: プレビューデータをJSON形式で返却

---

## 1. 処理概要（利用状況）
Push通知(FANSHIP)のコンテンツ利用状況を取得するAPIです。配信回数、成功率、エンゲージメント率などの統計情報を提供します。

## 2. IF設計
### 2-1. リクエスト
- **HTTPメソッド**: `GET`
- **エンドポイント**: `/push_fanships/contents/:id/usage_status`
- **パスパラメータ**
  - `id`: コンテンツID
- **リクエストパラメータ**
  - `period`: 集計期間 (String, optional, values: 7days/30days/90days/all)

### 2-2. レスポンス
- 成功時 (200 OK)
  ```json
  {
    "usage_status": {
      "total_deliveries": 10,
      "successful_deliveries": 9500,
      "failed_deliveries": 500,
      "success_rate": 95.0,
      "click_count": 2000,
      "click_rate": 21.05,
      "last_used_at": "2024-01-15T10:00:00Z",
      "delivery_history": [
        {
          "date": "2024-01-15",
          "count": 1000,
          "success_rate": 96.0,
          "click_rate": 22.0
        },
        {
          "date": "2024-01-10",
          "count": 2000,
          "success_rate": 95.5,
          "click_rate": 20.5
        }
      ]
    }
  }
  ```

## 3. モジュール設計

### 3-1. Controller
- リポジトリ名/ファイルパス: zelda-action4th/app/controllers/ajax/push_fanships/contents_controller.rb
- 権限制御: p_push_notification_operation権限（read_only以上）の確認
- 処理内容:
  - usage_statusアクションでGETリクエストを処理
  - UsageStatusUsecaseを呼び出して統計情報取得
  - 期間指定に応じた集計結果を返却

### 3-2. Formオブジェクト
なし（シンプルなGETパラメータのため）

### 3-3. UseCase
- リポジトリ名/ファイルパス: zelda-action4th/app/usecases/push_fanships/contents/usage_status_usecase.rb
- ビジネスロジック:
  1. コンテンツの存在確認
  2. アクセス権限の確認
  3. 配信履歴の集計
  4. 成功率・クリック率の計算
  5. 期間別の統計データ生成
- データベース操作:
  - PushFanships::Delivery.where(content_id: id)
  - 集計関数（COUNT、SUM、AVG）の使用
  - 日付別グループ化

### 3-4. Service
- リポジトリ名/ファイルパス: zelda-action4th/app/services/push_fanships/statistics_service.rb
- 処理内容:
  - 配信結果の集計ロジック
  - パフォーマンス指標の計算
  - グラフ表示用データの整形

### 3-5. Model
なし（集計データのため）

### 3-6. Viewオブジェクト
- リポジトリ名/ファイルパス: zelda-action4th/app/views/push_fanships/contents/usage_status.json.jbuilder
- 処理内容: 利用状況データをJSON形式で返却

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