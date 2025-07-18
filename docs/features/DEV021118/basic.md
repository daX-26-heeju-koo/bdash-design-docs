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
- 全アカウントの配信設定を以下の構成で一覧として表示できる
  - 運用中
    - 配信タイミング決定済み (scenario_schedulesにレコードあり)
    - 配信タイミング未決定 (scenario_schedulesにレコード無し)
  - 停止中
- 特定アカウントの配信についてはステータス変更をできないようにする(非活性化する)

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
            T3["managed_scenarios<br/>統合テーブル（statusカラムで状態管理）"]
        end
        subgraph SysAdminTables ["sysadmin DB"]
            T6["account_options<br/>新設テーブル（汎用）"]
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
(既存)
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
(新設)
```mermaid
erDiagram
    managed_scenarios {
        bigint id PK
        int_unsigned account_id
        int_unsigned scenario_id
        string scenario_name
        string scenario_type
        tinyint_unsigned status "1:運用中（未設定）, 2:停止中"
        string stop_reason "停止理由（manual/error/expired/other）"
        int_unsigned stopped_by "停止実行者ID（手動停止時のみ）"
        datetime stopped_at "停止日時"
        int_unsigned updated_by
        datetime created_at
        datetime updated_at
    }
```

##### sysadmin DB
(新設)
```mermaid
erDiagram
    account_options {
        bigint id PK
        int_unsigned account_id
        string option_type "機能種別（scenario_status_restricted等）"
        text option_value "設定値（JSON形式で拡張可能）"
        int_unsigned created_by "※sys_administratorsのid"
        int_unsigned updated_by "※sys_administratorsのid"
        datetime created_at
        datetime updated_at
    }
```

</details>

<details>
<summary>2. 配信の一括ステータス更新機能</summary>

#### 概要
- 画面から運用停止/再開したい配信設定を選択し、SNSをpublishする
- action, platformそれぞれでポーリングできるSQSを発行し、それぞれタスク管理テーブルに登録する
- action4th-batch, platform4th-batchでタスクを実行する
- それぞれのタスク管理テーブルのレコードは、最終更新から3ヶ月で削除する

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
        subgraph "Step 1: SQSポーリング & タスク登録"
            G1[action4th-batch]
            G2[platform4th-batch]
        end

        subgraph "タスク管理DB"
           H[action DB<br/>change_scenario_status_tasks]
           I[platform DB<br/>cancel_approval_request_tasks]
        end

        subgraph "Step 2: タスク実行"
            J1[action4th-batch<br/>運用ステータス更新]
            J2[platform4th-batch<br/>承認依頼キャンセル]
        end
    end

    F1 --> G1
    F2 --> G2

    G1 --> H
    G2 --> I

    H --> J1
    I --> J2

    subgraph "データ更新"
        L[action DB<br/>シナリオ関連テーブル]
        M[platform DB<br/>承認依頼テーブル]
    end

    J1 --> L
    J2 --> M
```

#### データモデル図
(新設)
```mermaid
erDiagram
    change_scenario_status_tasks {
        bigint id PK
        varchar sqs_message_id
        int account_id
        varchar scenario_id
        text scenario_name
        varchar status "0: 処理前, 1: 処理中, 2: 処理完了, 9: 処理失敗"
        varchar target_status
        int sys_administrator_id
        varchar error_code
        text error_message
        datetime created_at
        datetime updated_at
    }

    cancel_approval_request_tasks {
        bigint id PK
        int account_id
        varchar scenario_id
        varchar status "0: 処理前, 1: 処理中, 2: 処理完了, 9: 処理失敗"
        varchar target_status
        int sys_administrator_id
        varchar error_code
        text error_message
        datetime created_at
        datetime updated_at
    }
```

</details>

<details>
<summary>3. 権限管理機能</summary>

#### 概要
権限グループに対してユーザーを登録し、権限設定を行えるようにする

#### アーキテクチャ構成図
```mermaid
graph TD
    A[ブラウザ] --> B[sysadmin4th]
    
    B --> E[(sysadmin DB)]
    
    subgraph "テーブル構成"
        F[sys_roles<br/>権限グループ（新設）]
        G[sys_administrators_roles<br/>ユーザー権限紐付け（新設）]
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
        int_unsigned role_id
        int_unsigned policy_id
        int policy_level "0:unused, 1:nothing, 2:read_only, 3:edit"
        datetime created_at
        datetime updated_at
        datetime deleted_at
    }
    
    sys_administrators_roles {
        int_unsigned id PK
        int_unsigned sys_administrator_id
        int_unsigned role_id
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

    sys_administrators_roles }o--|| sys_roles : has
    sys_administrators_roles }o--|| sys_administrators : belongs_to
    sys_role_policies }o--|| sys_roles : belongs_to
    sys_role_policies }o--|| sys_policies : has
```

</details>

<details>
<summary>4. 運用履歴表示機能</summary>

#### 概要
- 配信制御操作の履歴を表示する
- 履歴表示のモーダルを表示している間、10秒に1回レコードを更新する

#### アーキテクチャ構成図
```mermaid
graph TD
    A[ブラウザ] --> B[sysadmin4th]
    
    B --> F[(action DB)]
    B --> G[(auth DB)]
    
    subgraph "テーブル構成"
        I[change_scenario_status_tasks<br/>操作履歴（親切）]
        J[accounts<br/>アカウント名取得（既存）]
    end
    
    F -.-> I
    G -.-> J
```

</details>

</details>

## 2. 改修一覧
- 配信設定一覧表示
  - 配信設定一覧の画面実装
  - 配信一覧の取得ロジック実装
    - 運用中
      - 配信タイミングが決まっている配信 (時間指定トリガーなど)
        - common-batch DB の scenario_schedules と auth DB の accounts テーブルを付け合わせて取得する
        - 子レコードに関しては10件までは親レコードと同時に取得し、11件目以降は10件ずつ追加読み込みできるようにする
      - 配信タイミングが決まっていない配信 (即時配信メール/セグメント更新トリガー/イベントトリガー)
        - actionの共通DBにテーブル(unscheduled_scenarios)を新設し、auth DBのaccountsテーブルと付け合わせて取得する
        - unscheduled_scenarios におけるレコード作成処理は後述
    - 停止中
      - actionの共通DBにテーブル(stopped_scenarios)を新設し、auth DBのaccountsテーブルと付け合わせて取得する
  - 配信一覧で表示できるようにするための対応
    - 運用中
      - 配信タイミングが決まっている配信
        - scenario_schedules(及びbks)に、配信設定名を保持するためのカラムを追加する
        - scenario_schedules の作成ロジックを以下のように変更する
          - before: scenario_schedules に直近の配信予定のみしか作成していない
          - after: scenario_schedules に48時間以内の予定を作成しておく
          参考: https://github.com/f-scratch/zelda-action4th/pull/14361
      - 配信タイミングが決まっていない配信
        - actionの共通DBにテーブル(unscheduled_scenarios)を新設
        - 配信設定の編集やステータス変更などが行われた際にテーブルにレコードの追加や削除を行う
    - 停止中
      - actionの共通DBにテーブル(stopped_scenarios)を新設
      - 配信設定の編集やステータス変更などが行われた際にテーブルにレコードの追加や削除を行う
  - 配信設定詳細表示
    - 「詳細ボタン」クリック時に、配信設定の詳細(セグメント情報など)を表示するためのAPIを実装する
- 配信の一括ステータス更新
  - sysadminからSNSをpublishし、action4th-batchとplatform4th-batchがポーリングするためのSQSを発行する
    - action4th-batch
      - SQSをポーリングし、配信設定のステータスを更新
      - actionの共通DBにsysadminからの一括ステータス変更の履歴管理用テーブル(scenario_administrative_histories)を新設し、履歴を登録する
    - platform4th-batch
      - SQSをポーリングし、承認依頼のステータスをキャンセルする
- 権限管理
  - 権限管理用の画面を実装する
  - 権限管理用のテーブルを新設する
    - sys_roles (権限グループ)
    - sys_administrators_roles (ユーザーと権限グループの紐づけ)
  - 権限設定のcrud処理を実装する

- 運用開始/停止の履歴表示
  - 履歴画面実装
  - sysadminからの運用開始/停止の操作履歴を表示できるようにする

## 3. 非機能要件確認
<details>
<summary>クリックして展開/折りたたみ</summary>

### 3-1. 性能要件/負荷要件/限界要件
- 親レコードが50レコードある場合でも、配信一覧画面が2秒以内に開くこと
  - **実現アプローチ**:
    - 本機能ではアカウント横断での配信設定の情報を表示する必要があるが、アカウント共通DBのテーブルから取得できるように仕様調整しており、満たせる見込み

- メール配信/SMS配信/LINE配信/Push通知配信/シナリオ配信の、配信処理（配信起動時～ベンダーに到達するまでの時間）が、既存から劣化しない
  - 既存の時間は「【b→dash4.0】非機能要件一覧」参照
  - **実現アプローチ**:
    - 配信処理において、本改修による直接的な変更はないため、既存の配信パフォーマンスへの影響はない見込み
    - 念の為テストにおいて配信パフォーマンスの劣化が無いかは確認する

### 3-2. 拡張性
- アカウント数が増加しても、サーバーの増強によって性能要件が担保できること
  - **実現アプローチ**:
    - 配信停止処理や承認依頼のキャンセル処理は action4th-batch や platform4th-batch で行っているが、排他制御がされていてスケールアウトできるような構造になっているため、アカウント数の増加にも耐えられる見込み

### 3-3. 移行性
- リリース前に作成された配信設定であっても、リリース後に配信一覧画面に表示されること
  - **実現アプローチ**:
    - 配信一覧画面は以下の3つのテーブルからデータを取得して表示する：
      - 定期配信：scenario_schedules, scenario_schedule_bks テーブル
      - 即時・イベント配信：unscheduled_scenariosテーブル
      - 停止中配信：stopped_scenariosテーブル
    
    - リリース時に以下の対応を行う
      - scenario_schedules, scenario_schedule_bksに配信設定名を格納する
      - unscheduled_scenarios テーブルに、運用中かつscenario_schedulesにレコードの無い配信設定を登録する
      - stopped_scenarios テーブルに、運用停止中の配信設定を登録する

</details>

## 4. 運用対応一覧
### 4-1. タスク管理テーブルの監視
change_scenario_status_tasks, cancel_approval_request_tasks を監視し、
ステータスが処理中(1)かつ、最終更新から3時間以上経過しているレコードが存在した場合、
ステータスを処理待ち(0)に更新する。

ステータスが処理中(0)かつ、最終更新から3時間以上経過しているレコードが存在した場合、
調査依頼に上げる。
