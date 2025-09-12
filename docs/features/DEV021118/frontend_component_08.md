# 【詳細設計書】権限管理画面（authority_management/Index.vue）

## 1. 概要
### 1-1. インプット情報
- UIリンク: 権限管理画面
- 画面項目定義: 配信設定操作の権限管理

### 1-2. 処理概要
配信設定の操作権限を管理する画面。ロールベースのアクセス制御（RBAC）により、ユーザーごとに配信設定の閲覧・編集権限を設定できる。

## 2. コンポーネント設計

### 2-1. 構成図
```
Index.vue（権限管理）
├── Header部
│   ├── f-breadcrumb（パンくず）
│   └── f-admin-header-control（ヘッダーコントロール）
├── Tab部
│   └── f-frame-tab-slime（ロール管理/ユーザー管理）
├── Content部
│   ├── ロール管理タブ
│   │   ├── ロール一覧テーブル
│   │   └── 新規ロール作成ボタン
│   └── ユーザー管理タブ
│       ├── UserList.vue（ユーザー一覧）
│       └── AuthorityDetail.vue（権限詳細）
└── Modal部
    ├── SelectUserModal.vue（ユーザー追加）
    └── ロール編集モーダル
```

### 2-2. 関係図
```mermaid
graph TD
    A[Index.vue] --> B[UserList.vue]
    A --> C[AuthorityDetail.vue]
    A --> D[SelectUserModal.vue]
    A --> E[f-frame-tab-slime]
    A --> F[DxCellTable]
    A --> G[API通信]
```

### 2-3. 処理内容

#### 1. 初期化処理
- **コンポーネント名**: Index.vue
- **トリガー**: mounted()
- **処理内容**:
  1. ロール一覧の取得
  2. ユーザー一覧の取得
  3. 権限ポリシー一覧の取得
  4. 初期タブの設定
- **リポジトリ名/ファイルパス**: app/javascript/src/pages/authority_management/Index.vue

#### 2. タブ切り替え処理
- **コンポーネント名**: Index.vue
- **トリガー**: f-frame-tab-slimeのchange-tabイベント
- **処理内容**:
  1. 選択されたタブの識別（roles/users）
  2. 対応するデータの表示切り替え
  3. URLパラメータの更新
- **リポジトリ名/ファイルパス**: app/javascript/src/pages/authority_management/Index.vue

#### 3. ロール作成・編集処理
- **コンポーネント名**: Index.vue
- **トリガー**: 新規作成ボタンクリック、編集ボタンクリック
- **処理内容**:
  1. ロール編集モーダルの表示
  2. ロール名と権限設定の入力
  3. APIへの保存リクエスト
  4. 一覧の再取得
- **リポジトリ名/ファイルパス**: app/javascript/src/pages/authority_management/Index.vue

#### 4. ユーザー権限割り当て処理
- **コンポーネント名**: Index.vue
- **トリガー**: ユーザー追加ボタンクリック
- **処理内容**:
  1. SelectUserModal.vueの表示
  2. ユーザー選択
  3. ロールの割り当て
  4. APIへの保存リクエスト
- **リポジトリ名/ファイルパス**: app/javascript/src/pages/authority_management/Index.vue

#### 5. 権限詳細表示処理
- **コンポーネント名**: Index.vue
- **トリガー**: ユーザー行クリック
- **処理内容**:
  1. 選択されたユーザーの権限情報取得
  2. AuthorityDetail.vueへの情報渡し
  3. 権限マトリックスの表示
- **リポジトリ名/ファイルパス**: app/javascript/src/pages/authority_management/Index.vue

## 3. データバインディング

### 3-1. Props
なし（ルートコンポーネントのため）

### 3-2. Data
```javascript
data() {
  return {
    // 現在のタブ
    currentTab: 'roles', // 'roles' or 'users'
    
    // ロール管理
    roles: [],
    selectedRole: null,
    showRoleModal: false,
    
    // ユーザー管理
    users: [],
    selectedUser: null,
    showUserModal: false,
    
    // 権限ポリシー
    policies: [],
    
    // ローディング状態
    isLoading: {
      roles: false,
      users: false,
      policies: false
    },
    
    // ページネーション
    pagination: {
      roles: { page: 1, limit: 20, total: 0 },
      users: { page: 1, limit: 20, total: 0 }
    }
  }
}
```

### 3-3. Computed
```javascript
computed: {
  // ロールテーブルのヘッダー
  roleTableHeaders() {
    return [
      { title: 'ロール名', label: 'name', type: 'string', class: 'w-48' },
      { title: '識別子', label: 'identifier', type: 'string', class: 'w-48' },
      { title: '割り当て人数', label: 'user_count', type: 'number', class: 'w-32' },
      { title: '作成日', label: 'created_at', type: 'string', class: 'w-48' },
      { title: '操作', label: 'actions', type: 'actions', class: 'w-32' }
    ]
  },
  
  // 権限レベルの定義
  policyLevels() {
    return [
      { value: 0, label: '権限なし', icon: 'icon-x-circle', color: 'gray' },
      { value: 1, label: '閲覧のみ', icon: 'icon-eye', color: 'blue' },
      { value: 2, label: '編集可能', icon: 'icon-edit', color: 'green' }
    ]
  },
  
  // 配信管理関連のポリシー
  deliveryPolicies() {
    return this.policies.filter(p => p.menu === 'delivery_management')
  },
  
  // 現在のタブのデータ
  currentData() {
    return this.currentTab === 'roles' ? this.roles : this.users
  }
}
```

### 3-4. Methods
```javascript
methods: {
  // ロール一覧取得
  async fetchRoles() {
    this.isLoading.roles = true
    try {
      const response = await this.$axios.get('/ajax/authority/roles', {
        params: this.pagination.roles
      })
      this.roles = response.data.roles
      this.pagination.roles.total = response.data.total
    } catch (error) {
      this.$toast.error('ロール一覧の取得に失敗しました')
    } finally {
      this.isLoading.roles = false
    }
  },
  
  // ユーザー一覧取得
  async fetchUsers() {
    this.isLoading.users = true
    try {
      const response = await this.$axios.get('/ajax/authority/users', {
        params: this.pagination.users
      })
      this.users = response.data.users
      this.pagination.users.total = response.data.total
    } catch (error) {
      this.$toast.error('ユーザー一覧の取得に失敗しました')
    } finally {
      this.isLoading.users = false
    }
  },
  
  // 権限ポリシー取得
  async fetchPolicies() {
    this.isLoading.policies = true
    try {
      const response = await this.$axios.get('/ajax/authority/policies')
      this.policies = response.data.policies
    } catch (error) {
      this.$toast.error('権限ポリシーの取得に失敗しました')
    } finally {
      this.isLoading.policies = false
    }
  },
  
  // タブ切り替え
  handleTabChange(tab) {
    this.currentTab = tab
    this.$router.push({ query: { tab } })
  },
  
  // ロール作成
  createRole() {
    this.selectedRole = null
    this.showRoleModal = true
  },
  
  // ロール編集
  editRole(role) {
    this.selectedRole = role
    this.showRoleModal = true
  },
  
  // ロール保存
  async saveRole(roleData) {
    try {
      if (this.selectedRole) {
        // 更新
        await this.$axios.patch(
          `/ajax/authority/roles/${this.selectedRole.id}`,
          roleData
        )
        this.$toast.success('ロールを更新しました')
      } else {
        // 新規作成
        await this.$axios.post('/ajax/authority/roles', roleData)
        this.$toast.success('ロールを作成しました')
      }
      
      this.showRoleModal = false
      await this.fetchRoles()
    } catch (error) {
      this.$toast.error('保存に失敗しました')
    }
  },
  
  // ロール削除
  async deleteRole(role) {
    if (!confirm(`ロール「${role.name}」を削除しますか？`)) return
    
    try {
      await this.$axios.delete(`/ajax/authority/roles/${role.id}`)
      this.$toast.success('ロールを削除しました')
      await this.fetchRoles()
    } catch (error) {
      this.$toast.error('削除に失敗しました')
    }
  },
  
  // ユーザー追加
  addUser() {
    this.showUserModal = true
  },
  
  // ユーザー選択完了
  async handleUserSelected(selectedUsers) {
    try {
      await this.$axios.post('/ajax/authority/users/bulk_assign', {
        user_ids: selectedUsers.map(u => u.id),
        role_id: this.defaultRoleId
      })
      
      this.$toast.success('ユーザーを追加しました')
      this.showUserModal = false
      await this.fetchUsers()
    } catch (error) {
      this.$toast.error('ユーザーの追加に失敗しました')
    }
  },
  
  // ユーザー権限更新
  async updateUserRole(userId, roleId) {
    try {
      await this.$axios.patch(`/ajax/authority/users/${userId}/role`, {
        role_id: roleId
      })
      this.$toast.success('権限を更新しました')
      await this.fetchUsers()
    } catch (error) {
      this.$toast.error('権限の更新に失敗しました')
    }
  }
},

async mounted() {
  // 初期データ取得
  await Promise.all([
    this.fetchPolicies(),
    this.fetchRoles(),
    this.fetchUsers()
  ])
  
  // URLパラメータからタブを復元
  const tab = this.$route.query.tab
  if (tab && ['roles', 'users'].includes(tab)) {
    this.currentTab = tab
  }
}
```

## 4. イベント処理

### 4-1. 受信イベント
- `change-tab` (from f-frame-tab-slime): タブ切り替え
- `select` (from SelectUserModal): ユーザー選択完了
- `update` (from AuthorityDetail): 権限更新

### 4-2. 発行イベント
なし（ルートコンポーネントのため）

## 5. UI/UX設計
- ロールと権限の関係を視覚的に分かりやすく表示
- 権限レベルをアイコンと色で区別
- ドラッグ&ドロップでのロール割り当て（将来実装）
- 一括操作機能の提供

## 6. セキュリティ考慮事項
- 管理者権限のあるユーザーのみアクセス可能
- 自分自身の権限は変更不可
- システムロール（スーパー管理者等）は削除不可
- 権限変更は監査ログに記録