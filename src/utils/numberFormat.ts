import type { NumberFieldProps, NumberFieldType } from "src/inputs/NumberField";

type NumberFormatProps = Pick<
  NumberFieldProps,
  | "type"
  | "numberFormatOptions"
  | "truncate"
  | "numFractionDigits"
  | "numIntegerDigits"
  | "useGrouping"
  | "displayDirection"
>;

/** The `Intl.NumberFormatOptions` `NumberField` displays its value with. Shared with the table's number cells. */
export function getNumberFormatOptions(props: NumberFormatProps): Intl.NumberFormatOptions {
  const {
    type,
    numberFormatOptions,
    truncate = false,
    numFractionDigits = type === "dollars" ? 2 : undefined,
    numIntegerDigits,
    useGrouping = true,
    displayDirection = false,
  } = props;
  if (numberFormatOptions !== undefined) {
    return numberFormatOptions;
  }

  const defaultFormatOptions: Intl.NumberFormatOptions = {
    [truncate ? "maximumFractionDigits" : "minimumFractionDigits"]: numFractionDigits,
    ...(numIntegerDigits !== undefined && { minimumIntegerDigits: numIntegerDigits }),
    useGrouping,
    signDisplay: displayDirection ? "always" : "auto",
  };
  const typeFormat =
    type === "percent"
      ? { style: "percent" }
      : type === "basisPoints"
        ? { style: "percent", minimumFractionDigits: 2 }
        : type === "cents"
          ? { style: "currency", currency: "USD", minimumFractionDigits: 2 }
          : type === "mills"
            ? { style: "currency", currency: "USD", minimumFractionDigits: 3 }
            : type === "dollars"
              ? { style: "currency", currency: "USD", minimumFractionDigits: numFractionDigits ?? 2 }
              : type === "days"
                ? { style: "unit", unit: "day", unitDisplay: "long" as const, maximumFractionDigits: 0 }
                : {};

  return { ...defaultFormatOptions, ...typeFormat } as any;
}

/**
 * What a stored value is divided by before formatting, i.e. `100` turns cents into dollars, or a whole percent into the
 * fraction `Intl` expects.
 */
export function getNumberFactor(type: NumberFieldType | undefined): number {
  return type === "percent" || type === "cents" ? 100 : type === "mills" ? 1_000 : type === "basisPoints" ? 10_000 : 1;
}
