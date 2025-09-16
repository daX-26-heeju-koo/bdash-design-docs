## 1. 変更概要
IF挿入機能の階層管理をフロントエンド側で実装し、最大3階層までのネスト構造を許容する。階層レベルに応じたハンドルアイコンの変更（角括弧[]、波括弧{}、丸括弧()）、階層レベル計算ロジック、エラーハンドリング機能を追加する。

## 2. 詳細

### 2-1. 変更内容

**変更対象ファイルや処理の役割**
IF挿入処理の中核となるreplacerロジックで、階層レベル計算と3階層制限を実装

**変更箇所（リポジトリ名/ファイルパス）**
zelda-action4th/app/javascript/src/composables/if_insert/replacer.js

**変更前**
```javascript
// IF挿入範囲のCSSクラス（基本設定のみ）
const leftDirectionClassName = `${directionClassPrefix}left`;
const rightDirectionClassName = `${directionClassPrefix}right`;

function applyIfInsert(params) {
  uidPairs.value.forEach(([tid, uid]) => {
    const tm = tinymce.get(tid);
    const area = tm.targetElm.querySelector(blankAreaSelector(uid));

    if (!area) {
      return;
    }

    const gear = createGearElement(uid);
    area.appendChild(gear);
    area.dataset[paramsDatasetName] = JSON.stringify(params);

    tm.save();
  });

  clearUidPairs();
}
```

**変更後**
```javascript
// IF挿入範囲のCSSクラス（階層対応）
const areaDefaultColorClass = 'text-list-02';
const levelHandleClasses = {
  1: {
    left: 'i-brackets_right',
    right: 'i-brackets_left'
  },
  2: {
    left: 'i-curlybrackets_right',
    right: 'i-curlybrackets_left'
  },
  3: {
    left: 'i-parentheses_right',
    right: 'i-parentheses_left'
  }
};

function applyIfInsert(params) {
  const processedTIds = new Set();

  uidPairs.value.forEach(([tid, uid]) => {
    const tm = tinymce.get(tid);
    const area = tm.targetElm.querySelector(blankAreaSelector(uid));

    if (!area) {
      return;
    }

    const currentLevel = calculateHierarchyLevel(tm, area);

    // 3階層以上はIF挿入できない
    if (currentLevel > 3) {
      return;
    }

    applyIfInsertArea(area, uid, currentLevel, params);

    // 同じtinymceインスタンス内では初回だけ、既存エリアの階層スタイルを更新
    if (!processedTIds.has(tm.id)) {
      updateAllHierarchyLevels(tm);
      processedTIds.add(tm.id);
    }

    tm.save();
  });

  clearUidPairs();
}
```

---

### 2-2. 変更内容

**変更対象ファイルや処理の役割**
階層レベル計算とIF挿入エリア処理の詳細実装

**変更箇所（リポジトリ名/ファイルパス）**
zelda-action4th/app/javascript/src/composables/if_insert/replacer.js（階層計算関数群）

**変更前**
階層計算機能なし

**変更後**
```javascript
/**
 * 指定されたエリアの階層レベルを計算する
 * 親のareaクラスから自分の階層を計算する
 */
function calculateHierarchyLevel(tinymce, currentArea) {
  let level = 1;
  let parentNode = currentArea.parentNode;

  // 親要素を遡ってIF挿入エリアを探す
  while (parentNode && parentNode !== tinymce.targetElm) {
    const parentArea = parentNode.closest(areaClass);
    if (parentArea && parentArea !== currentArea) {
      level++;
      parentNode = parentArea.parentNode;
    } else {
      parentNode = parentNode.parentNode;
    }
  }

  return level;
}

/**
 * 選択範囲にIF挿入を適用する
 */
function applyIfInsertArea(area, uid, currentLevel, params) {
  // 1. selectionElのクラスを変更
  const uidData = `[${areaUidDataName}="${uid}"]`;
  removeSelectionElementStyle(area, uidData);

  // 2. ハンドルアイコンクラスを変更
  updateHandleElements(area, uidData, currentLevel);

  // 3. ギアを追加
  const gear = createGearElement(uid);
  area.appendChild(gear);
  area.dataset[paramsDatasetName] = JSON.stringify(params);
}

/**
 * ハンドルエレメントを更新する
 */
function updateHandleElements(area, uidData, level) {
  const leftHandleEl = area.querySelector(`${handleClass}${leftDirectionClass}${uidData}`);
  const rightHandleEl = area.querySelector(`${handleClass}${rightDirectionClass}${uidData}`);

  if (!leftHandleEl || !rightHandleEl) {
    return;
  }

  updateHandleElement(leftHandleEl, 'left', level);
  updateHandleElement(rightHandleEl, 'right', level);
}

/**
 * 単一のハンドルエレメントを更新する
 */
function updateHandleElement(handleEl, direction, level) {
  // 既存のクラスを削除
  handleEl.classList.remove(
    'cursor-grab',
    `i-chevron_${direction === 'right' ? 'left' : 'right'}`,
    areaDefaultColorClass
  );

  // 新しいクラスを追加
  handleEl.classList.add(levelHandleClasses[level][direction]);
}
```

---

### 2-3. 変更内容

**変更対象ファイルや処理の役割**
全IF挿入エリアの階層レベル更新機能

**変更箇所（リポジトリ名/ファイルパス）**
zelda-action4th/app/javascript/src/composables/if_insert/replacer.js（更新関数）

**変更前**
階層更新機能なし

**変更後**
```javascript
/**
 * 全てのIF挿入エリアの階層レベルを更新する
 */
function updateAllHierarchyLevels(tinymce) {
  const allAreas = Array.from(tinymce.targetElm.querySelectorAll(areaClass));

  allAreas.forEach(area => {
    const areaUid = area.dataset[areaUidDatasetName];
    const level = calculateHierarchyLevel(tinymce, area);
    const uidData = `[${areaUidDataName}="${areaUid}"]`;

    // 左右のハンドルエレメントを取得
    const leftHandleEl = area.querySelector(`${handleClass}${leftDirectionClass}${uidData}`);
    const rightHandleEl = area.querySelector(`${handleClass}${rightDirectionClass}${uidData}`);

    if (leftHandleEl && rightHandleEl && level && levelHandleClasses[level]) {
      // 既存の色クラスを削除
      Object.values(levelHandleClasses).forEach(colorObj => {
        leftHandleEl.classList.remove(colorObj.left);
        rightHandleEl.classList.remove(colorObj.right);
      });

      // 新しい色クラスを追加
      leftHandleEl.classList.add(levelHandleClasses[level].left);
      rightHandleEl.classList.add(levelHandleClasses[level].right);
    }
  });
}
```

---

### 2-4. 変更内容

**変更対象ファイルや処理の役割**
IF挿入のバリデーション強化とエラーハンドリング機能の追加

**変更箇所（リポジトリ名/ファイルパス）**
zelda-action4th/app/javascript/src/composables/if_insert/replacer.js

**変更前**
```javascript
// 基本的なパーツ正規表現チェックのみ
function createIfInsertArea(params) {
  if (partsRegex.test(content)) {
    tinymce.selection.collapse();
    return;
  }
  // 基本的なパーツチェックのみ
}
```

**変更後**
```javascript
// エラーモーダルとi18n機能の追加
import { useErrorModalStore } from '@composables/common/error_modal';
import useTranslation from '@composables/common/use_translation';

export default function() {
  const { showErrorModal, setModalSize, setErrorMessages, setLargeSubMessages, setSmallMessage } = useErrorModalStore();
  const { $t } = useTranslation();

  // 3階層制限チェック関数
  function hasAreaAtThirdLevelOrAbove(tinymce) {
    const selection = tinymce.selection;
    const selectedNode = selection.getNode();

    // 1. 選択範囲の親要素から上に向かってif-insert-areaの数を数える
    let currentNode = selectedNode;
    let parentLevelCount = 0;
    while (currentNode && currentNode !== tinymce.getBody()) {
      if (currentNode.classList && currentNode.classList.contains('element-text-if-insert-area')) {
        parentLevelCount++;
      }
      currentNode = currentNode.parentNode;
    }

    // 2. 選択範囲内のarea要素の最大ネストレベルを数える
    let maxChildLevelCount = 0;
    const selectedContent = selection.getContent();
    const tempDiv = tinymce.getDoc().createElement('div');
    tempDiv.innerHTML = selectedContent;
    const areaElements = tempDiv.querySelectorAll('.element-text-if-insert-area');

    areaElements.forEach(area => {
      let levelCount = 1;
      let checkNode = area.parentNode;
      while (checkNode && checkNode !== tempDiv) {
        if (checkNode.classList && checkNode.classList.contains('element-text-if-insert-area')) {
          levelCount++;
        }
        checkNode = checkNode.parentNode;
      }
      maxChildLevelCount = Math.max(maxChildLevelCount, levelCount);
    });

    return parentLevelCount + maxChildLevelCount >= 3;
  }

  // 跨ぎチェック関数
  function isValidContentForIfInsert(content) {
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = content;
    const areas = tempDiv.querySelectorAll(areaClass);
    
    if (areas.length === 0) {
      return true;
    }

    for (const area of areas) {
      if (!isValidIfInsertArea(area)) {
        return false;
      }
    }
    return true;
  }

  // 強化されたcreateIfInsertArea関数
  function createIfInsertArea(params) {
    // 選択範囲内に不完全なIF挿入エリアがないかチェック(跨ぎチェック)
    if (!isValidContentForIfInsert(content)) {
      showBridgeAreaErrorModal();
      tinymce.selection.collapse();
      return;
    }

    // 3階層以上のareaが存在しないかチェック(設定前のチェックなので3を含む)
    if (hasAreaAtThirdLevelOrAbove(tinymce)) {
      showOverThreeLevelsErrorModal();
      tinymce.selection.collapse();
      return;
    }
    // 処理続行...
  }

  // エラーモーダル表示関数
  function showBridgeAreaErrorModal() {
    setModalSize('md');
    setSmallMessage();
    setErrorMessages([$t('common.modal.error.message.invalid_if_insert_area.bridge_area.message')]);
    showErrorModal();
  }

  function showOverThreeLevelsErrorModal() {
    setModalSize('sm');
    setSmallMessage();
    setErrorMessages([$t('common.modal.error.message.invalid_if_insert_area.over_three_levels.message')]);
    setLargeSubMessages([$t('common.modal.error.message.invalid_if_insert_area.over_three_levels.sub_message')]);
    showErrorModal();
  }
}
```

**バリデーション強化内容**
1. **跨ぎチェック**: `isValidContentForIfInsert()`で選択範囲内のIF挿入エリアの構造整合性を検証
2. **3階層制限チェック**: `hasAreaAtThirdLevelOrAbove()`で階層制限を事前に検証  
3. **詳細エラーハンドリング**: 跨ぎエラーと階層制限エラーで異なるモーダル表示
4. **多言語対応**: i18n機能を使用してエラーメッセージを国際化対応
5. **選択状態制御**: エラー時は`tinymce.selection.collapse()`で選択状態をリセット

---

### 2-5. 変更内容

**変更対象ファイルや処理の役割**
階層レベル別のアイコン表示スタイル定義

**変更箇所（リポジトリ名/ファイルパス）**
zelda-action4th/app/javascript/src/pages/mails/contents/Editor/Html/GuiEditorBody.vue

**変更前**
基本スタイルのみ

**変更後**
```vue
<style scoped lang="scss">
// 共通スタイル
.i-brackets_right::before,
.i-brackets_left::after,
.i-curlybrackets_right::before,
.i-curlybrackets_left::after,
.i-parentheses_right::before,
.i-parentheses_left::after {
  font-weight: bold;
  font-size: 1.4em;
  vertical-align: 50%;
  color: var(--icon-color, #fcbd00);
}

.i-brackets_right::before,
.i-curlybrackets_right::before,
.i-parentheses_right::before {
  margin-left: 2px;
  margin-right: 6px;
  content: var(--icon-before);
}

.i-brackets_left::after,
.i-curlybrackets_left::after,
.i-parentheses_left::after {
  margin-right: 8px;
  content: var(--icon-after);
}

// 個別の内容と色（レベル1: 角括弧・黄色）
.i-brackets_right::before {
  --icon-before: '[';
}

.i-brackets_left::after {
  --icon-after: ']';
}

// レベル2: 波括弧・青色
.i-curlybrackets_right::before {
  --icon-before: '{';
  --icon-color: #61aef2;
}

.i-curlybrackets_left::after {
  --icon-after: '}';
  --icon-color: #61aef2;
}

// レベル3: 丸括弧・緑色
.i-parentheses_right::before {
  --icon-before: '(';
  --icon-color: #b1cc00;
}

.i-parentheses_left::after {
  --icon-after: ')';
  --icon-color: #b1cc00;
}
</style>
```

---

### 2-6. 変更内容

**変更対象ファイルや処理の役割**
サイドパネルの再帰的階層表示コンポーネント

**変更箇所（リポジトリ名/ファイルパス）**
zelda-action4th/app/javascript/src/components/common/SidePanelRecursiveChildren.vue

**変更前**
新規ファイル

**変更後**
```vue
<template lang="pug">
f-frame-split.parts-03(
  v-if="item"
  :body-style="{ backgroundColor: isGrandchild ? '#E2EFF9' : '' }"
  :id="`mailGuiInsertItem-${block}-${index}`"
  :key="`mailGuiInsertItem${index}`"
  :use-accordion="true"
  :item="state"
  :header-round-tooltip-title="truncateText(getNoPolicyMessage(item) || item.content, 1024)"
  header-round-tooltip-class="parts-06"
)
  //- 設定内で利用している設定の名称
  template(v-slot:headerAccordionLeft)
    .w-35
      | {{ item.title }}
  //- 設定上に表示されている内容
  template(v-slot:headerAccordionRound)
    | {{ getNoPolicyMessage(item) || item.content }}
  //- 設定内容の詳細
  template(v-slot:accordionBody)
    .min-h-0400vw
      template(v-if="item.incorrect")
        | {{ t('.incorrect.body') }}
      template(v-else-if="isPolicyNothing && isPolicyNothing(item)")
        | {{ getNoPolicyMessage(item) }}
      .split-body-overflow-wrap(v-else)
        .detail(v-if="!!item.detail.content")
          span.split-body-overflow-text
            | {{ item.detail.content }}
        .detail(v-else)
          span.split-body-overflow-text
            | {{ getResourceNameLabel(item.detail.insertType) }}
          span.split-body-overflow-text(:id="`insertedChildResourceName-${block}-${index}`")
            | {{ item.detail.name }}
</template>

<script>
import SidePanelRecursiveChildren from './SidePanelRecursiveChildren.vue';

export default defineComponent({
  name: 'SidePanelRecursiveChildren',
  components: {
    SidePanelRecursiveChildren
  },
  props: {
    item: { type: Object, required: true },
    block: { type: [String, Number], required: true },
    index: { type: [String, Number], required: true },
    state: { type: Object, required: true }
  },
  setup(props) {
    const isGrandchild = computed(() => {
      return props.state && props.state.depth === 3;
    });
    return {
      isGrandchild
    };
  }
});
</script>
```

---

### 2-7. 変更内容

**変更対象ファイルや処理の役割**
条件分岐内での定型文挿入防止機能

**変更箇所（リポジトリ名/ファイルパス）**
- zelda-action4th/app/javascript/src/composables/mail/gui/if_insert.js
- zelda-action4th/app/javascript/src/pages/mails/contents/Editor/header/GuiEditorHeader.vue
- zelda-action4th/app/javascript/src/composables/stores/mail/gui_editor.js
- zelda-action4th/app/javascript/src/store/modules/pages/mails/editor/gui.js

**変更前**
条件分岐内での定型文挿入が可能で、プレビュー画面で条件分岐構造が分断される問題が発生

**変更後**
```javascript
// if_insert.js - カーソル位置判定機能
function checkAndUpdateIfInsertContentAreaStatus() {
  const editor = window.tinymce?.activeEditor;
  const node = editor.selection.getNode();
  
  // 親要素を遡って条件分岐エリアを探す
  let currentNode = node;
  while (currentNode && currentNode !== editor.getBody()) {
    if (currentNode.nodeType === Node.ELEMENT_NODE) {
      if (currentNode.classList?.contains('element-text-if-insert-area')) {
        setIsInIfInsertContentArea(true);
        return;
      }
    }
    currentNode = currentNode.parentNode;
  }
  setIsInIfInsertContentArea(false);
}

// GuiEditorHeader.vue - 定型文挿入ボタンの活性制御
const isDisabledPostAddIcon = computed(() => {
  return (
    !isAvailableInsertTool.value ||
    !isContentboxReadable ||
    guiEditor.isBlockTemplateRow.value ||
    guiEditor.state.isInIfInsertContentArea  // 条件分岐内判定を追加
  );
});

// store/gui.js - 状態管理
state: {
  isInIfInsertContentArea: false  // 条件分岐内カーソル状態
},
mutations: {
  setIsInIfInsertContentArea(state, payload) {
    state.isInIfInsertContentArea = payload;
  }
}
```

**主な実装ポイント**
1. **カーソル位置判定**: DOM走査により条件分岐エリア内の判定を実装
2. **定型文ボタン制御**: 条件分岐内では定型文挿入ボタンを非活性化
3. **状態管理**: Vuex storeで条件分岐内状態を一元管理
4. **定型文挿入の簡素化**: 直接DOM操作からmceInsertContentコマンドに変更

---

## 3. 考慮事項

### 3-1. パフォーマンス

- **チェック内容**  
  - 階層レベル計算での DOM 走査が頻繁に発生しないか？  
  - 全エリア更新処理が重くならないか？  
  - TinyMCE との連携で処理遅延が発生しないか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  `calculateHierarchyLevel`関数では親要素を遡って走査するため、深いDOM構造では処理時間が増加する。`processedTIds`のSetを使用して同一TinyMCEインスタンス内での重複処理を防ぎ、最大3階層の制限により計算量の上限を設定する。また、`updateAllHierarchyLevels`は挿入時のみ実行し、リアルタイム更新は避ける。

---

### 3-2. ユーザビリティ

- **チェック内容**  
  - 階層レベルの視覚的区別が明確か？  
  - アイコンの色・形状が直感的に理解できるか？  
  - 3階層制限の理由がユーザーに伝わるか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  階層レベル別に異なる括弧記号（[]、{}、()）と色分け（黄・青・緑）を採用し、視覚的な識別性を高める。アイコンサイズを1.4emに設定し、vertical-align: 50%で位置を調整して視認性を向上させる。3階層制限については、エラーモーダルで制限理由を明示し、適切なIF構造設計を促す。

---

### 3-3. DOM 操作とメモリ管理

- **チェック内容**  
  - DOM要素の検索・操作が効率的に行われているか？  
  - クラス追加・削除処理でメモリリークは発生しないか？  
  - TinyMCEインスタンスとの連携は適切か？

- **検討要否**  
  要

- **理由 / 対応内容**  
  `querySelector`や`closest`メソッドを適切に使用してDOM検索を最適化し、不要なクラス操作を避ける。`levelHandleClasses`定数を使用してクラス名の一元管理を行い、削除・追加処理を明確に分離する。TinyMCE の save() メソッドを適切なタイミングで呼び出し、エディタ状態の整合性を保つ。

---

### 3-4. CSS アーキテクチャとメンテナンス性

- **チェック内容**  
  - CSS変数を使用した色管理が適切か？  
  - ::before、::after疑似要素の使用は保守性を考慮しているか？  
  - 階層別スタイルの拡張性はあるか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  CSS変数（--icon-color、--icon-before、--icon-after）により色とコンテンツを動的に制御し、保守性を向上させる。疑似要素を使用することで、JavaScriptからのDOM操作を最小限に抑制し、パフォーマンスを改善する。階層レベル別のクラス設計により、将来的な階層拡張にも柔軟に対応可能な構造とする。