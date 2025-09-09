# 【バックエンド_API仕様書】権限グループ管理API

## 1. 概要
**機能名**: 権限グループ管理  
**機能概要**: 権限グループ（ロール）とポリシーの管理、管理者の権限割り当てを行うAPI

### 1-1. 仕様変更履歴
- 権限グループに直接ユーザーを設定する仕様に変更（ユーザーグループ機能は廃止）
- ユーザーは1つの権限グループにのみ所属可能（重複設定不可）

## 2. API仕様

### 2-1. 権限グループ一覧取得API

#### 2-1-1. リクエスト

**URL**: `/ajax/roles`  
**Method**: GET  
**Authorization**: ログイン済みSysAdmin管理者

**リクエストパラメータ**: なし

#### 2-1-2. レスポンス

**レスポンスフォーマット**: JSON

**レスポンス項目**:
| 項目名 | 型 | 必須 | 説明 |
| --- | --- | --- | --- |
| roles | Array | ○ | 権限グループ配列 |
| roles[].id | Integer | ○ | 権限グループID |
| roles[].name | String | ○ | 権限グループ名 |
| roles[].is_admin | Boolean | ○ | 管理者権限フラグ |
| roles[].policies | Array | ○ | ポリシー配列 |
| roles[].policies[].id | Integer | ○ | ポリシーID |
| roles[].policies[].identifier | String | ○ | ポリシー識別子 |
| roles[].policies[].name | String | ○ | ポリシー名 |
| roles[].policies[].policy_level | String | ○ | ポリシーレベル (unused/nothing/read_only/edit) |
| roles[].administrators | Array | ○ | 管理者配列 |
| roles[].administrators[].id | Integer | ○ | 管理者ID |
| roles[].administrators[].name | String | ○ | 管理者名 |
| roles[].administrators[].username | String | ○ | ユーザー名 |
| roles[].administrators[].email | String | ○ | メールアドレス |
| roles[].administrators[].tel | String | ○ | 電話番号 |
| is_admin | Boolean | ○ | 現在のユーザーが管理者権限を持つか |

**レスポンス例**:
```json
{
  "roles": [
    {
      "id": 1,
      "name": "システム管理者",
      "is_admin": true,
      "policies": [
        {
          "id": 1,
          "identifier": "change_scenario_status",
          "name": "シナリオステータス変更",
          "policy_level": "edit"
        }
      ],
      "administrators": [
        {
          "id": 1,
          "name": "管理者A",
          "username": "admin_a",
          "email": "admin_a@example.com",
          "tel": "03-1234-5678"
        }
      ]
    }
  ],
  "is_admin": true
}
```

### 2-2. 権限グループ更新API

#### 2-2-1. リクエスト

**URL**: `/ajax/roles/{id}`  
**Method**: PATCH  
**Authorization**: ログイン済みSysAdmin管理者（管理者権限必須）

**リクエストパラメータ**:
| 項目名 | 型 | 必須 | 説明 |
| --- | --- | --- | --- |
| id | Integer | ○ | 権限グループID |
| name | String | × | 権限グループ名（変更可能） |
| policies | Array | × | ポリシー配列 |
| policies[].id | Integer | ○ | ポリシーID |
| policies[].policy_level | String | ○ | ポリシーレベル (unused/nothing/read_only/edit) |
| administrator_ids | Array | × | 管理者ID配列 |

**機能説明**:
- 権限グループの名称変更、ポリシー設定、管理者割り当てを更新できる
- nameパラメータで権限グループ名を変更可能（1-255文字）
- 名前の重複時は自動的に連番付与で一意性を保証
- ユーザー（管理者）は1つの権限グループにのみ所属可能
  - 他の権限グループに既に所属しているユーザーを追加しようとした場合、既存の所属関係を削除して新しい権限グループに移動

**リクエスト例**:
```json
{
  "id": 1,
  "name": "運用管理者",
  "policies": [
    {
      "id": 1,
      "policy_level": "edit"
    },
    {
      "id": 2,
      "policy_level": "read_only"
    }
  ],
  "administrator_ids": [1, 2, 3]
}
```

#### 2-2-2. レスポンス

**成功時**:
- ステータスコード: 200 OK
- レスポンス: 空のJSON（{}）

**エラー時**:
- ステータスコード: 422 Unprocessable Entity
- レスポンス:
```json
{
  "errors": {
    "name": ["を入力してください"],
    "administrator_ids": ["最低1名の管理者を設定してください"]
  }
}
```

### 2-3. ユーザー選択画面の制御仕様

#### 2-3-1. 選択可能ユーザーの条件
権限グループにユーザーを追加する際の選択画面では、以下の制御を実施：

| 条件 | 表示 | 選択可否 | 備考 |
| --- | --- | --- | --- |
| 未所属のユーザー | 表示 | 選択可能 | - |
| 同一権限グループに所属済み | 表示 | 選択不可（チェック済み） | 既に設定済みであることを明示 |
| 他の権限グループに所属済み | 表示 | 選択可能 | 選択時に警告メッセージ表示 |

#### 2-3-2. 警告メッセージ
他の権限グループに所属済みのユーザーを選択した場合：
```
「選択したユーザーは既に別の権限グループに所属しています。
このまま追加すると、既存の権限グループから削除されます。」
```

## 3. モジュール設計

### 3-1. Controller
- **リポジトリ名**: zelda-sysadmin4th
- **ファイルパス**: app/controllers/ajax/roles_controller.rb
- **クラス名**: Ajax::RolesController
- **主な責務**
  - リクエストの受付とUseCaseへの委譲
  - レスポンスの返却
- **メソッド**
  - index: 権限グループ一覧取得
  - update: 権限グループ更新

### 3-2. UseCase

#### 3-2-1. Roles::IndexUsecase
- **リポジトリ名**: zelda-sysadmin4th
- **ファイルパス**: app/usecases/roles/index_usecase.rb
- **クラス名**: Roles::IndexUsecase
- **主な責務**
  - 権限グループ一覧の取得とレスポンス生成
  - 現在の管理者の権限確認
- **メソッド**
  - call: ユースケース実行
  - roles_data: 全ロールデータの取得
  - role_policies_data: ロールのポリシーデータ取得
  - administrators_data: ロールに紐づく管理者データ取得
  - admin?: 管理者権限の確認

#### 3-2-2. Roles::UpdateUsecase
- **リポジトリ名**: zelda-sysadmin4th
- **ファイルパス**: app/usecases/roles/update_usecase.rb
- **クラス名**: Roles::UpdateUsecase
- **主な責務**
  - 権限グループの更新処理
  - バリデーション
  - 権限グループ名の重複回避処理
  - ポリシー設定の更新
  - 管理者割り当ての更新
- **メソッド**
  - call: ユースケース実行（トランザクション内で全更新を実行）
  - update_role_name: ロール名の更新（CreateNameServiceを使用して一意な名前を生成）
  - update_role_policies: ポリシー設定の更新（既存を削除後、新規作成）
  - update_administrator_roles: 管理者割り当ての更新（既存を削除後、新規作成）

### 3-3. Form
- **リポジトリ名**: zelda-sysadmin4th
- **ファイルパス**: app/forms/roles/update_form.rb
- **クラス名**: Roles::UpdateForm
- **主な責務**
  - 更新パラメータのバリデーション
  - 権限グループ名の検証
  - 管理者割り当ての検証

### 3-4. Concern Module

#### 3-4-1. AuthorizationSupport
- **リポジトリ名**: zelda-sysadmin4th
- **ファイルパス**: app/usecases/concerns/authorization_support.rb
- **モジュール名**: AuthorizationSupport
- **主な責務**
  - 権限判定の共通処理提供
  - ポリシーレベルの評価
- **メソッド**
  - available?: 指定ポリシーが利用可能か判定
    - identifierとpolicy_levelを受け取り、現在のユーザーの権限を確認
    - 管理者権限（is_admin）の場合は常にtrue
    - ポリシーレベルの比較: unused(0) < nothing(1) < read_only(2) < edit(3)
  - policy_map: 現在のユーザーのポリシーマップ取得
    - Admin4th::Sys::RolePolicyから現在のロールのポリシー一覧を取得
    - identifier => policy_level のハッシュを返却
  - current_role: 現在のユーザーのロール取得
  - administrator_role: 管理者権限情報取得
  - admin?: 管理者権限の有無を判定

### 3-5. Model

#### 3-5-1. Admin4th::Sys::Role
- **リポジトリ名**: fs-admin4thdb (gem)
- **ファイルパス**: lib/fs/admin4thdb/models/sys/role.rb
- **対応テーブル**: sysadmin DBのsys_rolesテーブル
- **主な機能**
  - 権限グループの管理
  - is_adminフラグで管理者権限を識別
- **関連**
  - has_many :role_policies
  - has_many :administrator_roles
  - has_many :administrators, through: :administrator_roles

#### 3-5-2. Admin4th::Sys::Policy
- **リポジトリ名**: fs-admin4thdb (gem)
- **ファイルパス**: lib/fs/admin4thdb/models/sys/policy.rb
- **対応テーブル**: sysadmin DBのsys_policiesテーブル
- **主な機能**
  - ポリシー（権限項目）の定義管理
  - identifierで機能を識別（例: change_scenario_status）
- **関連**
  - has_many :role_policies

#### 3-5-3. Admin4th::Sys::RolePolicy
- **リポジトリ名**: fs-admin4thdb (gem)
- **ファイルパス**: lib/fs/admin4thdb/models/sys/role_policy.rb
- **対応テーブル**: sysadmin DBのsys_role_policiesテーブル
- **主な機能**
  - ロールとポリシーの紐付け管理
  - policy_levelで権限レベルを管理
    - 0: unused（未使用）
    - 1: nothing（権限なし）
    - 2: read_only（読み取り専用）
    - 3: edit（編集可能）
- **関連**
  - belongs_to :role
  - belongs_to :policy

#### 3-5-4. Admin4th::Sys::AdministratorRole
- **リポジトリ名**: fs-admin4thdb (gem)
- **ファイルパス**: lib/fs/admin4thdb/models/sys/administrator_role.rb
- **対応テーブル**: sysadmin DBのsys_administrator_rolesテーブル
- **主な機能**
  - 管理者とロールの紐付け管理
  - 管理者は1つのロールを持つ
- **スコープ**
  - by_administrator: 管理者IDで検索
- **関連**
  - belongs_to :administrator
  - belongs_to :role

#### 3-5-5. Admin4th::Sys::Administrator
- **リポジトリ名**: fs-admin4thdb (gem)
- **ファイルパス**: lib/fs/admin4thdb/models/sys/administrator.rb
- **対応テーブル**: sysadmin DBのsys_administratorsテーブル
- **主な機能**
  - システム管理者情報の管理
  - ログイン認証用の情報保持
- **関連**
  - has_one :administrator_role
  - has_one :role, through: :administrator_role

### 3-6. Service
- **リポジトリ名**: zelda-sysadmin4th
- **ファイルパス**: app/services/roles/create_name_service.rb
- **クラス名**: Roles::CreateNameService
- **主な責務**
  - 権限グループ名の生成（デフォルト名の作成）
  - 重複しない名前の生成

### 3-7. レスポンス構築
- **責務**: UseCase内で直接レスポンスを構築
- **処理内容**
  - 権限グループ一覧: ロール、ポリシー、管理者情報を階層構造で返却
  - 更新結果: 成功時は空のレスポンス、エラー時はエラーメッセージ

## 4. 権限制御の実装方針

### 4-1. ポリシーベースの権限管理
- 各機能をポリシー（policy）として定義
- ポリシーにはidentifier（識別子）を設定
- 例: `change_scenario_status`（シナリオステータス変更）

### 4-2. 権限レベルの階層
1. **unused (0)**: 未使用
2. **nothing (1)**: 権限なし
3. **read_only (2)**: 読み取り専用
4. **edit (3)**: 編集可能

### 4-3. 権限判定の流れ
1. AuthorizationSupportモジュールのavailable?メソッドを呼び出し
2. 管理者権限（is_admin）を持つ場合は常に許可
3. そうでない場合、ポリシーマップから権限レベルを取得
4. 要求レベル以上の権限を持つか判定

### 4-4. 実装例
```ruby
# UseCaseでの使用例
class SomeUsecase < BaseUsecase
  include AuthorizationSupport
  
  def call
    return [:forbidden, { error: "権限がありません" }] unless available?(:change_scenario_status, :edit)
    
    # 処理実行
  end
end
```

## 5. 考慮事項

### 5-1. パフォーマンス
- **チェック内容**
  - 権限チェックがリクエストごとに発生しても問題ないか
  - ポリシーマップのキャッシュが適切に動作するか

- **検討要否**
  要

- **理由 / 対応内容**
  - AuthorizationSupportモジュール内でインスタンス変数によるメモ化を実装
  - 同一リクエスト内では権限情報を再取得しない

### 5-2. セキュリティ
- **チェック内容**
  - 権限のない操作が実行できないか
  - 権限昇格の脆弱性がないか

- **検討要否**
  要

- **理由 / 対応内容**
  - 全てのAPI実行時に権限チェックを実施
  - 管理者権限の更新は管理者権限を持つユーザーのみ可能
  - トランザクション内で権限更新を実行し、整合性を保証

### 5-3. 権限グループの削除制限
- **チェック内容**
  - 管理者が所属する権限グループを削除できないか
  - システム管理者グループの削除を防ぐ仕組みがあるか

- **検討要否**
  要

- **理由 / 対応内容**
  - 権限グループの削除機能は現時点では実装しない
  - 将来的に実装する場合は、所属管理者の確認と制限を追加

## 6. テーブル設計

### 6-1. sys_roles（権限グループ）
| カラム名 | 型 | 必須 | 説明 |
| --- | --- | --- | --- |
| id | int_unsigned | ○ | PK |
| name | string | ○ | 権限グループ名 |
| is_admin | boolean | ○ | 管理者権限フラグ |
| created_at | datetime | ○ | 作成日時 |
| updated_at | datetime | ○ | 更新日時 |
| deleted_at | datetime | × | 削除日時 |

### 6-2. sys_policies（ポリシー）
| カラム名 | 型 | 必須 | 説明 |
| --- | --- | --- | --- |
| id | int_unsigned | ○ | PK |
| name | string | ○ | ポリシー名 |
| identifier | string | ○ | ポリシー識別子 |
| created_at | datetime | ○ | 作成日時 |
| updated_at | datetime | ○ | 更新日時 |
| deleted_at | datetime | × | 削除日時 |

### 6-3. sys_role_policies（ロール・ポリシー紐付け）
| カラム名 | 型 | 必須 | 説明 |
| --- | --- | --- | --- |
| id | int_unsigned | ○ | PK |
| role_id | int_unsigned | ○ | 権限グループID |
| policy_id | int_unsigned | ○ | ポリシーID |
| policy_level | int | ○ | ポリシーレベル |
| created_at | datetime | ○ | 作成日時 |
| updated_at | datetime | ○ | 更新日時 |
| deleted_at | datetime | × | 削除日時 |

### 6-4. sys_administrator_roles（管理者・ロール紐付け）
| カラム名 | 型 | 必須 | 説明 |
| --- | --- | --- | --- |
| id | int_unsigned | ○ | PK |
| sys_administrator_id | int_unsigned | ○ | 管理者ID |
| role_id | int_unsigned | ○ | 権限グループID |
| created_at | datetime | ○ | 作成日時 |
| updated_at | datetime | ○ | 更新日時 |