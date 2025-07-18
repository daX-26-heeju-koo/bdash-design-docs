# 【新規機能基本設計書】 sysAdmin_SysAdminで、特定日に配信予定のシナリオ（メール、Line、Push etc...）の一覧を確認できる

## 1. 開発対象情報
<details>
<summary>クリックして展開/折りたたみ</summary>

### 1-1. 基本情報
- 開発対象ID: DEV021118

- タイトル: sysAdmin_SysAdminで、特定日に配信予定のシナリオ（メール、Line、Push etc...）の一覧を確認できる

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

過去、未来分の配信履歴も追加読み込みで表示可能。

特定アカウントの配信についてはステータス変更を制限する機能も含む。

#### アーキテクチャ構成図

```mermaid
flowchart TD
    subgraph TopLayer [" "]
        Browser["ブラウザ"] --> SysAdmin["sysadmin4th"]
    end
    
    subgraph DataProcess ["データ取得処理"]
        direction LR
        A1["運用中<br/>タイミング決定済み配信"]
        A2["運用中<br/>タイミング未決定配信"]
        A3["停止中配信"]
    end
    
    SysAdmin --> A1
    SysAdmin --> A2
    SysAdmin --> A3
    
    subgraph Tables ["テーブル構成"]
        direction LR
        subgraph BatchTables ["common-batch DB"]
            T1["scenario_schedules<br/>配信設定名カラム追加"]
            T2["scenario_schedules_bks<br/>配信設定名カラム追加"]
        end
        subgraph AuthTables ["auth DB"]
            T5["accounts<br/>既存テーブル"]
        end
        subgraph ActionTables ["action DB"]
            T3["unscheduled_scenarios<br/>新設テーブル"]
            T4["stopped_scenarios<br/>新設テーブル"]
        end
        subgraph SysAdminTables ["sysadmin DB"]
            T6["scenario_status_restricted_accounts<br/>新設テーブル"]
        end
    end
    
    A1 --> BatchTables
    A1 --> AuthTables
    A1 --> SysAdminTables
    
    A2 --> AuthTables
    A2 --> ActionTables
    A2 --> SysAdminTables
    
    A3 --> AuthTables
    A3 --> ActionTables
    
    %% スタイル設定で透明なサブグラフにする
    classDef invisible fill:transparent,stroke:transparent;
    class TopLayer invisible;
```

#### データモデル図

##### common-batch DB
```mermaid
erDiagram
    scenario_schedules {
        bigint id PK
        int_unsigned account_id
        int_unsigned scenario_id
        int_unsigned task_id
        string scenario_name "追加"
        string scenario_type
        string task_type
        tinyint_unsigned status
        tinyint_unsigned schedule_type
        datetime scheduled_time
        datetime started_at
        datetime finished_at
        text error_message
        datetime created_at
        datetime updated_at
    }
    
    scenario_schedule_bks {
        bigint id PK
        int_unsigned original_id
        int_unsigned account_id
        int_unsigned scenario_id
        string scenario_name "追加"
        string scenario_type
        string task_type
        tinyint_unsigned status
        datetime scheduled_time
        datetime started_at
        datetime finished_at
        datetime backuped_at
        text error_message
        datetime created_at
        datetime updated_at
    }
```

##### action DB
```mermaid
erDiagram
    unscheduled_scenarios {
        bigint id PK
        int_unsigned account_id
        string scenario_name
        int_unsigned updated_by
        datetime created_at
        datetime updated_at
    }
    
    stopped_scenarios {
        bigint id PK
        int_unsigned account_id
        string scenario_name
        int_unsigned updated_by
        datetime created_at
        datetime updated_at
    }
```

##### sysadmin DB
```mermaid
erDiagram
    scenario_status_restricted_accounts {
        bigint id PK
        int_unsigned account_id FK "※auth DBのaccounts.idを参照"
        int_unsigned registered_by FK "※sys_administrators.idを参照"
        datetime created_at
        datetime updated_at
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
        int_unsigned account_id FK
        string scenario_id
        string change_method "resume(再開)/suspend(停止)"
        int_unsigned user_id FK
        json details
        datetime created_at
    }
```

</details>

<details>
<summary>3. 権限管理機能</summary>

#### 概要
ユーザーごとの操作権限の細かい設定を可能にする。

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
        H[sys_policies<br/>権限定義（新設）]
        I[sys_role_policies<br/>ロール権限紐付け（新設）]
    end
    
    E -.-> F
    E -.-> G
    E -.-> H
    E -.-> I
```

#### データモデル図
```mermaid
erDiagram
    sys_roles {
        int_unsigned id PK
        string name
        string identifier
        datetime created_at
        datetime updated_at
        datetime deleted_at
    }
    
    sys_policies {
        int_unsigned id PK
        string name
        string identifier
        string menu
        int policy_type
        int order_by
        datetime created_at
        datetime updated_at
        datetime deleted_at
    }
    
    sys_role_policies {
        int_unsigned id PK
        int_unsigned role_id FK
        int_unsigned policy_id FK
        int policy_level "0:unused, 1:nothing, 2:read_only, 3:edit"
        datetime created_at
        datetime updated_at
        datetime deleted_at
    }
    
    sys_user_roles {
        int_unsigned id PK
        int_unsigned user_id FK
        int_unsigned role_id FK
        datetime created_at
        datetime updated_at
    }
    
    sys_administrators {
        int_unsigned id PK
        string email
        string name
        string status
        datetime created_at
        datetime updated_at
    }

    sys_user_roles }o--|| sys_roles : has
    sys_user_roles }o--|| sys_administrators : belongs_to
    sys_role_policies }o--|| sys_roles : belongs_to
    sys_role_policies }o--|| sys_policies : has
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
    end
    
    F -.-> I
    G -.-> J
```

#### データモデル図
```mermaid
erDiagram
    scenario_administrative_histories {
        bigint id PK
        int_unsigned account_id FK
        string scenario_id
        string change_method "resume(再開)/suspend(停止)"
        int_unsigned user_id FK "※sysadmin DBのsys_administrators.idを参照"
        json details
        datetime created_at
    }
    
    accounts {
        int_unsigned id PK
        string name
    }
    
    sys_administrators {
        int_unsigned id PK
        string email
        string name
        string status
    }
    
    scenario_administrative_histories }o--|| accounts : belongs_to
    scenario_administrative_histories }o--|| sys_administrators : performed_by
```

</details>

</details>

## 2. 改修一覧

### 2-1. 配信設定一覧表示機能
全アカウントの配信設定を一元管理する画面の実装

[詳細設計書へのリンク](#) ※実際の詳細設計書作成後にリンクを追加

### 2-2. 配信の一括ステータス更新機能
インシデント発生時に複数の配信設定を一括で停止・再開する機能

[詳細設計書へのリンク](#) ※実際の詳細設計書作成後にリンクを追加

### 2-3. 権限管理機能
ロールベースのアクセス制御（RBAC）の実装

[詳細設計書へのリンク](#) ※実際の詳細設計書作成後にリンクを追加

### 2-4. 運用履歴表示機能
配信制御操作の履歴を記録・表示する機能

[詳細設計書へのリンク](#) ※実際の詳細設計書作成後にリンクを追加

## 3. 非機能要件確認
<details>
<summary>クリックして展開/折りたたみ</summary>

### 3-1. 性能要件/負荷要件/限界要件
- 親レコードが50レコードある場合でも、配信一覧画面が2秒以内に開くこと
  - ※追加読み込みに関しても、2秒以内にレコードを表示すること
  - **実現アプローチ**:
    本機能では複数のテーブルからデータを取得し統合して表示する必要があるが、
    データベースやクエリの最適化により2秒以内の応答時間を実現する見込み。
    テスト時に性能要件を満たすことを確認する。

- メール配信/SMS配信/LINE配信/Push通知配信/シナリオ配信の、配信処理（配信起動時～ベンダーに到達するまでの時間）が、既存から劣化しない
  - 既存の時間は「【b→dash4.0】非機能要件一覧」参照
  - **実現アプローチ**:
    配信処理において、本改修による直接的な変更はないため、既存の配信パフォーマンスへの影響はない見込み。

### 3-2. 拡張性
- アカウント数が増加しても、サーバーの増強によって性能要件が担保できること
  - **実現アプローチ**:
    本機能は既存のシステムアーキテクチャに準拠した設計のため、
    アカウント数増加時もサーバー増設により対応可能。
    特定のサーバーに処理が集中しない設計とすることで、拡張性を確保する。

### 3-3. 移行性
- リリース前に作成された配信設定であっても、リリース後に配信一覧画面に表示されること
  - **実現アプローチ**:
    配信一覧画面は以下の3つのテーブルからデータを取得して表示する：
    - 定期配信：scenario_schedulesテーブル
    - 即時・イベント配信：unscheduled_scenariosテーブル
    - 停止中配信：stopped_scenariosテーブル
    
    既存のscenario_schedulesテーブルにscenario_nameカラムを追加し、
    既存データについてはscenarios/tasksテーブルから配信設定名を取得して設定するrakeタスクを実装する。
    また、既存の即時配信・イベント配信の設定をunscheduled_scenariosテーブルに、
    既存の停止中配信をstopped_scenariosテーブルに登録するrakeタスクを実装する。
    これらのrakeタスクにより、既存の全ての配信設定が適切なテーブルに格納され、一覧画面に表示される。

</details>

## 4. 運用対応一覧
なし

## 5. 設計チェック観点
<details>
<summary>クリックして展開/折りたたみ</summary>

### 5-1. データベースのスキーマ変更があるか？
- migrationに時間がかからないか？
- 互換性はあるか？

**対応要否** 要

**対応内容/理由**
- `scenario_schedules`へのカラム追加はレコード数が多いため、migrationに時間がかかる可能性がある
- デフォルト値を設定し後方互換性を確保する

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

### 5-4. 既存データへの考慮は不要か？
- データの修正が必要な場合、原則rakeタスクを実装しているか？（全環境で同じ処理を実行できるようになっているか？）

**対応要否** 要

**対応内容/理由**
- 既存の`scenario_schedules`データに対して`scenario_name`を設定するrakeタスクを実装
- 初期の権限設定用rakeタスクを実装

### 5-5. 不要なファイルや設定を作成する処理はあるか、またその場合残り続けないか？
- 不要なDBのレコードや S3のファイルなどが残り続けないか
- ライフサイクルなどの上限が存在する設定が存在する場合は、上限抵触前に削除するようになっているか

**対応要否** 要

**対応内容/理由**
- 履歴データは2年経過後に自動削除

### 5-6. [運用仕様書](https://docs.google.com/spreadsheets/d/1PlQ3RiQf0qeXmt3iz_SOuQno1ag4-QET4Y6fRbjnmKc/edit?gid=257114012#gid=257114012)の確認と反映
- ERRORやWARNログを追加する場合は、[エラーコードマスタ](https://docs.google.com/spreadsheets/d/1H4w4LwjCqUdTG8-l4-EsmmYPUBULboH_uvvc5y2UWZU/edit?gid=705425210#gid=705425210)にも追加しているか？
- 新規のサービスやインフラ、キュー管理を使用する場合、運用Tmに[監視実装依頼](https://docs.google.com/forms/d/e/1FAIpQLSdlAzFGZraQ0PtjcigcxuwOt6OcxcE3ADFTtEuGTc5W9j-F5g/viewform)を行なっているか？

**対応要否** 不要

**対応内容/理由**
新たに監視をする対象はないため

### 5-7. 外部サービスのAPIの確認
- 利用するAPIの仕様書を確認し、全てのパラメータの必要性や用途について確認をしているか？
- 仕様書に記載された内容とAPI仕様書に差異があったり疑問がある場合は、仕様チームとも擦り合わせを行ったか？
- エクスポネンシャルバックオフできる設計になっているか？
- リトライの結果、元の処理時間と実行時間が大幅にズレるということが無いか？

**対応要否** 不要

**対応内容/理由**
外部サービスAPIの利用はないため

### 5-8. 契約利用状況の実績集計の確認
- 実績集計の処理タイミングを決める際に、参照する実績のデータの更新タイミングを考慮しているか？
- 実績集計のタイミングが参照する実績データの更新タイミングよりも後になっていないと、前日実績が集計されないためその様になっているか？

**対応要否** 不要

**対応内容/理由**
契約利用状況の実績集計に関する処理は含まれないため

### 5-9. 個人情報権限の考慮
- 個人情報設定に関連する改修を行う場合に、リレーション設定の対応有無を検討しているか？
- b→dashデータの場合、リレーション設定を設定した際に個人情報参照権限を設定するという仕様があるので、その考慮がもれていないか？

**対応要否** 要

**対応内容/理由**
- 個人情報設定に関連する改修は含まれないため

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
