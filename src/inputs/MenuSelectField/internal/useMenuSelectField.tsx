import type { Key } from "@react-types/shared";
import { type KeyboardEvent, type RefObject, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ListKeyboardDelegate, useCollator, useFilter, useFocusRing, useHover } from "react-aria";
import { Item, type Selection, useListState } from "react-stately";
import type { SelectedOptionPillListProps } from "src/components/Pills/SelectedOptionPill/SelectedOptionPillList";
import { useAiProposal } from "src/inputs/hooks/useAiProposal";
import { disabledOptionToKeyedTuple, initializeOptions, unsetOption } from "src/inputs/internal/selectFieldHelpers";
import type { MenuSearchState } from "src/inputs/MenuSelectField/internal/MenuSearchInput";
import type { MenuSelectedOption } from "src/inputs/MenuSelectField/internal/MenuSelectedPills";
import type { MenuSelectTriggerState } from "src/inputs/MenuSelectField/internal/MenuSelectTrigger";
import {
  buildMenuTree,
  initialExpandedKeys,
  type MenuTree,
  type MenuTreeNode,
  normalizeTreeSelection,
  partiallySelectedKeys,
  selectedTreeOptions,
  toggleTreeSelection,
} from "src/inputs/MenuSelectField/internal/menuTree";
import { mixedLabel } from "src/inputs/MenuSelectField/internal/MixedLegend";
import { bucketTreeSelection, visibleNestedRows } from "src/inputs/MenuSelectField/internal/nestedRows";
import { type MenuSelectMenu, optionDomId } from "src/inputs/MenuSelectField/internal/OptionList";
import type { MenuOptionItem, MenuSelectControllerProps } from "src/inputs/MenuSelectField/types";
import { type Value, valueToKey } from "src/inputs/Value";
import { maybeCall } from "src/utils/helpers";
import { defaultOptionLabel, defaultOptionValue } from "src/utils/options";
import { useDebouncedCallback } from "use-debounce";

type MenuSelectFieldApi<O> = {
  triggerRef: RefObject<HTMLButtonElement | null>;
  trigger: MenuSelectTriggerState;
  searchRef: RefObject<HTMLInputElement | null>;
  search: MenuSearchState;
  listRef: RefObject<HTMLDivElement | null>;
  menu: MenuSelectMenu<O>;
  /** Pills for the open menu. A tree lists its `selectionDisplay` bucket. Matches the count badge unless the field is mixed. Empty for a single select. */
  selections: { options: MenuSelectedOption[]; onDeselect: (key: string) => void };
  /** Pill groups for the `selectionList` view, captioned by how many records hold them when `mixedValueCounts` is set. */
  selectionList: SelectionListGroup[];
};

type SelectionListGroup = { key: string; caption?: string; options: SelectedOptionPillListProps["options"] };

/** Menu select state: options, search, selection, and keyboard behavior. Own hook instead of React Stately's, because the trigger is a button that opens a searchable menu. */
export function useMenuSelectField<O, V extends Value>(props: MenuSelectControllerProps<O, V>): MenuSelectFieldApi<O> {
  const {
    options: optionsProp,
    getOptionValue: propGetOptionValue = defaultOptionValue as (opt: O) => V,
    getOptionLabel: propGetOptionLabel = defaultOptionLabel as (opt: O) => string,
    getOptionMenuLabel,
    getOptionSearchText,
    getOptionTooltip: propGetOptionTooltip,
    getOptionPillLabel,
    unsetLabel,
    autoSort = true,
    onSearch,
    onAddNew,
    disabledOptions,
    mixedValues,
    mixedValueCounts,
    onRemoveMixedValue,
    nothingSelectedText = "",
    placeholder,
    disabled,
    readOnly,
    onFocus,
    onBlur,
    selectionMode,
    values: propValues,
    proposedValues,
    onCommit,
    tree,
    selectionView = "inField",
  } = props;
  const multiple = selectionMode === "multiple";
  // `onSearch` means the caller fetches matches. The menu lists `options` as given.
  const serverSearch = onSearch !== undefined;
  const canAddNew = onAddNew !== undefined;
  const getChildren = tree?.getChildren;
  const defaultExpanded = tree?.defaultExpanded ?? false;
  const isDisabled = !!disabled;
  const isReadOnly = !!readOnly;

  const fieldId = useId();
  const listId = `${fieldId}-listbox`;
  const triggerId = `${fieldId}-trigger`;
  const labelId = `${fieldId}-label`;
  const valueId = `${fieldId}-value`;
  const errorId = `${fieldId}-error`;
  const legendId = `${fieldId}-mixed`;
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  // Tracks field-level focus across the trigger and the portaled menu, so onFocus/onBlur fire once per visit.
  const hasFocusRef = useRef(false);
  // Last text passed to `onSearch`. `undefined` means the caller has not been queried, so opening does not send `""`.
  const sentSearchRef = useRef<string | undefined>(undefined);
  // Calls `onSearch` after `onSearchDelay` of quiet typing. The helper keeps the latest callback.
  const debouncedOnSearch = useDebouncedCallback((value: string) => {
    // Avoid calling `onSearch` if it hasn't changed.
    // This can happen when someone types, the query goes out, then they edit and end up back on the same text before the next delay elapses. The second timer fires with the same string, and this return keeps it from querying again.
    if (!onSearch || value === sentSearchRef.current) return;
    // Typing and deleting before the delay elapses never queried, so skip the empty text.
    if (value === "" && sentSearchRef.current === undefined) return;
    sentSearchRef.current = value;
    onSearch(value);
  }, onSearchDelay);

  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [optionsLoading, setOptionsLoading] = useState(false);
  const didRequestOptionsRef = useRef(false);
  // The sentinel has no id. Read it here so caller callbacks never see it.
  const getOptionLabel = (option: O) =>
    unsetLabel && option === unsetOption ? unsetLabel : propGetOptionLabel(option);
  const getOptionValue = (option: O) =>
    unsetLabel && option === unsetOption ? (undefined as V) : propGetOptionValue(option);
  const getOptionTooltip = (option: O) =>
    unsetLabel && option === unsetOption ? undefined : propGetOptionTooltip?.(option);
  // `getChildren` is set only for a tree. A flat menu leaves it off.
  const options = useMemo(
    () => initializeOptions(optionsProp, getOptionValue, getOptionLabel, unsetLabel, autoSort, getChildren),
    // getOptionValue and getOptionLabel are typically inline lambdas
    // oxlint-disable-next-line react-hooks/exhaustive-deps
    [optionsProp, autoSort, unsetLabel, getChildren],
  );
  const { hoverProps, isHovered } = useHover({});
  const { focusProps, isFocusVisible } = useFocusRing();
  const { contains } = useFilter({ sensitivity: "base" });
  // Matches like `contains`, so "cafe" names "Café".
  const collator = useCollator({ sensitivity: "base" });

  // For a tree, `options` are the roots; `allOptions` is every node in render order.
  const menuTree = useMemo(
    () => (getChildren ? buildMenuTree(options, (o) => valueToKey(getOptionValue(o)), getChildren) : undefined),
    // getOptionValue is typically an inline lambda
    // oxlint-disable-next-line react-hooks/exhaustive-deps
    [options, getChildren],
  );
  // A single-select hierarchy lists every node and shows the path. A multi-select hierarchy expands groups and cascades.
  const isSingleSelectTree = !multiple && menuTree !== undefined;
  const isMultiSelectTree = multiple && menuTree !== undefined;
  const allOptions = useMemo(
    () => (menuTree ? menuTree.orderedKeys.map((k) => menuTree.nodes.get(k)!.option) : options),
    [menuTree, options],
  );
  const optionsByKey = useMemo(
    () => new Map(allOptions.map((o) => [valueToKey(getOptionValue(o)), o])),
    // getOptionValue is typically an inline lambda
    // oxlint-disable-next-line react-hooks/exhaustive-deps
    [allOptions],
  );
  const [disabledKeys, disabledReasons] = useMemo(() => {
    const tuples = (disabledOptions ?? []).map(disabledOptionToKeyedTuple);
    return [tuples.map(([k]) => String(k)), Object.fromEntries(tuples.map(([k, r]) => [String(k), r]))];
  }, [disabledOptions]);
  const disabledKeySet = useMemo(() => new Set(disabledKeys), [disabledKeys]);
  // Selection, trigger text, and the menu's checks all follow the proposal until the user picks something.
  // A single-select hierarchy labels its one value with the path (`Bath 207 > Walls > Drench`).
  // `", "` joins several proposed values for a multi select. A single select has one value, so the comma is unused.
  const { effectiveValue, isAiMode, proposalProps, removedValues } = useAiProposal(propValues, proposedValues, (vs) =>
    labelsFor(vs, allOptions, getOptionValue, (option) =>
      isSingleSelectTree && menuTree
        ? (optionPathLabel(menuTree, valueToKey(getOptionValue(option)), getOptionLabel) ?? getOptionLabel(option))
        : getOptionLabel(option),
    ).join(", "),
  );
  const values = useMemo(() => effectiveValue ?? [], [effectiveValue]);
  const selectedKeys = useMemo(
    () =>
      isMultiSelectTree && menuTree
        ? normalizeTreeSelection(menuTree, values.map(valueToKey), disabledKeySet)
        : new Set(values.map(valueToKey)),
    [isMultiSelectTree, menuTree, values, disabledKeySet],
  );
  // The list keys each copy, so a repeated value can render under every parent. Selection itself stays by value.
  const selectedRowKeys = useMemo(
    () =>
      menuTree
        ? new Set(menuTree.orderedKeys.filter((key) => selectedKeys.has(menuTree.nodes.get(key)!.valueKey)))
        : selectedKeys,
    [menuTree, selectedKeys],
  );
  const disabledRowKeys = useMemo(
    () =>
      menuTree
        ? menuTree.orderedKeys.filter((key) => disabledKeySet.has(menuTree.nodes.get(key)!.valueKey))
        : disabledKeys,
    [menuTree, disabledKeySet, disabledKeys],
  );
  // Option object for each selected value. This is kept when a later `options` list no longer includes it (for example `onSearch`).
  const rememberedSelectedRef = useRef(new Map<string, O>());
  syncRememberedOptions(rememberedSelectedRef.current, values, optionsByKey);
  // Option object for each value the proposal removes, so its pill survives a search replacing `options`.
  const rememberedRemovedRef = useRef(new Map<string, O>());
  syncRememberedOptions(rememberedRemovedRef.current, removedValues ?? [], optionsByKey);
  // Removed values the user ignored. Deselecting one later is the user's own edit, so it is not offered as an AI removal again.
  const [ignoredKeys, setIgnoredKeys] = useState<ReadonlySet<string>>(new Set());
  const selectedOptions = useMemo(
    () =>
      resolveSelectedOptions(
        values,
        menuTree,
        selectedKeys,
        optionsByKey,
        rememberedSelectedRef.current,
        getOptionValue,
      ),
    // getOptionValue is typically an inline lambda
    // oxlint-disable-next-line react-hooks/exhaustive-deps
    [values, optionsByKey, menuTree, selectedKeys],
  );
  // Mixed values the selection doesn't already cover. These rows get the dot.
  const dottedKeys = useMemo(
    () => new Set(mixedValues?.map(valueToKey).filter((key) => optionsByKey.has(key) && !selectedKeys.has(key))),
    [mixedValues, optionsByKey, selectedKeys],
  );
  // Rows the menu opens onto: groups holding one start expanded, and the list starts at the first.
  const revealKeys = useMemo(() => new Set([...selectedKeys, ...dottedKeys]), [selectedKeys, dottedKeys]);

  // Set on the first open: groups start collapsed, unless `defaultExpanded` or they hold a revealed row.
  // Later open actions keep what the user expanded or collapsed, until unmount. Searching expands every match.
  const [expandedKeys, setExpandedKeys] = useState<ReadonlySet<string>>();
  const [searchCollapsedKeys, setSearchCollapsedKeys] = useState<ReadonlySet<string>>(() => new Set());
  const isExpanded = (key: string) =>
    !serverSearch && search ? !searchCollapsedKeys.has(key) : (expandedKeys?.has(key) ?? false);

  const treeRows = useMemo(() => {
    if (!menuTree) return undefined;
    const roots = rootNodes(menuTree);
    const matchKeys =
      search && !serverSearch
        ? new Set(
            allOptions
              .filter((o) => matchesSearch(o, search, getOptionLabel, getOptionSearchText, contains))
              .map((o) => valueToKey(getOptionValue(o))),
          )
        : undefined;
    return visibleNestedRows(
      roots,
      (node) => childNodes(menuTree, node),
      // A single-select hierarchy has no chevrons, so every node stays visible.
      isMultiSelectTree ? (node) => isExpanded(node.key) : () => true,
      matchKeys ? (node) => matchKeys.has(node.valueKey) : undefined,
    );
    // isExpanded reads the two key sets below; the option callbacks are typically inline lambdas
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [menuTree, isMultiSelectTree, allOptions, search, serverSearch, contains, expandedKeys, searchCollapsedKeys]);
  const filteredOptions = useMemo(
    () =>
      menuTree || !search || serverSearch
        ? options
        : options.filter((option) =>
            unsetLabel && option === unsetOption
              ? contains(getOptionLabel(option), search)
              : matchesSearch(option, search, getOptionLabel, getOptionSearchText, contains),
          ),
    // getOptionLabel and getOptionSearchText are typically inline lambdas
    // oxlint-disable-next-line react-hooks/exhaustive-deps
    [menuTree, options, search, serverSearch, contains, unsetLabel],
  );
  const addNewText = useMemo(
    () => (canAddNew ? maybeNewOptionText(search, allOptions, getOptionLabel, collator) : undefined),
    // getOptionLabel is typically an inline lambda
    // oxlint-disable-next-line react-hooks/exhaustive-deps
    [canAddNew, search, allOptions, collator],
  );

  function onSelectionChange(keys: Selection) {
    if (keys === "all") return;
    // The add row is an action, so it never joins the selection.
    if (addNewText !== undefined && keys.has(addNewKey)) {
      addNew(addNewText);
      return;
    }
    if (isMultiSelectTree && menuTree) {
      // react-stately toggles one row. That row's value selects or clears every copy.
      const added = [...keys].map(String).find((key) => !selectedRowKeys.has(key));
      const removed = [...selectedRowKeys].find((key) => !keys.has(key));
      const key = added ?? removed;
      const valueKey = key === undefined ? undefined : menuTree.nodes.get(key)?.valueKey;
      if (valueKey === undefined) return;
      const next = toggleTreeSelection(menuTree, selectedKeys, valueKey, added !== undefined, disabledKeySet);
      proposalProps.onUserEdit?.();
      commitTree(next);
      return;
    }
    if (!multiple) {
      const [key] = [...keys];
      // Re-selecting the current value toggles it off in react-stately; treat that as "keep it" and close.
      if (key === undefined) {
        close({ restoreFocus: true });
        return;
      }
      const opt =
        isSingleSelectTree && menuTree ? menuTree.nodes.get(String(key))?.option : optionsByKey.get(String(key));
      proposalProps.onUserEdit?.();
      commit(opt === undefined ? [] : [getOptionValue(opt)], opt === undefined ? [] : [opt]);
      close({ restoreFocus: true });
      return;
    }
    // `values` is the current selection, including a value whose option has left `options`.
    // This click toggled one listed row. A value that is no longer listed is cleared by its pill, in `deselect`.
    const next = values.filter((value) => {
      const key = valueToKey(value);
      // Not in `optionsByKey`, which is only the current `options`. It came from a previous list and was not the pressed row, so keep it.
      if (!optionsByKey.has(key)) return true;
      // Still in the current list, so `keys` decides. `keys` is that selection with only the pressed row toggled: an unchecked row drops out, and a search-hidden selection stays.
      return keys.has(key);
    });
    // Add the pressed row. A key already in `values` was kept above, and a key missing from `optionsByKey` has no option to add here.
    for (const k of keys) {
      const opt = optionsByKey.get(String(k));
      if (opt !== undefined && !selectedKeys.has(String(k))) next.push(getOptionValue(opt));
    }
    proposalProps.onUserEdit?.();
    commit(next, optionsForValues(next));
  }

  const collectionItems = useMemo((): MenuOptionItem<O>[] => {
    const rows: MenuOptionItem<O>[] = treeRows
      ? treeRows.map(({ node }) => ({ key: node.key, valueKey: node.valueKey, option: node.option }))
      : filteredOptions.map((option) => {
          const valueKey = valueToKey(getOptionValue(option));
          return { key: valueKey, valueKey, option };
        });
    return addNewText === undefined ? rows : [...rows, { key: addNewKey, valueKey: addNewKey, addNew: addNewText }];
    // getOptionValue is typically an inline lambda
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [treeRows, filteredOptions, addNewText]);

  const state = useListState<MenuOptionItem<O>>({
    items: collectionItems,
    children: (item) => {
      if ("addNew" in item) {
        const label = `Add "${item.addNew}"`;
        return (
          <Item key={item.key} textValue={label}>
            {label}
          </Item>
        );
      }
      return (
        <Item key={item.key} textValue={getOptionLabel(item.option)}>
          {getOptionMenuLabel
            ? getOptionMenuLabel(item.option, Boolean(unsetLabel) && item.option === unsetOption)
            : getOptionLabel(item.option)}
        </Item>
      );
    },
    selectionMode: multiple ? "multiple" : "single",
    selectedKeys: selectedRowKeys,
    disabledKeys: disabledRowKeys,
    onSelectionChange,
  });
  const { selectionManager } = state;

  const keyboardDelegate = useMemo(
    () =>
      new MenuSelectKeyboardDelegate<MenuOptionItem<O>>({
        collection: state.collection,
        disabledKeys: state.disabledKeys,
        ref: listRef,
      }),
    [state.collection, state.disabledKeys],
  );

  function open() {
    if (isDisabled || isReadOnly) return;
    setSearch("");
    if (menuTree) {
      setExpandedKeys((prev) => prev ?? initialExpandedKeys(menuTree, revealKeys, defaultExpanded));
      setSearchCollapsedKeys(new Set());
    }
    setIsOpen(true);
    if (didRequestOptionsRef.current || Array.isArray(optionsProp)) return;
    didRequestOptionsRef.current = true;
    setOptionsLoading(true);
    void optionsProp.load().finally(() => setOptionsLoading(false));
  }

  function close(opts: { restoreFocus: boolean }) {
    debouncedOnSearch.cancel();
    setIsOpen(false);
    setSearch("");
    // A search already sent has to be reset now. A pending keystroke was cancelled above.
    if (onSearch && sentSearchRef.current) {
      sentSearchRef.current = "";
      onSearch("");
    }
    if (opts.restoreFocus) {
      triggerRef.current?.focus({ preventScroll: true });
    } else if (hasFocusRef.current) {
      settleBlur();
    }
  }

  function addNew(text: string) {
    proposalProps.onUserEdit?.();
    if (!multiple) {
      onAddNew?.(text);
      close({ restoreFocus: true });
      return;
    }
    // In AI mode `values` is the proposal; commit it so the caller adds to it, not to the record.
    if (isAiMode) {
      if (isMultiSelectTree && menuTree) commitTree(selectedKeys);
      else commit(values, optionsForValues(values));
    }
    onAddNew?.(text);
    // Clearing the search hides the add row, so a second press can't add the text twice.
    onSearchChange("");
  }

  function settleBlur() {
    hasFocusRef.current = false;
    maybeCall(proposalProps.onUserBlur);
    maybeCall(onBlur);
  }

  // Short menus skip search, unless `onSearch` refetches or `onAddNew` needs the typed text. The count includes a not-yet-loaded `current`.
  const showSearch = serverSearch || canAddNew || allOptions.length > searchOptionLimit;

  // Focus the search, or the list when there is no search. Leave option focus unset until a keyboard move.
  useLayoutEffect(() => {
    if (!isOpen) return;
    const keyTarget = showSearch ? searchRef.current : listRef.current;
    keyTarget?.focus({ preventScroll: true });
    selectionManager.setFocusedKey(null);
    selectionManager.setFocused(false);
    // Only on open, and when search appears after a lazy load. Later selection changes shouldn't move focus.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, showSearch]);

  // Typing starts a new list, so drop any keyboard highlight until the next arrow.
  function onSearchChange(value: string) {
    setSearch(value);
    setSearchCollapsedKeys(new Set());
    selectionManager.setFocusedKey(null);
    selectionManager.setFocused(false);
    if (onSearch) debouncedOnSearch(value);
  }

  function focusKey(key: Key | null) {
    if (key == null) return;
    // `isFocused` is what paints the row. Set it here so open and search can leave it off.
    selectionManager.setFocused(true);
    selectionManager.setFocusedKey(key);
  }

  function setTreeExpanded(key: string, expand: boolean) {
    if (search) setSearchCollapsedKeys((prev) => withKey(prev, key, !expand));
    else setExpandedKeys((prev) => withKey(prev ?? new Set(), key, expand));
    // Collapsing would hide a focused descendant, so focus moves up to the group.
    const focused = selectionManager.focusedKey;
    if (!expand && menuTree && focused != null && isDescendant(menuTree, String(focused), key)) focusKey(key);
  }

  /** Right expands a group, then steps into it. Left collapses a group, then steps out to its parent. */
  function onTreeArrow(e: KeyboardEvent<HTMLElement>, current: Key | null) {
    const node = menuTree && current != null ? menuTree.nodes.get(String(current)) : undefined;
    // With no row highlighted, the search input keeps its caret keys.
    if (!node) return;
    const hasChildren = node.childKeys.length > 0;
    const expanded = hasChildren && isExpanded(node.key);
    if (e.key === "ArrowRight" && hasChildren) {
      e.preventDefault();
      if (expanded) focusKey(state.collection.getKeyAfter(node.key));
      else setTreeExpanded(node.key, true);
    } else if (e.key === "ArrowLeft") {
      if (expanded) {
        e.preventDefault();
        setTreeExpanded(node.key, false);
      } else if (node.parentKey !== undefined) {
        e.preventDefault();
        focusKey(node.parentKey);
      }
    }
  }

  function onMenuKeyDown(e: KeyboardEvent<HTMLElement>) {
    const current = selectionManager.focusedKey;
    switch (e.key) {
      case "ArrowRight":
      case "ArrowLeft":
        if (isMultiSelectTree) onTreeArrow(e, current);
        break;
      case "ArrowDown":
        e.preventDefault();
        focusKey(
          current == null
            ? keyboardDelegate.getFirstKey()
            : (keyboardDelegate.getKeyBelow(current) ?? keyboardDelegate.getFirstKey()),
        );
        break;
      case "ArrowUp":
        e.preventDefault();
        focusKey(
          current == null
            ? keyboardDelegate.getLastKey()
            : (keyboardDelegate.getKeyAbove(current) ?? keyboardDelegate.getLastKey()),
        );
        break;
      case "PageDown":
        e.preventDefault();
        focusKey(current == null ? keyboardDelegate.getFirstKey() : keyboardDelegate.getKeyPageBelow(current));
        break;
      case "PageUp":
        e.preventDefault();
        focusKey(current == null ? keyboardDelegate.getLastKey() : keyboardDelegate.getKeyPageAbove(current));
        break;
      case "Home":
        e.preventDefault();
        focusKey(keyboardDelegate.getFirstKey());
        break;
      case "End":
        e.preventDefault();
        focusKey(keyboardDelegate.getLastKey());
        break;
      case "Enter": {
        e.preventDefault();
        const key = selectionManager.focusedKey;
        if (key != null && !state.disabledKeys.has(key)) selectionManager.select(key);
        break;
      }
      case "Escape":
        e.preventDefault();
        // Keep an enclosing Modal from also closing.
        e.stopPropagation();
        close({ restoreFocus: true });
        break;
      case "Tab":
        // The menu is portaled to the end of <body>; tabbing out would leave the page, so return to the trigger.
        e.preventDefault();
        close({ restoreFocus: true });
        break;
      default:
        break;
    }
  }

  function onTriggerKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    // Enter and Space activate the button's click. Arrows only open.
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      open();
    }
  }

  function onTriggerFocus() {
    if (hasFocusRef.current) return;
    hasFocusRef.current = true;
    maybeCall(onFocus);
  }

  function onTriggerBlur() {
    // Moving into the open menu keeps the field "focused"; close() settles blur otherwise.
    if (isOpen) return;
    settleBlur();
  }

  const focusedKey = selectionManager.focusedKey;
  const focusedIndex = focusedKey != null ? state.collection.getItem(focusedKey)?.index : undefined;
  const activeDescendant = isOpen && focusedIndex !== undefined ? optionDomId(listId, focusedIndex) : undefined;
  const initialIndex = Math.max(
    0,
    treeRows
      ? treeRows.findIndex(({ node }) => revealKeys.has(node.valueKey))
      : filteredOptions.findIndex((o) => revealKeys.has(valueToKey(getOptionValue(o)))),
  );

  // Same path as the proposal. The option's own name shows until the loaded list includes its parents.
  const selectedText =
    !multiple && selectedOptions[0] !== undefined
      ? isSingleSelectTree && menuTree
        ? (optionPathLabel(menuTree, valueToKey(getOptionValue(selectedOptions[0])), getOptionLabel) ??
          getOptionLabel(selectedOptions[0]))
        : getOptionLabel(selectedOptions[0])
      : "";
  const hasSelection = menuTree ? selectedKeys.size > 0 : values.length > 0;
  // A single select's pick wins over "Mixed"; the other mixed values keep their dots.
  const isMixed = dottedKeys.size > 0 && (multiple || !hasSelection);
  // A selection list keeps its placeholder in the field, because the chosen options render below it.
  const showListPlaceholder = selectionView === "selectionList" && !!placeholder && !isMixed && !selectedText;
  // `inField` and `badgeOnly` leave this empty once something is selected; the badge and pills draw the selection.
  // A selection list with a placeholder keeps that text. An empty field shows nothing-selected text, then the placeholder.
  const displayText = isMixed
    ? mixedLabel
    : selectedText || (hasSelection && !showListPlaceholder ? "" : nothingSelectedText || placeholder || "");
  const isPlaceholder =
    !isMixed && !selectedText && !nothingSelectedText && !!placeholder && (!hasSelection || showListPlaceholder);
  // `label` is the plain text for the badge and in-field pills. `node` is the selection list's pill, which defaults to
  // the menu label.
  const toSelectedLabel = (option: O) => ({
    key: valueToKey(getOptionValue(option)),
    label: getOptionLabel(option),
    node: getOptionPillLabel?.(option) ?? getOptionMenuLabel?.(option, false) ?? getOptionLabel(option),
  });
  const bucketedSelectedOptions = useMemo(
    () =>
      isMultiSelectTree && getChildren && tree?.display
        ? bucketTreeSelection(selectedOptions, getChildren)[tree.display]
        : multiple
          ? selectedOptions
          : [],
    [isMultiSelectTree, getChildren, tree?.display, multiple, selectedOptions],
  );
  const selectedLabels = bucketedSelectedOptions.map(toSelectedLabel);
  // While mixed, the badge also counts the dotted values, in menu order. The pills stay selected-only.
  const badgeKeys = isMixed ? new Set([...selectedLabels.map(({ key }) => key), ...dottedKeys]) : undefined;
  const badgeLabels = badgeKeys
    ? [...optionsByKey]
        .filter(([key]) => badgeKeys.has(key))
        .map(([key, option]) => ({ key, label: getOptionLabel(option) }))
    : selectedLabels;
  const partialKeys = useMemo(
    () => (isMultiSelectTree && menuTree ? partiallySelectedKeys(menuTree, selectedKeys) : undefined),
    [isMultiSelectTree, menuTree, selectedKeys],
  );
  const treeRowStates = useMemo(
    () =>
      treeRows
        ? new Map(
            treeRows.map(({ node, level }) => [
              node.key,
              {
                level,
                hasChildren: node.childKeys.length > 0,
                isExpanded: isMultiSelectTree ? node.childKeys.length > 0 && isExpanded(node.key) : true,
                isIndeterminate: isMultiSelectTree && !!partialKeys?.has(node.key),
              },
            ]),
          )
        : undefined,
    // Listing `isExpanded` would rebuild the rows on every render, since it is a new function each time.
    // The deps name the state it reads instead: expandedKeys, searchCollapsedKeys, search, and serverSearch.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
    [treeRows, isMultiSelectTree, partialKeys, expandedKeys, searchCollapsedKeys, search, serverSearch],
  );

  /** Values the proposal removes that are not selected now. A tree shows the same `display` bucket as the selected pills. */
  function getRemovedOptions(): O[] {
    if (!multiple || !removedValues) return [];
    const removed = removedValues.flatMap((value) => {
      const key = valueToKey(value);
      // A dotted mixed value already has its own pill, so it is not listed twice.
      if (selectedKeys.has(key) || dottedKeys.has(key) || ignoredKeys.has(key)) return [];
      const option = optionsByKey.get(key) ?? (menuTree ? undefined : rememberedRemovedRef.current.get(key));
      if (!option) return [];
      return [option];
    });
    return isMultiSelectTree && getChildren && tree?.display
      ? bucketTreeSelection(removed, getChildren)[tree.display]
      : removed;
  }

  /** Dotted mixed values in menu order, grouped by how many records hold them. */
  function getMixedGroups(): SelectionListGroup[] {
    if (!mixedValueCounts) return [];
    const { total, subject, getCount } = mixedValueCounts;
    const mixed = [...optionsByKey]
      .filter(([key]) => dottedKeys.has(key))
      .map(([key, option]) => {
        const mixedValue = getOptionValue(option);
        return {
          count: getCount(mixedValue),
          pill: {
            id: key,
            value: toSelectedLabel(option).node,
            // `values` can't say "remove from every record", so the X only reports it, and stays hidden without `onRemoveMixedValue`.
            disabled: !onRemoveMixedValue || isDisabled || isReadOnly || disabledKeySet.has(key),
            onRemove: () => onRemoveMixedValue?.(mixedValue),
          },
        };
      });
    const counts = [...new Set(mixed.map(({ count }) => count))].sort((a, b) => b - a);
    return counts.map((count) => ({
      key: `mixed-${count}`,
      caption: `Applied to ${count} of ${total} ${subject}.`,
      options: mixed.filter((m) => m.count === count).map(({ pill }) => pill),
    }));
  }

  /** Keeps a value the proposal removes, as selecting it in the menu would. */
  function ignoreRemoved(option: O) {
    proposalProps.onUserEdit?.();
    setIgnoredKeys((prev) => new Set(prev).add(valueToKey(getOptionValue(option))));
    if (isMultiSelectTree && menuTree) {
      commitTree(toggleTreeSelection(menuTree, selectedKeys, valueToKey(getOptionValue(option)), true, disabledKeySet));
      return;
    }
    const next = [...values, getOptionValue(option)];
    commit(next, [...optionsForValues(values), option]);
  }

  function deselect(key: string) {
    if (!multiple || disabledKeySet.has(key)) return;
    proposalProps.onUserEdit?.();
    if (isMultiSelectTree && menuTree) {
      const toggledKeys = toggleTreeSelection(menuTree, selectedKeys, key, false, disabledKeySet);
      commitTree(toggledKeys, key);
      return;
    }
    // Remove the clicked value. A tree pill uses `toggleTreeSelection` above, which also clears its parent.
    const next = values.filter((value) => valueToKey(value) !== key);
    commit(next, optionsForValues(next));
  }

  /** The option for each value in `next`: the one still in the list, or the stored copy if the caller removed it. */
  function optionsForValues(next: readonly V[]): O[] {
    return next.flatMap((value) => {
      const option = optionForKey(valueToKey(value), optionsByKey, rememberedSelectedRef.current);
      return option ? [option] : [];
    });
  }

  /** Remembers each option first, so its label survives `options` changing in the same update, i.e. the `onSearch("")` on close. */
  function commit(nextValues: V[], nextOptions: O[]) {
    for (const option of nextOptions) rememberedSelectedRef.current.set(valueToKey(getOptionValue(option)), option);
    onCommit(nextValues, nextOptions);
  }

  /**
   * Commits the options `nextKeys` selects in the current tree, then selected values that tree no longer contains.
   * `clearedKey`, if set, is the pill the user removed, so that value is not added back. (clearedKey is only passed via `deselect`)
   */
  function commitTree(nextKeys: ReadonlySet<string>, clearedKey?: string) {
    if (!menuTree) return;
    const selectedInTree = selectedTreeOptions(menuTree, nextKeys);
    // A value still in the tree follows `nextKeys` only, so a deselect there is not copied from the previous selection.
    const seen = new Set<string>();
    const keptSelections = values.flatMap((value) => {
      const key = valueToKey(value);
      // Still in the tree, just removed via its pill, or already kept.
      if (menuTree.nodesByValueKey.has(key) || key === clearedKey || seen.has(key)) return [];
      const option = optionForKey(key, optionsByKey, rememberedSelectedRef.current);
      if (!option) return [];
      seen.add(key);
      return [option];
    });
    const nextOptions = [...selectedInTree, ...keptSelections];
    commit(
      nextOptions.map((option) => getOptionValue(option)),
      nextOptions,
    );
  }

  const triggerProps: MenuSelectTriggerState = {
    isDisabled,
    isReadOnly,
    isOpen,
    listId,
    triggerId,
    labelId,
    valueId,
    errorId,
    hoverProps,
    focusProps,
    isFocusVisible,
    isHovered,
    open,
    close,
    onKeyDown: onTriggerKeyDown,
    onFocus: onTriggerFocus,
    onBlur: onTriggerBlur,
    displayText,
    isPlaceholder,
    isMixed,
    badgeLabels,
    proposalProps,
  };
  const searchProps: MenuSearchState = {
    show: showSearch,
    value: search,
    onChange: onSearchChange,
    listId,
    activeDescendant,
    onKeyDown: onMenuKeyDown,
  };
  const menuProps: MenuSelectMenu<O> = {
    isOpen,
    close,
    listId,
    state,
    loading: optionsLoading,
    disabledReasons,
    getOptionTooltip,
    initialIndex,
    selectionMode,
    tree: treeRowStates ? { rows: treeRowStates, setExpanded: setTreeExpanded } : undefined,
    mixed: dottedKeys.size > 0 ? { keys: dottedKeys, legendId } : undefined,
    onKeyDown: onMenuKeyDown,
    activeDescendant,
  };

  // Refs stay beside each group. An object that holds a ref is itself a ref, so reading it during render is invalid.
  return {
    triggerRef,
    trigger: triggerProps,
    searchRef,
    search: searchProps,
    listRef,
    menu: menuProps,
    selections: {
      options: selectedLabels.map(({ key, label }) => ({
        key,
        label,
        disabled: disabledKeySet.has(key) ? (disabledReasons[key] ?? true) : false,
      })),
      onDeselect: deselect,
    },
    selectionList: [
      {
        key: "all",
        caption: mixedValueCounts && `Applied to all ${mixedValueCounts.subject}.`,
        options: [
          ...selectedLabels.map(({ key, node }) => ({
            id: key,
            value: node,
            aiMode: isAiMode,
            disabled: isDisabled || isReadOnly || disabledKeySet.has(key),
            onRemove: () => deselect(key),
          })),
          ...getRemovedOptions().map((option) => {
            const { key, node } = toSelectedLabel(option);
            return {
              id: key,
              value: node,
              disabled: isDisabled || isReadOnly || disabledKeySet.has(key),
              onIgnore: () => ignoreRemoved(option),
            };
          }),
        ],
      },
      ...getMixedGroups(),
    ].filter(({ options }) => options.length > 0),
  };
}

/** Stores a selected option while the list still has it, and forgets it once it is no longer selected. */
function syncRememberedOptions<O, V extends Value>(
  remembered: Map<string, O>,
  values: readonly V[],
  optionsByKey: ReadonlyMap<string, O>,
): void {
  const selected = new Set<string>();
  for (const value of values) {
    const key = valueToKey(value);
    selected.add(key);
    const option = optionsByKey.get(key);
    if (option) remembered.set(key, option);
  }
  for (const key of remembered.keys()) {
    if (!selected.has(key)) remembered.delete(key);
  }
}

/** The listed option, or the copy kept after the caller removed it from `options`. */
function optionForKey<O>(
  key: string,
  optionsByKey: ReadonlyMap<string, O>,
  remembered: ReadonlyMap<string, O>,
): O | undefined {
  return optionsByKey.get(key) ?? remembered.get(key);
}

/**
 * The option for each selected value, from the current list or the stored copy if that option was removed.
 * A tree returns its selected nodes first, then any selected value it no longer contains.
 */
function resolveSelectedOptions<O, V extends Value>(
  values: readonly V[],
  menuTree: MenuTree<O> | undefined,
  selectedKeys: ReadonlySet<string>,
  optionsByKey: ReadonlyMap<string, O>,
  remembered: ReadonlyMap<string, O>,
  getOptionValue: (opt: O) => V,
): O[] {
  if (!menuTree) {
    return values.flatMap((value) => {
      const option = optionForKey(valueToKey(value), optionsByKey, remembered);
      return option ? [option] : [];
    });
  }
  const selectedInTree = selectedTreeOptions(menuTree, selectedKeys);
  const seen = new Set(selectedInTree.map((option) => valueToKey(getOptionValue(option))));
  // Selected values the current tree no longer contains. The stored copy still has the option.
  const keptSelections: O[] = [];
  for (const value of values) {
    const key = valueToKey(value);
    if (seen.has(key)) continue;
    const option = optionForKey(key, optionsByKey, remembered);
    if (!option) continue;
    seen.add(key);
    keptSelections.push(option);
  }
  return [...selectedInTree, ...keptSelections];
}

/** Labels in option-list order, so a reordered selection still reads as the same value. */
function labelsFor<O, V extends Value>(
  values: readonly V[],
  options: readonly O[],
  getOptionValue: (opt: O) => V,
  getOptionLabel: (opt: O) => string,
): string[] {
  const keys = new Set(values.map(valueToKey));
  const seen = new Set<string>();
  const labels: string[] = [];
  for (const option of options) {
    const key = valueToKey(getOptionValue(option));
    // A tree can list one value under several parents. The proposal names it once.
    if (!keys.has(key) || seen.has(key)) continue;
    seen.add(key);
    labels.push(getOptionLabel(option));
  }
  return labels;
}

/** Path from the root to `valueKey`, joined with ` > `. Callers put each value under one parent; the first match is the path. */
function optionPathLabel<O>(
  tree: MenuTree<O>,
  valueKey: string,
  getOptionLabel: (opt: O) => string,
): string | undefined {
  const node = tree.nodesByValueKey.get(valueKey)?.[0];
  if (!node) return undefined;
  const labels: string[] = [];
  let current: MenuTreeNode<O> | undefined = node;
  while (current) {
    labels.unshift(getOptionLabel(current.option));
    current = current.parentKey === undefined ? undefined : tree.nodes.get(current.parentKey);
  }
  return labels.join(" > ");
}

function rootNodes<O>(tree: MenuTree<O>): MenuTreeNode<O>[] {
  return tree.orderedKeys
    .filter((key) => tree.nodes.get(key)!.parentKey === undefined)
    .map((key) => tree.nodes.get(key)!);
}

function childNodes<O>(tree: MenuTree<O>, node: MenuTreeNode<O>): MenuTreeNode<O>[] {
  return node.childKeys.map((key) => tree.nodes.get(key)!);
}

function withKey(keys: ReadonlySet<string>, key: string, include: boolean): ReadonlySet<string> {
  const next = new Set(keys);
  if (include) next.add(key);
  else next.delete(key);
  return next;
}

function isDescendant<O>(tree: MenuTree<O>, key: string, ancestorKey: string): boolean {
  let parentKey = tree.nodes.get(key)?.parentKey;
  while (parentKey !== undefined) {
    if (parentKey === ancestorKey) return true;
    parentKey = tree.nodes.get(parentKey)?.parentKey;
  }
  return false;
}

function matchesSearch<O>(
  option: O,
  query: string,
  getOptionLabel: (opt: O) => string,
  getOptionSearchText: ((opt: O) => string | readonly string[]) | undefined,
  contains: (text: string, substring: string) => boolean,
): boolean {
  if (contains(getOptionLabel(option), query)) return true;
  const extra = getOptionSearchText?.(option);
  const terms = typeof extra === "string" ? [extra] : extra;
  return terms?.some((term) => contains(term, query)) ?? false;
}

/** The trimmed search for the add row, or `undefined` when it's blank or names an option other than the `unsetLabel` row. */
function maybeNewOptionText<O>(
  search: string,
  options: readonly O[],
  getOptionLabel: (opt: O) => string,
  collator: Intl.Collator,
): string | undefined {
  const text = search.trim();
  if (!text) return undefined;
  const exists = options.some(
    (option) => option !== unsetOption && collator.compare(getOptionLabel(option).trim(), text) === 0,
  );
  return exists ? undefined : text;
}

/** Namespaced so it can't collide with an option's `valueKey`. */
const addNewKey = "beam-menu-add-new";

/** Menus with this many options or fewer omit the search field, unless `onSearch` or `onAddNew` is set. */
export const searchOptionLimit = 8;

/** Wait before calling `onSearch`, matching the old select field. */
const onSearchDelay = 300;

/**
 * Reuses React Aria's `ListKeyboardDelegate` for arrows, Home, and End.
 * Page Up/Down measure rendered rows, which under-counts a virtualized list, so those step 10 keys instead.
 */
class MenuSelectKeyboardDelegate<T> extends ListKeyboardDelegate<T> {
  /** Rows skipped by Page Up / Page Down. */
  private static readonly pageSize = 10;

  override getKeyPageBelow(key: Key): Key | null {
    return this.stepKeys(key, "below");
  }

  override getKeyPageAbove(key: Key): Key | null {
    return this.stepKeys(key, "above");
  }

  private stepKeys(key: Key, direction: "below" | "above"): Key | null {
    let next: Key | null = key;
    for (let index = 0; index < MenuSelectKeyboardDelegate.pageSize; index += 1) {
      if (next == null) return next;
      const candidate: Key | null = direction === "below" ? this.getKeyBelow(next) : this.getKeyAbove(next);
      if (candidate == null) return next;
      next = candidate;
    }
    return next;
  }
}
