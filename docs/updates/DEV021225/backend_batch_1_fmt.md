## 1. 処理概要

EMRジョブ（kirby-recommend-calc4th）におけるSnowflakeへの接続認証方式を、パスワード認証からRSAキーペア認証に変更する。
AWS Secrets Managerに格納された秘密鍵とパスフレーズを取得し、PKCS#8形式の暗号化秘密鍵を復号化してSnowflakeへの認証を行う。

## 2. バッチ処理詳細設計

- **起動形式**: トリガー起動

### 2-1. 定刻起動の場合は以下を記載

該当なし

### 2-2. トリガー起動の場合は以下を記載

認証形式の変更のみで起動方式に変更はないので割愛

## 3. モジュール設計

### 3-1. メインクラス（既存の修正）

- **リポジトリ名/ファイルパス**: kirby-recommend-calc4th/src/main/scala/com/fsbdash4/recommend/processing/common/CommonBase.scala
- **処理内容**:
  - snowflakeOptionsメソッドの修正
  - パスワード認証からキーペア認証への切り替え
  - SnowflakeKeyPairAuthクラスを呼び出して秘密鍵を取得

### 3-2. 認証処理クラス（新規作成）

- **リポジトリ名/ファイルパス**: kirby-recommend-calc4th/src/main/scala/com/fsbdash4/recommend/processing/common/SnowflakeKeyPairAuth.scala
- **ビジネスロジック**:
  - AWS Secrets Managerから秘密鍵とパスフレーズを取得
  - PKCS#8形式の暗号化秘密鍵を復号化
  - Snowflake Spark Connector用にBase64形式に変換（PEMヘッダー除去）
  - ConcurrentHashMapによりキャッシュ管理
- **外部アクセス**:
  - AWS Secrets Manager API（GetSecretValue）
  - Bouncy Castleライブラリによる暗号処理

### 3-3. 設定ファイル

- **リポジトリ名/ファイルパス**: kirby-recommend-calc4th/src/main/resources/application.*.conf
- **処理内容**:
  - snowflake.privateKeySecretArn設定の追加
  - snowflake.password設定の削除

### 3-4. ビルド設定

- **リポジトリ名/ファイルパス**: kirby-recommend-calc4th/build.sbt
- **処理内容**:
  - 依存ライブラリの追加
    - Bouncy Castle (bcprov-jdk18on, bcpkix-jdk18on) 1.81
    - AWS SDK Secrets Manager 1.12.788
    - Gson 2.10.1

### 3-5. テストクラス（新規作成）

- **リポジトリ名/ファイルパス**: kirby-recommend-calc4th/src/test/scala/com/fsbdash4/recommend/processing/common/SnowflakeKeyPairAuthSpec.scala
- **処理内容**:
  - 実際のPKCS#8暗号化鍵を使用した復号化テスト
  - エラーケースのテスト（間違ったパスフレーズ、無効なPEM形式）
  - キャッシュ機能の動作確認テスト

## 4. 考慮事項

### 4-1. パフォーマンス

- **チェック内容**
  - 要求されるパフォーマンスは満たせているか？
  - 大量のリソース（履歴テーブルなど）が無制限に増えることはないか
  - 扱うリソースの数が多い場合、追加読込などの対応が入っているか

- **検討要否**
  要

- **理由 / 対応内容**
  - **キャッシュ機構の実装**: ConcurrentHashMapを使用して、同一JVMプロセス内で秘密鍵をメモリキャッシュ。初回アクセス時のみAWS Secrets Managerにアクセスし、以降はキャッシュから取得
  - **遅延初期化**: Snowflakeを初めてアクセスするタイミングでSecrets Managerへアクセスする
  - **スレッドセーフ**: 複数のSparkタスクから同時アクセスされても安全な実装（ConcurrentHashMap使用）
  - **メモリ使用量**: キャッシュデータは秘密鍵とBase64文字列のみで数KB程度。JVMプロセス終了時に自動解放

### 4-2. 権限

- **チェック内容**
  - 必要な権限制御が行われているか？
  - アプリ権限、個別権限の考慮が必要か
  - オプションアプリが未契約の場合の考慮は必要か
  - ネットワークタブで見えては行けない情報が見えていないか？

- **検討要否**
  要

- **理由 / 対応内容**
  - EMRにSecrets Managerへのアクセス権限の追加が必要
  - **IAMロール権限**: EMR実行ロールにSecrets Manager読み取り権限（secretsmanager:GetSecretValue）を付与
  - **秘密鍵の保護**: AWS Secrets Managerで暗号化保存、IAMによるアクセス制御
