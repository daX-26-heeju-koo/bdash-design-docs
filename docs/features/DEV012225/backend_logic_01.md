## 1. 変更概要
IF文の階層処理ロジックをサーバサイドに実装し、複数レベルのネスト構造を適切に解析・処理できるよう機能拡張を行う。処理フローはreplacer層でIF文をパースし、datafetcher層で階層処理を実行する。

## 2. 詳細

### 2-1. 変更内容

**変更対象ファイルや処理の役割**
IF文の階層構造を解析し、ネスト処理を実装するreplacer層の中核処理

**変更箇所（リポジトリ名/ファイルパス）**
kirby-superdx4th/internal/replacer/if.go

**変更前**
```go
// IfVar stores if variable
type IfVar struct {
    ColAlias  string
    Operator  string
    Val       string
    TrueBody  string
    FalseBody string
    ColType   string
    Block     bool
}

func replaceIf(rr *ReplaceResult) {
    suffix := ""
    rFunc := buildReplaceIfFunc(rr, regexpIf, &suffix, false)
    switch chanType {
    case servicetypes.ChanTypeMail:
        rr.Mail.Subject = regexpIf.ReplaceAllStringFunc(rr.Mail.Subject, rFunc)
        rr.Mail.HTML = regexpIf.ReplaceAllStringFunc(rr.Mail.HTML, rFunc)
    }
}
```

**変更後**
```go
// IfArea represents a parsed IF area with its position and content
type IfArea struct {
    Start int
    End   int
}

// AreaNode represents a node in the area tree
type AreaNode struct {
    Block    *IfArea
    Children []*AreaNode
    Parent   *AreaNode
}

// AreaTree represents the hierarchical structure of IF areas
type AreaTree struct {
    Roots []*AreaNode
    All   map[int]*AreaNode // Map from area start position to node
}

type NestedIfVar struct {
    ColAlias     string
    Operator     string
    Val          string
    TrueBody     string
    FalseBody    string
    ColType      string
    Block        bool
    Key          string
    NestedIfVars []NestedIfVar
}

// IfVar stores if variable (階層対応に拡張)
type IfVar struct {
    ColAlias     string
    Operator     string
    Val          string
    TrueBody     string
    FalseBody    string
    ColType      string
    Block        bool
    NestedIfVars []NestedIfVar  // 階層処理のための追加フィールド
}

func replaceIf(rr *ReplaceResult) {
    suffix := ""
    replaceFunc := func(target string) string {
        return replaceNestedIfAreas(target, rr, &suffix)
    }
    switch chanType {
    case servicetypes.ChanTypeMail:
        rr.Mail.Subject = replaceNestedIfAreas(rr.Mail.Subject, rr, &suffix)
        rr.Mail.HTML = replaceNestedIfAreas(rr.Mail.HTML, rr, &suffix)
    }
}
```

---

### 2-2. 変更内容

**変更対象ファイルや処理の役割**
データ取得時のIF条件処理を階層対応に拡張するdatafetcher層

**変更箇所（リポジトリ名/ファイルパス）**
kirby-superdx4th/internal/datafetcher/if.go

**変更前**
```go
func InsertIf(
    rr *replacer.ReplaceResult,
    result *[]interface{},
    replaceMap map[string]string,
    aliasVal map[string]string,
    invalidKeys map[string]map[int]bool,
    appender func(result *[]interface{}, key string, val string),
) (dropSubStates []taskresult.Status) {
    return insertIfBase(rr, result, replaceMap, aliasVal, invalidKeys, appender, map[string]bool{}, false)
}
```

**変更後**
```go
func InsertIf(
    rr *replacer.ReplaceResult,
    result *[]interface{},
    replaceMap map[string]string,
    aliasVal map[string]string,
    invalidKeys map[string]map[int]bool,
    appender func(result *[]interface{}, key string, val string),
) (dropSubStates []taskresult.Status) {
    return InsertIfHierarchical(rr, result, replaceMap, aliasVal, invalidKeys, appender)
}

func InsertIfHierarchical(
    rr *replacer.ReplaceResult,
    result *[]interface{},
    replaceMap map[string]string,
    aliasVal map[string]string,
    invalidKeys map[string]map[int]bool,
    appender func(result *[]interface{}, key string, val string),
) (dropSubStates []taskresult.Status) {
    for i, key := range rr.If.Keys {
        v := rr.If.Vars[i]
        if v.Block {
            continue
        }
        ifResult, outerDecision := decideIf(rr, v, aliasVal[v.ColAlias], replaceMap)
        nestedInnerKeysMap := make(map[string]struct{})

        if outerDecision && len(v.NestedIfVars) > 0 {
            ifResult, nestedInnerKeysMap = decideIfHierarchical(rr, ifResult, v.NestedIfVars, aliasVal, replaceMap)
        }

        // ネストされたIF内部キーをInnerReplaceKeysに追加
        nestedInnerKeys := []string{}
        for nestedKey := range nestedInnerKeysMap {
            nestedInnerKeys = append(nestedInnerKeys, nestedKey)
        }

        if _, ok := rr.InnerReplaceKeys[key]; ok {
            rr.InnerReplaceKeys[key] = append(rr.InnerReplaceKeys[key], nestedInnerKeys...)
        }

        replaceMap[key] = ifResult
    }
}
```

---

### 2-3. 変更内容

**変更対象ファイルや処理の役割**
再帰的な置換処理の関数型引数を統一

**変更箇所（リポジトリ名/ファイルパス）**
kirby-superdx4th/internal/replacer/replacer.go

**変更前**
```go
func recursiveReplace(target interface{}, reg *regexp.Regexp, rFunc func(string) string) (replaced interface{}) {
    switch typedTarget := target.(type) {
    case string:
        replaced = reg.ReplaceAllStringFunc(typedTarget, rFunc)
    case []interface{}:
        var replacedSlice []interface{}
        for _, v := range typedTarget {
            replacedSlice = append(replacedSlice, recursiveReplace(v, reg, rFunc))
        }
        replaced = replacedSlice
    case map[string]interface{}:
        replacedMap := map[string]interface{}{}
        for k, v := range typedTarget {
            replacedMap[k] = recursiveReplace(v, reg, rFunc)
        }
        replaced = replacedMap
    default:
        replaced = target
    }
    return
}
```

**変更後**
```go
func recursiveReplace(target interface{}, replaceFunc func(string) string) (replaced interface{}) {
    switch typedTarget := target.(type) {
    case string:
        replaced = replaceFunc(typedTarget)
    case []interface{}:
        var replacedSlice []interface{}
        for _, v := range typedTarget {
            replacedSlice = append(replacedSlice, recursiveReplace(v, replaceFunc))
        }
        replaced = replacedSlice
    case map[string]interface{}:
        replacedMap := map[string]interface{}{}
        for k, v := range typedTarget {
            replacedMap[k] = recursiveReplace(v, replaceFunc)
        }
        replaced = replacedMap
    default:
        replaced = target
    }
    return
}
```

---

### 2-4. 変更内容

**変更対象ファイルや処理の役割**
各種replacerファイルにおけるrecursiveReplace関数呼び出し方法の統一

**変更箇所（リポジトリ名/ファイルパス）**
- kirby-superdx4th/internal/replacer/cbx.go
- kirby-superdx4th/internal/replacer/cell.go
- kirby-superdx4th/internal/replacer/datafile_recommend.go
- kirby-superdx4th/internal/replacer/date.go
- kirby-superdx4th/internal/replacer/parameter.go
- kirby-superdx4th/internal/replacer/url.go

**変更前**
```go
content.FlexMessage = recursiveReplace(content.FlexMessage, reg, rFunc)
```

**変更後**
```go
content.FlexMessage = recursiveReplace(content.FlexMessage, func(target string) string {
    return reg.ReplaceAllStringFunc(target, rFunc)
})
```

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
  深いネスト構造の場合、再帰処理によるスタックオーバーフローや処理時間の増大が懸念される。最大階層深度の制限（例：10レベル）を設け、それを超える場合はエラーとして処理を停止する。また、複雑な条件式のキャッシュ機能を実装し、同一条件の再評価を避ける。AreaTreeの構築においても、メモリ効率を考慮した設計とする。

---

### 3-2. 権限

- **チェック内容**  
  - 必要な権限制御が行われているか？  
  - アプリ権限や個別権限の考慮が必要か？  
  - オプションアプリ未契約時の考慮がされているか？  
  - ネットワークタブで見えてはならない情報が見えていないか？

- **検討要否**  
  不要

- **理由 / 対応内容**  
  IF階層ロジックは内部処理の改善であり、新たな権限制御や外部アクセスは発生しない。既存の権限体系に変更はなく、処理の可視性も変わらない。既存のIF処理と同じ権限範囲内で動作する。

---

### 3-3. メモリ使用量とリソース管理

- **チェック内容**  
  - 階層構造の処理によりメモリ使用量が大幅に増加しないか？
  - ガベージコレクションが適切に動作するか？
  - AreaTreeやNestedIfVarの生成・破棄が適切に行われるか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  ネストされたIfNode、AreaTree、NestedIfVarの生成により一時的にメモリ使用量が増加する可能性がある。処理完了後の適切なリソース解放と、処理中の中間オブジェクトの最適化を実装する。また、AreaTreeの構築において循環参照を避け、Parent/Childrenの参照関係を適切に管理する。

---

### 3-4. 互換性

- **チェック内容**  
  - 既存のIF文処理との後方互換性は保たれているか？
  - 既存のワークフローに影響がないか？
  - 単純なIF文の処理性能が悪化しないか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  既存の単純なIF文処理は引き続き動作する必要がある。InsertIf関数は内部でInsertIfHierarchicalを呼び出すが、NestedIfVarsが空の場合は従来の処理パスを通るため互換性を保つ。replaceIf関数も同様に、階層構造が検出されない場合は従来の処理を行う。レガシーコードとの完全な互換性を保つため、フォールバック機能も実装している。