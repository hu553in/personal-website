"use client";

import {
  Field as FieldPrimitive,
  FieldLabel,
  FieldLegend,
  FieldSet as FieldSetPrimitive,
} from "@ui-sdk/react/field";

const FieldSet = ({
  legend,
  children,
}: {
  legend: string;
  children: React.ReactNode;
}) => (
  <FieldSetPrimitive className="flex min-w-0 flex-col gap-4">
    <FieldLegend className="sr-only">{legend}</FieldLegend>
    {children}
  </FieldSetPrimitive>
);

const Field = ({
  children,
  label,
}: {
  children: React.ReactNode;
  label: string;
}) => (
  <FieldPrimitive className="flex flex-col gap-1.5">
    <FieldLabel className="mono-meta">{label}</FieldLabel>
    {children}
  </FieldPrimitive>
);

export { Field, FieldSet };
