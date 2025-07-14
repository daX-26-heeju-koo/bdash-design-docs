## 1. 変更概要
zelda-action4thにPush通知(FANSHIP)のコンテンツ管理機能を実装するため、新規コントローラー、モデル、サービス層を追加します。また、既存のルーティングを拡張してFANSHIP関連のエンドポイントを提供します。

## 2. 詳細

### 2-1. ルーティングの追加

**変更対象ファイルや処理の役割**
Rails アプリケーションのルーティング定義で、Push通知(FANSHIP)関連のエンドポイントを追加

**変更箇所（リポジトリ名/ファイルパス）**
zelda-action4th/config/routes.rb

**変更前**
Push通知(FANSHIP)関連のルーティングなし

**変更後**
```ruby
namespace :push_fanships do
  resources :clients, only: %i[index]
  resources :contents, only: %i[new create index show edit update destroy] do
    collection do
      get :action_contents
      put :bulk_archive
      put :bulk_unarchive
      get :usage_status
      post :copy
      post :test_deliver
    end
    member do
      get :logs
      get :preview
    end
  end
end
```

### 2-2. コントローラーの実装

**変更対象ファイルや処理の役割**
Push通知(FANSHIP)コンテンツのCRUD操作を提供するコントローラー

**変更箇所（リポジトリ名/ファイルパス）**
zelda-action4th/app/controllers/push_fanships/contents_controller.rb（新規作成）

**変更前**
該当ファイルなし

**変更後**
- 主要アクション：
  - `index`: コンテンツ一覧の取得（フォルダ階層、検索、ページネーション対応）
  - `new/create`: 新規コンテンツ作成
  - `edit/update`: コンテンツ編集
  - `destroy`: コンテンツ削除（論理削除）
  - `bulk_archive/bulk_unarchive`: 一括アーカイブ操作
  - `copy`: コンテンツ複製
  - `test_deliver`: テスト配信
  - `preview`: プレビュー用データ取得
  - `logs`: 更新履歴取得
  - `usage_status`: 利用状況取得

### 2-3. モデルの追加

**変更対象ファイルや処理の役割**
Push通知(FANSHIP)のデータモデル定義

**変更箇所（リポジトリ名/ファイルパス）**
- zelda-action4th/app/models/push_fanships/base.rb（新規作成）
- zelda-action4th/app/models/push_fanships/content.rb（新規作成）
- zelda-action4th/app/models/delivery4th/push_fanship_client.rb（新規作成）
- zelda-action4th/app/models/delivery4th/push_fanship_delivery.rb（新規作成）

**変更前**
該当モデルなし

**変更後**
- `PushFanships::Base`: 共通設定（テーブル名プレフィックス、DB接続）
- `PushFanships::Content`: コンテンツ情報
  - 属性：name, message, notice_title, notice_message, notice_image_url, notice_redirect_url
  - バリデーション：name必須、message最大240文字
  - スコープ：active（論理削除対応）、by_folder、searchable
- `Delivery4th::PushFanshipClient`: FANSHIPクライアント設定
- `Delivery4th::PushFanshipDelivery`: 配信情報

### 2-4. フォームオブジェクトの実装

**変更対象ファイルや処理の役割**
コンテンツ作成・更新時のパラメータ検証とデータ整形

**変更箇所（リポジトリ名/ファイルパス）**
- zelda-action4th/app/forms/push_fanships/contents/create_form.rb（新規作成）
- zelda-action4th/app/forms/push_fanships/contents/update_form.rb（新規作成）
- zelda-action4th/app/forms/push_fanships/contents/test_deliver_form.rb（新規作成）

**変更前**
該当フォームなし

**変更後**
- パラメータのstrong parameters定義
- カスタムバリデーション実装
- ネストしたパラメータの処理（フォルダ情報など）
- テスト配信用の特別なバリデーション

---

## 3. 考慮事項

### 3-1. パフォーマンス

- **チェック内容**  
  - 要求されるパフォーマンスは満たせているか？  
  - 大量のリソース（履歴テーブルなど）が無制限に増えることはないか？  
  - 扱うリソースが多い場合、追加読込の対応が入っているか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  - コンテンツ一覧はページネーション実装（1ページ20件）
  - 検索処理はインデックスを活用（name、folder_id）
  - 更新履歴は最新100件に制限
  - N+1問題回避のためincludes使用

---

### 3-2. 権限

- **チェック内容**  
  - 必要な権限制御が行われているか？  
  - アプリ権限や個別権限の考慮が必要か？  
  - オプションアプリ未契約時の考慮がされているか？  
  - ネットワークタブで見えてはならない情報が見えていないか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  - `p_push_notification_fanship`権限チェックを全アクションで実施
  - FANSHIPクライアントの契約状態確認
  - アカウント間のデータ分離（current_account経由でのアクセス）
  - APIレスポンスに機密情報（パスワード等）を含めない