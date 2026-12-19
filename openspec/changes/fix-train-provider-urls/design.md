# Design

## 1. Provider fields

`TRAIN_FIELDS` (`origin`, `destination`, `departDate`, `returnDate`, `adults`, `children`, `railClass`, `directOnly`) lives in `lib/train-links/search.ts`. Each provider has `fields: TrainField[]`, and `trainProviderFields` maps provider id → fields. Unit tests pin the field lists and the exact URLs for the CRT-14 example (Berlin Hbf → Wrocław Główny, 18–21 Dec, 1 adult, 2nd class, direct).

## 2. Hover highlighting

- `ProviderLinks` takes an optional `onProviderHover(id | null)`. Provider pills (`li`) and grid rows (`tr`) call it on `mouseenter`/`focus` with their id, and with `null` on `mouseleave`/`blur`.
- `TravelSearchForm` keeps `hintProvider` state, clears it when the tab changes, and wraps each trains field in `fieldHintProps(used, fields)`:
  - used → primary outline (`outline-2 outline-offset-4`, no layout shift), `data-field-state="used"`;
  - unused → `opacity-40`, `data-field-state="unused"`. Not `inert` or `disabled`: a pointer passing over a link would take focus from a field being typed in.
- Removing a provider (its X) clears the hover, since unmounting the pill under the pointer fires neither `mouseleave` nor `blur`.
- Direct trains only is its own form value, `trainDirectOnly`, passed to `toTrainSearch` as `directOnly`, so it never changes the flight links.
- A note (`train-providers-note`) above the links: "Not every site takes every detail. Hover a site to see which fields its link fills in."
- The popover row from the first PR revision is removed. `fieldHintProps` and `hintClass` live in `fieldHint.ts`.

## 3. Tests

Cypress: hovering (`trigger("mouseover")`) Trainline marks Class as unused (not inert) and From as used. Hovering Deutsche Bahn marks Class and Direct as used and Children as unused. Moving off clears every `data-field-state`.
