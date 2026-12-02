"use client";

import * as React from "react";
import { Slider as SliderPrimitive } from "@base-ui/react/slider";

import { cn } from "@/lib/utils";

type SliderProps = Omit<SliderPrimitive.Root.Props<number[]>, "className"> & {
  className?: string;
  /** aria-label for each thumb, by index. */
  getThumbLabel?: (index: number) => string;
  /** aria-valuetext for each thumb, e.g. a formatted price. */
  getThumbValueText?: (value: number, index: number) => string;
  /** data-cy prefix; each thumb input gets `<prefix>-thumb-<index>`. */
  "data-cy"?: string;
};

/** Range slider with one thumb per value. */
function Slider({
  className,
  value,
  defaultValue,
  getThumbLabel,
  getThumbValueText,
  "data-cy": dataCy,
  ...props
}: SliderProps) {
  const thumbCount = (value ?? defaultValue ?? [0]).length;

  return (
    <SliderPrimitive.Root
      data-slot="slider"
      data-cy={dataCy}
      value={value}
      defaultValue={defaultValue}
      className={cn("w-full touch-none select-none", className)}
      {...props}
    >
      <SliderPrimitive.Control className="relative flex h-6 w-full items-center">
        <SliderPrimitive.Track className="bg-input relative h-1.5 w-full rounded-full">
          <SliderPrimitive.Indicator className="bg-primary absolute h-full rounded-full" />
          {Array.from({ length: thumbCount }, (_, index) => (
            <SliderPrimitive.Thumb
              key={index}
              index={index}
              getAriaLabel={
                getThumbLabel ? () => getThumbLabel(index) : undefined
              }
              getAriaValueText={
                getThumbValueText
                  ? (_formatted, value) => getThumbValueText(value, index)
                  : undefined
              }
              inputRef={(input) => {
                if (input && dataCy) {
                  input.setAttribute("data-cy", `${dataCy}-thumb-${index}`);
                }
              }}
              className="border-primary bg-background has-[:focus-visible]:ring-ring/50 size-4 rounded-full border-2 shadow-sm outline-none has-[:focus-visible]:ring-[3px]"
            />
          ))}
        </SliderPrimitive.Track>
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  );
}

export { Slider };
