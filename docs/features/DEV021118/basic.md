# 【新規機能基本設計書】DEV021118_配信管理・権限管理機能

## 1. 開発対象情報
<details>
<summary>クリックして展開/折りたたみ</summary>

### 1-1. 基本情報
- 開発対象ID: DEV021118

- タイトル: 配信管理・権限管理機能

- 仕様書: https://docs.google.com/spreadsheets/d/1pBMNyVGW0ru5nxDrUOq3bNWChvrN9B-Kap6DY7gXmkc/edit?gid=2142772979#gid=2142772979

- XD: https://xd.adobe.com/view/9689e135-c764-462e-91dd-2d4837743e2d-c3da/screen/e0507973-5512-4fd3-a840-333c998c9d08/

### 1-2. 開発の目的
配信設定に利用するデータファイルの更新が詰まったり、インシデントが発生した際に配信を停止する必要がある。

現在は輪番チームがサーバーを確認し配信停止する一覧を手作業で作成しているが、以下の課題がある

- 現在の運用ではオペミスなどが発生しやすい
- 今後輪番チームを外注化することを踏まえ、対応難易度を下げたい

これらの課題を解決するため、SysAdminの管理画面から全アカウントの配信設定を管理し、

緊急時に一括で配信を停止・再開する機能を提供することで、システム全体の運用管理を効率化し、オペレーションリスクを軽減する。

### 1-3. 改修概要

<details>
<summary>1. 配信設定一覧表示機能</summary>

#### 概要
全アカウントの配信設定を一元管理する画面の実装。

運用中／停止中の配信を効率的に表示・検索する機能を提供。

#### アーキテクチャ構成図
```mermaid
graph TD
    A[ブラウザ] --> B[sysadmin4th]
    
    subgraph "データ取得処理"
        F[運用中<br/>タイミング決定済み配信]
        G[運用中<br/>タイミング未決定配信]
        H[停止中配信]
    end
    
    B --> F
    B --> G
    B --> H
    
    F --> D[(common-batch DB)]
    F --> E[(auth DB)]
    G --> C[(action DB)]
    G --> E
    H --> C
    H --> E
    
    subgraph "テーブル構成"
        I[scenario_schedules<br/>+配信設定名カラム追加]
        J[unscheduled_scenarios<br/>新設テーブル]
        K[stopped_scenarios<br/>新設テーブル]
        L[accounts<br/>既存テーブル]
    end
    
    D -.-> I
    C -.-> J
    C -.-> K
    E -.-> L
```

#### データモデル図
```mermaid
erDiagram
    %% action common-batch DB
    scenario_schedules {
        bigint id PK
        bigint account_id "※auth DBのaccounts.idを参照"
        string scenario_name "追加"
        string trigger_type
        json schedule_info
        datetime next_run_at
        string status
        datetime created_at
        datetime updated_at
    }
    
    unscheduled_scenarios {
        bigint id PK
        bigint account_id "※auth DBのaccounts.idを参照"
        string scenario_name
        string trigger_type
        string status
        datetime created_at
        datetime updated_at
    }
    
    stopped_scenarios {
        bigint id PK
        bigint account_id "※auth DBのaccounts.idを参照"
        string scenario_name
        string trigger_type
        datetime stopped_at
        string stopped_by
        datetime created_at
        datetime updated_at
    }
    
    %% auth DB
    accounts {
        bigint id PK
        string name
        string status
    }
```

</details>

<details>
<summary>2. 配信の一括ステータス更新機能</summary>

#### 概要
インシデント発生時やデータファイル更新の詰まりが発生した際に、従来の手作業による配信停止対応を自動化する機能。

複数の配信設定を一括で停止・再開できることで、緊急時の対応時間を大幅に短縮し、オペミスのリスクを排除する。

SNS/SQSを使用した非同期処理により、大量の配信設定に対しても安全で確実な配信制御を実現。

#### アーキテクチャ構成図
```mermaid
graph TD
    A[ブラウザ] --> B[sysadmin4th]
    
    subgraph "一括更新処理"
        C[配信停止/再開指示]
        D[メッセージ発行]
    end
    
    B --> C
    C --> D
    D --> E{AWS SNS}
    
    subgraph "メッセージキュー"
        F1{AWS SQS<br/>action-queue}
        F2{AWS SQS<br/>platform-queue}
    end
    
    E --> F1
    E --> F2
    
    subgraph "バッチ処理"
        G[action4th-batch<br/>配信ステータス更新]
        H[platform4th-batch<br/>承認キャンセル]
    end
    
    F1 --> G
    F2 --> H
    
    G --> I[(action DB)]
    H --> J[(platform DB)]
    
    subgraph "テーブル構成"
        K[scenario_schedules<br/>ステータス更新]
        L[unscheduled_scenarios<br/>ステータス更新]
        M[stopped_scenarios<br/>レコード追加/削除]
        N[scenario_administrative_histories<br/>履歴記録（新設）]
        O[approval_requests<br/>ステータス更新]
    end
    
    I -.-> K
    I -.-> L
    I -.-> M
    I -.-> N
    J -.-> O
```

#### データモデル図
```mermaid
erDiagram
    scenario_administrative_histories {
        bigint id PK
        bigint account_id FK
        string scenario_id
        string action "start/stop"
        string performed_by
        json details
        datetime created_at
    }
    
    sqs_message {
        string message_id
        string action "start/stop"
        array scenario_ids
        string performed_by
        datetime timestamp
    }
    
    scenario_administrative_histories }o--|| accounts : belongs_to
```

</details>

<details>
<summary>3. 権限管理機能</summary>

#### 概要
ロールベースのアクセス制御（RBAC）の実装。ユーザーごとの操作権限の細かい設定を可能にする。

#### アーキテクチャ構成図
```mermaid
graph TD
    A[ブラウザ] --> B[sysadmin4th]
    
    subgraph "権限管理処理"
        C[ロール管理]
        D[ユーザー権限設定]
    end
    
    B --> C
    B --> D
    
    C --> E[(sysadmin DB)]
    D --> E
    
    subgraph "テーブル構成"
        F[sys_roles<br/>権限グループ（新設）]
        G[sys_user_roles<br/>ユーザー権限紐付け（新設）]
    end
    
    E -.-> F
    E -.-> G
```

#### データモデル図
```mermaid
erDiagram
    sys_roles {
        bigint id PK
        string name
        string description
        json permissions
        datetime created_at
        datetime updated_at
    }
    
    sys_user_roles {
        bigint id PK
        bigint user_id FK
        bigint role_id FK
        datetime created_at
        datetime updated_at
    }
    
    users {
        bigint id PK
        string email
        string name
    }
    
    sys_user_roles }o--|| sys_roles : has
    sys_user_roles }o--|| users : belongs_to
```

</details>

<details>
<summary>4. 運用履歴表示機能</summary>

#### 概要
配信制御操作の履歴を記録・表示する機能。監査証跡として利用可能。

#### アーキテクチャ構成図
```mermaid
graph TD
    A[ブラウザ] --> B[sysadmin4th]
    
    subgraph "履歴表示処理"
        C[履歴データ取得]
        D[アカウント情報結合]
        E[ユーザー情報結合]
    end
    
    B --> C
    C --> D
    D --> E
    
    C --> F[(action DB)]
    D --> G[(auth DB)]
    E --> H[(sysadmin DB)]
    
    subgraph "テーブル構成"
        I[scenario_administrative_histories<br/>操作履歴（既存）]
        J[accounts<br/>アカウント名取得（既存）]
        K[users<br/>操作者名取得（既存）]
    end
    
    F -.-> I
    G -.-> J
    H -.-> K
```

#### データモデル図
```mermaid
erDiagram
    scenario_administrative_histories {
        bigint id PK
        bigint account_id FK
        string scenario_id
        string action
        string performed_by
        json details
        datetime created_at
    }
    
    accounts {
        bigint id PK
        string name
    }
    
    users {
        bigint id PK
        string email
        string name
    }
    
    scenario_administrative_histories }o--|| accounts : belongs_to
    scenario_administrative_histories }o--|| users : performed_by
```

</details>

</details>

## 2. 改修一覧

<details>
<summary>1. 配信設定一覧表示機能</summary>

### フロントエンド改修
- 配信設定一覧画面の実装
  - 運用中／停止中タブ切り替え
  - アカウント名・配信名での検索機能
  - ページネーション（デフォルト50件、最大100件）
- 配信設定詳細表示モーダルの実装
  - セグメント情報表示
  - トリガー条件表示
  - 配信内容プレビュー

### バックエンドAPI改修
- 配信一覧取得API
  - `/ajax/delivery_scenarios` (GET)
  - パラメータ: 
    - status: 運用中(active)/停止中(stopped)
    - limit: 表示件数（デフォルト50、最大100）
    - offset: 開始位置
    - order_by: ソート項目（account_name, scenario_name, next_run_at等）
    - direction: ソート順（asc/desc）
    - filter_value: 検索文字列（アカウント名・配信名）
  - レスポンス: 
    - scenarios: 配信設定リスト
    - total_count: 総件数
    - has_more: 次ページの有無
- 配信詳細取得API
  - `/ajax/delivery_scenarios/:id` (GET)
  - レスポンス: 配信設定詳細（セグメント情報、トリガー条件、配信内容等）

### データベース改修
- action共通DBへのテーブル追加
  - `unscheduled_scenarios`: 即時配信・イベントトリガー配信管理用
  - `stopped_scenarios`: 停止中配信管理用
- 既存テーブルの改修
  - `scenario_schedules`に`scenario_name`カラム追加
  - `scenario_schedules`の作成ロジック変更（48時間以内の予定を事前作成）

### その他の改修
- 配信設定の作成・更新時に`unscheduled_scenarios`へのレコード登録処理追加
- 配信停止時に`stopped_scenarios`へのレコード移動処理追加

</details>

<details>
<summary>2. 配信の一括ステータス更新機能</summary>

### フロントエンド改修
- 一括操作UI
  - チェックボックスによる複数選択
  - 全選択／全解除機能
  - 一括停止／一括再開ボタン
- 確認ダイアログ
  - 影響範囲の表示（選択件数、アカウント一覧）
  - 操作理由の入力欄

### バックエンドAPI改修
- 配信一括更新API
  - `/ajax/delivery_scenarios/bulk_update` (POST)
  - リクエスト: 
    - scenario_ids: 対象配信IDの配列
    - action: stop（停止）/start（再開）
    - reason: 操作理由
  - 処理: SNSへのメッセージ発行

### インフラ・外部サービス連携
- AWS SNSトピックの作成
  - トピック名: `sysadmin-scenario-control`
  - メッセージ属性: action、scenario_ids、performed_by、reason
- AWS SQSキューの作成
  - `sysadmin-scenario-control-action`: action4th-batch用
  - `sysadmin-scenario-control-platform`: platform4th-batch用
- IAMロールの権限設定
  - SNS publish権限
  - SQS consume権限

### バッチ処理改修
- action4th-batch
  - SQSポーリング処理の追加（5秒間隔）
  - 配信ステータス更新処理（scenario_schedules、unscheduled_scenarios）
  - stopped_scenariosへのレコード追加／削除
  - scenario_administrative_historiesへの履歴登録
- platform4th-batch
  - SQSポーリング処理の追加（5秒間隔）
  - 承認依頼ステータスのキャンセル処理

### データベース改修
- action DBへのテーブル追加
  - `scenario_administrative_histories`: 操作履歴管理用

</details>

<details>
<summary>3. 権限管理機能</summary>

### フロントエンド改修
- 権限管理画面の実装
  - ロール一覧表示
  - ロール作成／編集／削除
  - 権限項目のチェックボックス選択
- ユーザー権限設定画面
  - ユーザー一覧表示
  - ロール割り当て機能

### バックエンドAPI改修
- 配信管理権限API（新規）
  - `/ajax/delivery_management_roles` (GET) - 配信管理ロール一覧取得
  - `/ajax/delivery_management_roles` (POST) - 配信管理ロール作成
  - `/ajax/delivery_management_roles/:id` (PUT) - 配信管理ロール更新
  - `/ajax/delivery_management_roles/:id` (DELETE) - 配信管理ロール削除
- ユーザー配信管理権限API（新規）
  - `/ajax/delivery_management_roles/:id/users` (GET) - ロールに所属するユーザー一覧
  - `/ajax/user_delivery_permissions/regist` (POST) - ユーザーへの権限割り当て
  - `/ajax/user_delivery_permissions/:user_id` (DELETE) - ユーザーの権限削除

### データベース改修
- sysadmin DBへのテーブル追加
  - `sys_roles`: 権限グループ定義
  - `sys_user_roles`: ユーザーと権限グループの紐付け

### ミドルウェア改修
- 認証・認可ミドルウェアの実装
  - リクエストごとの権限チェック
  - ロールベースアクセス制御（RBAC）

</details>

<details>
<summary>4. 運用履歴表示機能</summary>

### フロントエンド改修
- 運用履歴画面の実装
  - 履歴一覧表示（操作日時、操作者、対象配信、アクション）
  - フィルタリング機能（期間、操作者、アクション種別）
  - CSVダウンロード機能

### バックエンドAPI改修
- 運用履歴取得API
  - `/ajax/delivery_scenario_histories` (GET)
  - パラメータ: 
    - start_date: 開始日（YYYY-MM-DD）
    - end_date: 終了日（YYYY-MM-DD）
    - user_id: 操作者ID（オプション）
    - action: stop/start（オプション）
    - limit: 表示件数
    - offset: 開始位置
  - レスポンス: 履歴一覧、関連するアカウント・ユーザー情報
- 履歴エクスポートAPI
  - `/ajax/delivery_scenario_histories/export` (GET)
  - パラメータ: 上記と同じ（limit/offset除く）
  - レスポンス: CSV形式のファイルダウンロード

### データの結合処理
- scenario_administrative_historiesとaccountsテーブルの結合
- scenario_administrative_historiesとusersテーブルの結合
- 表示用データの整形処理

</details>

## 3. 非機能要件確認
<details>
<summary>クリックして展開/折りたたみ</summary>

### 3-1. パフォーマンス要件
- 配信一覧の表示
  - 初期表示: 3秒以内
  - ページング: 1秒以内
  - 大量データ（10万件以上）でも応答性能を維持
- 一括更新処理
  - 1000件の配信を5分以内に処理完了
  - 非同期処理により画面操作はブロックしない

### 3-2. 可用性要件
- SQSによる処理の保証
  - メッセージの重複排除
  - DLQ（Dead Letter Queue）による失敗時の対応
- トランザクション管理
  - 一括更新時の整合性保証

### 3-3. セキュリティ要件
- 権限管理
  - ロールベースアクセス制御（RBAC）
  - 操作ログの完全記録
- 監査証跡
  - 全ての配信制御操作を履歴として記録
  - 改ざん防止措置

### 3-4. 運用性要件
- 監視
  - SQSのメッセージ滞留監視
  - エラー発生時のアラート通知
- バックアップ
  - 履歴データの長期保管（1年以上）

</details>

## 4. 運用対応一覧
<details>
<summary>クリックして展開/折りたたみ</summary>

### 4-1. 監視設定
- SQSメッセージ数の監視
  - 閾値: 1000件以上で警告
  - DLQメッセージ発生時に即時アラート
- バッチ処理の監視
  - 処理遅延の検知（5分以上）
  - エラー率の監視（1%以上で警告）

### 4-2. アラート設定
- 配信一括停止実行時の通知
  - Slackへの通知
  - 影響範囲の自動レポート
- 権限変更時の通知
  - 管理者権限の付与・剥奪時

### 4-3. 定期メンテナンス
- 履歴データのアーカイブ（月次）
- 不要なシナリオデータのクリーンアップ（週次）

</details>

## 5. 設計チェック観点
<details>
<summary>クリックして展開/折りたたみ</summary>

### 5-1. データベースのスキーマ変更があるか？
- migrationに時間がかからないか？
- 互換性はあるか？

**対応要否** 要

**対応内容/理由** 
- 新規テーブル追加のため、既存データへの影響なし
- `scenario_schedules`へのカラム追加は、デフォルト値を設定し後方互換性を確保
- インデックス作成は営業時間外に実施

### 5-2. キュー（taskテーブルや、SQS/Redisの値など）の中身や形式の変更は含まれるか？
- 処理に互換性があるか？
- リリース手順に問題はないか？

**対応要否** 要

**対応内容/理由**
- 新規SQSキューのため既存処理への影響なし
- メッセージフォーマットはバージョニングを実装
- バッチ側を先にデプロイし、API側は後からデプロイ

### 5-3. APIインターフェースの変更は含まれるか？
- 処理に互換性があるか？
- リリース手順に問題はないか？
- 変更対象のAPIの利用箇所を洗い出し、検討できているか？

**対応要否** 要

**対応内容/理由**
- 新規APIエンドポイントのため既存APIへの影響なし
- 権限チェックミドルウェアを実装し、未認可アクセスを防止
- APIバージョニング（v1）を採用

### 5-4. 既存データへの考慮は不要か？
- データの修正が必要な場合、原則rakeタスクを実装しているか？（全環境で同じ処理を実行できるようになっているか？）

**対応要否** 要

**対応内容/理由**
- 既存の`scenario_schedules`データに対して`scenario_name`を設定するrakeタスクを実装
- 初期の権限設定用rakeタスクを実装
- dry-runモードで事前確認可能

### 5-5. 不要なファイルや設定を作成する処理はあるか、またその場合残り続けないか？
- 不要なDBのレコードや S3のファイルなどが残り続けないか
- ライフサイクルなどの上限が存在する設定が存在する場合は、上限抵触前に削除するようになっているか

**対応要否** 要

**対応内容/理由**
- 履歴データは1年経過後に自動アーカイブ
- 停止中シナリオは再開時に`stopped_scenarios`から削除
- 定期的なクリーンアップバッチを実装

### 5-6. [運用仕様書](https://docs.google.com/spreadsheets/d/1PlQ3RiQf0qeXmt3iz_SOuQno1ag4-QET4Y6fRbjnmKc/edit?gid=257114012#gid=257114012)の確認と反映
- ERRORやWARNログを追加する場合は、[エラーコードマスタ](https://docs.google.com/spreadsheets/d/1H4w4LwjCqUdTG8-l4-EsmmYPUBULboH_uvvc5y2UWZU/edit?gid=705425210#gid=705425210)にも追加しているか？
- 新規のサービスやインフラ、キュー管理を使用する場合、運用Tmに[監視実装依頼](https://docs.google.com/forms/d/e/1FAIpQLSdlAzFGZraQ0PtjcigcxuwOt6OcxcE3ADFTtEuGTc5W9j-F5g/viewform)を行なっているか？

**対応要否** 要

**対応内容/理由**
- 新規エラーコード（SYSADM-5001〜5099）をエラーコードマスタに追加予定
- SQS監視の実装依頼を提出予定
- 運用手順書の更新を実施

### 5-7. 外部サービスのAPIの確認
- 利用するAPIの仕様書を確認し、全てのパラメータの必要性や用途について確認をしているか？
- 仕様書に記載された内容とAPI仕様書に差異があったり疑問がある場合は、仕様チームとも擦り合わせを行ったか？
- エクスポネンシャルバックオフできる設計になっているか？
- リトライの結果、元の処理時間と実行時間が大幅にズレるということが無いか？

**対応要否** 不要

**対応内容/理由**
外部サービスAPIの利用なし（AWS サービスは SDK経由で利用）

### 5-8. 契約利用状況の実績集計の確認
- 実績集計の処理タイミングを決める際に、参照する実績のデータの更新タイミングを考慮しているか？
- 実績集計のタイミングが参照する実績データの更新タイミングよりも後になっていないと、前日実績が集計されないためその様になっているか？

**対応要否** 不要

**対応内容/理由**
契約利用状況の実績集計に関する処理は含まれない

### 5-9. 個人情報権限の考慮
- 個人情報設定に関連する改修を行う場合に、リレーション設定の対応有無を検討しているか？
- b→dashデータの場合、リレーション設定を設定した際に個人情報参照権限を設定するという仕様があるので、その考慮がもれていないか？

**対応要否** 要

**対応内容/理由**
- 配信設定情報に個人情報は含まれないが、アカウント情報との紐付けで注意が必要
- 権限管理でアカウント単位のアクセス制御を実装
- 個人情報を含む可能性のあるデータ（配信内容等）は詳細表示でのみ取得

### 5-10. 排他制御の確認
- 並列処理される処理において、十分な考慮がなされているか？
- redisなどによるロックの機構が実装されているか？
- データベースを同時に参照/更新する可能性がある場合に、データベースレベルでのロックの機構が実装されているか？
- ※短縮URLの発行処理で、ロックの機構が不十分だったために同一のURLを重複発行するというセキュリティインシデントが発生しているので、同様の事象が起きえないかどうかを十分考慮しているか？

**対応要否** 要

**対応内容/理由**
- 一括更新時はRedisによる分散ロックを実装
- SQSメッセージの重複排除設定を有効化
- データベース更新時は楽観的ロックを使用
- 配信ステータス更新は冪等性を保証する設計

</details>