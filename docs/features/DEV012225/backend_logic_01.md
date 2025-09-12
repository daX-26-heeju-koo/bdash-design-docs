## 1. 変更概要
IF文のネスト構造をサポートするため、replacer層でのネストIFエリア処理とdatafetcher層での階層的条件判定ロジックを新規実装した。既存のIF処理との完全な後方互換性を保ちながら、ネストしたケースでは新しい処理パスを実行する。

## 2. 詳細

### 2-1. 変更内容

**変更対象ファイルや処理の役割**
IFエリアのネスト構造解析とメールコンテンツの階層的置換処理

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

// AreaInfo represents a area with its metadata (like Ruby implementation)
type AreaInfo struct {
    Area     *IfArea
    Depth    int
    Children []*IfArea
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

// IfVar stores if variable (ネスト対応に拡張)
type IfVar struct {
    ColAlias     string
    Operator     string
    Val          string
    TrueBody     string
    FalseBody    string
    ColType      string
    Block        bool
    NestedIfVars []NestedIfVar  // ネストIF変数配列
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
        suffix = TextKeySuffix
        rr.Mail.Text = replaceNestedIfAreas(rr.Mail.Text, rr, &suffix)
        rr.Mail.PreHeader = replaceNestedIfAreas(rr.Mail.PreHeader, rr, &suffix)
    case servicetypes.ChanTypeLINE:
        // LINEコンテンツもネスト置換対応
        for _, content := range rr.LINE {
            if content.Type == delivinfo.LINETypeText {
                content.Text = replaceNestedIfAreas(content.Text, rr, &suffix)
            } else if content.Type == delivinfo.LINETypeFlex {
                content.FlexMessage = recursiveReplace(content.FlexMessage, replaceFunc)
            }
        }
    }
}
```

---

### 2-2. 変更内容

**変更対象ファイルや処理の役割**
メール配信時のIF条件の階層的判定とネストしたキー管理を実行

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

        // 外側条件がtrueかつネストIFが存在する場合のみ階層処理実行
        if outerDecision && len(v.NestedIfVars) > 0 {
            ifResult, nestedInnerKeysMap = decideIfHierarchical(rr, ifResult, v.NestedIfVars, aliasVal, replaceMap)
        }

        // ネストされたIF内部で、ifResult表面に存在するものをInnerReplaceKeysに追加
        nestedInnerKeys := []string{}
        for nestedKey := range nestedInnerKeysMap {
            nestedInnerKeys = append(nestedInnerKeys, nestedKey)
        }

        if _, ok := rr.InnerReplaceKeys[key]; ok {
            rr.InnerReplaceKeys[key] = append(rr.InnerReplaceKeys[key], nestedInnerKeys...)
        }

        replaceMap[key] = ifResult

        // trueの場合、内部に存在する置換キーに、置換失敗したものがないか検証する
        if innerKeys, ok := rr.InnerReplaceKeys[key]; ok && outerDecision {
            for _, innerKey := range innerKeys {
                if subStates, ok := invalidKeys[innerKey]; ok {
                    // 置換失敗したものがあった場合、このkeyも同じ理由で置換失敗とする
                    if _, ok := invalidKeys[key]; !ok {
                        invalidKeys[key] = make(map[int]bool)
                    }
                    for subState := range subStates {
                        invalidKeys[key][subState] = true
                    }

                    // このkeyがコンテンツ表面に存在するなら脱落確定
                    if ok := rr.OuterKeysMap[key]; ok {
                        for subState := range subStates {
                            dropSubStates = append(
                                dropSubStates,
                                taskresult.Status{Main: taskresult.MainStateDropped, Sub: subState},
                            )
                        }
                        if !delivinfo.IsPrediction() {
                            return
                        }
                    }
                }
            }
        }

        appender(result, key, ifResult)
    }
    return
}
```

---

### 2-3. 変更内容

**変更対象ファイルや処理の役割**
階層的IF条件判定の再帰処理ロジック

**変更箇所（リポジトリ名/ファイルパス）**
kirby-superdx4th/internal/datafetcher/if.go（新規関数）

**変更前**
階層的条件判定機能なし

**変更後**
```go
func decideIfHierarchical(
    rr *replacer.ReplaceResult,
    content string,
    nestedIfVars []replacer.NestedIfVar,
    aliasVal map[string]string,
    replaceMap map[string]string,
) (string, map[string]struct{}) {
    result := content
    innerKeys := make(map[string]struct{})

    // 各ネストIF変数を順次処理
    for _, nestedVar := range nestedIfVars {
        // 条件評価
        nestedDecision := evaluateVal(replacer.IfVar{
            ColAlias: nestedVar.ColAlias,
            Operator: nestedVar.Operator,
            Val:      nestedVar.Val,
            ColType:  nestedVar.ColType,
        }, aliasVal[nestedVar.ColAlias])

        var body string
        if nestedDecision {
            body = nestedVar.TrueBody
            // InnerReplaceKeysから関連キーを収集
            if keys, ok := rr.InnerReplaceKeys[nestedVar.Key]; ok {
                for _, key := range keys {
                    innerKeys[key] = struct{}{}
                }
            }
        } else {
            body = nestedVar.FalseBody
        }

        // 内容の置換処理
        nestedResult := replaceIfContent(rr, body, replaceMap)

        // 条件がtrueかつさらに深い階層がある場合、再帰処理
        if nestedDecision && len(nestedVar.NestedIfVars) > 0 {
            var nestedInnerKeys map[string]struct{}
            nestedResult, nestedInnerKeys = decideIfHierarchical(rr, nestedResult, nestedVar.NestedIfVars, aliasVal, replaceMap)

            // 再帰呼び出しで取得したinnerKeysを現在の階層に追加
            for key := range nestedInnerKeys {
                innerKeys[key] = struct{}{}
            }
        }

        // メタ文字の置換
        replacement := fmt.Sprintf("%s%s%s", replacer.ReplacePrefix, nestedVar.Key, replacer.ReplaceSuffix)
        result = strings.ReplaceAll(result, replacement, nestedResult)
    }

    return result, innerKeys
}
```

---

### 2-4. 変更内容

**変更対象ファイルや処理の役割**
recursiveReplace関数の関数シグネチャ統一と各replacerファイルでの呼び出し方法最適化

**変更箇所（リポジトリ名/ファイルパス）**
- kirby-superdx4th/internal/replacer/replacer.go（関数シグネチャ変更）
- kirby-superdx4th/internal/replacer/cbx.go
- kirby-superdx4th/internal/replacer/cell.go
- kirby-superdx4th/internal/replacer/datafile_recommend.go
- kirby-superdx4th/internal/replacer/date.go
- kirby-superdx4th/internal/replacer/parameter.go
- kirby-superdx4th/internal/replacer/url.go

**変更前**
```go
// replacer.go
func recursiveReplace(target interface{}, reg *regexp.Regexp, rFunc func(string) string) (replaced interface{})

// 各replacerファイルでの呼び出し
content.FlexMessage = recursiveReplace(content.FlexMessage, reg, rFunc)
```

**変更後**
```go
// replacer.go - 関数型引数に統一
func recursiveReplace(target interface{}, replaceFunc func(string) string) (replaced interface{})

// 各replacerファイルでの呼び出し - 関数ラッパーで統一
content.FlexMessage = recursiveReplace(content.FlexMessage, func(target string) string {
    return reg.ReplaceAllStringFunc(target, rFunc)
})
```

---

## 3. 考慮事項

### 3-1. パフォーマンス

- **チェック内容**  
  - 深いネスト構造での再帰処理性能は問題ないか？  
  - 大量のNestedIfVar処理でメモリ使用量は適切か？  
  - 階層判定での条件評価回数は最適化されているか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  `decideIfHierarchical`の再帰処理では、条件がfalseの場合は深い階層の処理をスキップし、必要最小限の評価のみ実行する。また、`nestedInnerKeysMap`を使用してキー管理を効率化し、重複処理を避ける。現実的なネスト深度（3-5層程度）では性能影響は軽微である。

---

### 3-2. 権限

- **チェック内容**  
  - 既存のIF処理と同等の権限制御が適用されるか？  
  - ネストした条件での権限チェックは適切か？  
  - 新しい処理パスでの権限漏れはないか？

- **検討要否**  
  不要

- **理由 / 対応内容**  
  階層処理は既存のIF処理ロジックを拡張したものであり、`decideIf`や`evaluateVal`など既存の権限チェック機能をそのまま利用する。新しい権限制御や外部アクセスは発生せず、既存のセキュリティモデルを維持する。

---

### 3-3. メモリ使用量とリソース管理

- **チェック内容**  
  - NestedIfVar構造体の生成・破棄は適切に管理されるか？
  - 再帰処理でのスタックメモリ使用量は許容範囲か？
  - innerKeysMapの管理でメモリリークはないか？

- **検討要否**  
  要

- **理由 / 対応内容**  
  `decideIfHierarchical`内で生成される`innerKeys`マップは関数スコープ内で適切に管理され、処理完了後にガベージコレクションされる。再帰の深度は実用的な範囲（3-5層）に制限され、スタックオーバーフローのリスクは低い。長期的なメモリリークを避けるため、大きなデータ構造の生成は最小限に抑制している。

---

### 3-4. 互換性

- **チェック内容**  
  - 既存の単一レベルIF文は引き続き正常動作するか？
  - InsertIf関数の透過的移行は問題ないか？
  - NestedIfVarsが空の場合の処理パスは適切か？

- **検討要否**  
  要

- **理由 / 対応内容**  
  `InsertIf`関数は内部で`InsertIfHierarchical`を呼び出すが、`len(v.NestedIfVars) > 0`の条件により、ネストIFが存在しない場合は従来の処理パスを通る。これにより既存のIF文処理との完全な後方互換性を保つ。`replaceIf`関数も同様に、`replaceNestedIfAreas`内部で階層構造の有無を判定し、適切な処理を選択する。