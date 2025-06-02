## **1. 概要**

- **画面名**: （例: データファイル管理画面）
- **URL**: `/workspaces/:account_id/data_files`
- **主な機能**: （画面で提供する主要な機能を記載）
- **起動トリガー**: （例: メニューから遷移 / API のレスポンスで表示）

## **2. コンポーネント構成**
<!-- 画面を構成するコンポーネントの親子関係を示す -->
- **親コンポーネント**: `DataFilePage`
  - `Header`（ヘッダー）
  - `Sidebar`（サイドバー）
  - `MainContent`
    - `DataFileList`（データファイル一覧）
      - `DataFileItem`（データファイルの個別項目）
    - `DataFileForm`（新規作成・編集フォーム）
    - `Pagination`（ページネーション）

## **3. API 連携**
<!-- フロントエンドとバックエンドのやりとりを記載 -->
- **使用する API**:
  - `GET /api/v1/workspaces/:account_id/data_files`（一覧取得）
  - `PATCH /api/v1/workspaces/:account_id/data_files/:data_file_id`（更新）
  - `DELETE /api/v1/workspaces/:account_id/data_files/:data_file_id`（削除）
- **エラーハンドリング**:
  - `400`: バリデーションエラー時にエラーメッセージを表示
  - `401`: 認証エラー時はログイン画面へリダイレクト
  - `500`: サーバーエラー時はエラーダイアログを表示

## **4. 備考**
<!-- 実装時の注意点や特別な処理について記載 -->
- 編集後のリロードは最小限にし、部分的にデータを更新する

## **5. 参考**
<!-- 関連する仕様やドキュメントへのリンクを記載 -->
- [関連 API 設計](https://github.com/f-scratch/dx-kpiee/blob/main/backend/rails/spec/schemas/data_file_show.json)