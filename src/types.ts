import type React from "react";
import type { Temporal } from "temporal-polyfill";

export type PlainDate = Temporal.PlainDate;

export type DateRange = {
  from: PlainDate | undefined;
  to?: PlainDate | undefined;
};

export type DateMatcher = PlainDate | PlainDate[] | DateRange | ((date: PlainDate) => boolean);

export type HasIdIsh<V = string> = { id: V } | { code: V };
export type HasNameIsh = { name: string } | { displayName: string } | { label: string };
export type HasIdAndName<V = string> = { id: V; name: string };

/** A value that may be missing, as either `null` or `undefined`, e.g. a nullable GraphQL field. */
export type Maybe<T> = T | null | undefined;

export type Optional<T, K extends keyof T> = Omit<T, K> & Partial<T>;
export type CheckFn = () => boolean;
export type CanCloseCheck = { check: CheckFn; discardText?: string; continueText?: string } | CheckFn;
export function assertNever(x: never): never {
  throw new Error("Unexpected object: " + x);
}
export type AnyObject = Record<string, unknown>;
export type ChildrenOnly = { children: React.ReactNode };
/** Like Omit, but applies to each member of a union instead of collapsing the union. */
export type DistributiveOmit<T, K extends keyof T> = T extends unknown ? Omit<T, K> : never;
