"use client";

import { useRouter } from "next/navigation";
import { type KeyboardEvent, type ReactNode, useId, useRef, useState } from "react";
import { Kbd } from "@/components/kit/kbd";
import { SearchIcon } from "@/components/search/search-icon";
import { emphasise } from "@/lib/palette/match";
import { searchHref } from "@/lib/views";
import { usePlaces } from "./use-places";
import "./palette.css";

const PROMPT = "Go to a feed or folder, or search posts";

/**
 * What's inside the open palette: a text field that keeps focus, and the list
 * it filters. The arrow keys move the selection through the list, which
 * screen readers follow with aria-activedescendant.
 */
export function PaletteSearch({ onDone }: { onDone: () => void }) {
  const router = useRouter();
  const id = useId();
  const list = useRef<HTMLDivElement>(null);
  const [text, setText] = useState("");
  const [moved, setMoved] = useState<string | null>(null);
  const query = text.trim();
  const groups = usePlaces(query);

  // Each option is its URL. Searching comes last: it's one Up from the top.
  const searchUrl = query ? searchHref(query, {}) : null;
  const hrefs = groups.flatMap((group) => group.places.map((place) => place.href));
  if (searchUrl) hrefs.push(searchUrl);
  const selected = moved !== null && hrefs.includes(moved) ? moved : hrefs[0];
  const optionId = (href: string) => `${id}-${href}`;

  const go = (href: string) => {
    onDone();
    router.push(href);
  };

  const move = (by: 1 | -1) => {
    if (selected === undefined) return;
    const index = (hrefs.indexOf(selected) + by + hrefs.length) % hrefs.length;
    const href = hrefs[index];
    if (href === undefined) return;
    setMoved(href);
    // The first one brings its heading back into view too.
    if (index === 0) list.current?.scrollTo({ top: 0 });
    else document.getElementById(optionId(href))?.scrollIntoView({ block: "nearest" });
  };

  const onKeyDown = (event: KeyboardEvent) => {
    // Enter and the arrows belong to an unfinished character first.
    if (event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown") move(1);
    else if (event.key === "ArrowUp") move(-1);
    else if (event.key === "Enter" && selected !== undefined) go(selected);
    else return;
    event.preventDefault();
  };

  const option = (href: string) => ({
    id: optionId(href),
    selected: href === selected,
    onPoint: () => setMoved(href),
    onChoose: () => go(href),
  });

  return (
    <>
      <div className="palette-input-row">
        <SearchIcon className="text-text-3 shrink-0" />
        <input
          type="text"
          role="combobox"
          aria-expanded
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={selected === undefined ? undefined : optionId(selected)}
          aria-label={PROMPT}
          placeholder={PROMPT}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setMoved(null);
            list.current?.scrollTo({ top: 0 });
          }}
          onKeyDown={onKeyDown}
          enterKeyHint="go"
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          dir="auto"
          className="palette-input text-text-1 placeholder:text-text-3 h-full min-w-0 flex-1 truncate bg-transparent text-lg"
        />
      </div>
      <div
        ref={list}
        id={`${id}-list`}
        role="listbox"
        aria-label="Results"
        className="palette-list"
      >
        {groups.map(({ heading, places }) => (
          // biome-ignore lint/a11y/useSemanticElements: a fieldset can't group a listbox's options.
          <div
            key={heading}
            role="group"
            aria-labelledby={`${id}-${heading}`}
            className="not-first:mt-2"
          >
            <div id={`${id}-${heading}`} className="text-text-3 px-2 py-1 text-xs font-medium">
              {heading}
            </div>
            {places.map(({ name, href, icon, ranges }) => (
              <Option key={href} {...option(href)} icon={icon}>
                {emphasise(name, ranges).map((part) =>
                  part.matched ? (
                    <mark key={part.start} className="bg-transparent font-semibold text-inherit">
                      {part.text}
                    </mark>
                  ) : (
                    part.text
                  ),
                )}
              </Option>
            ))}
          </div>
        ))}
        {searchUrl && (
          <div
            role="presentation"
            className="not-first:border-line-1 not-first:mt-2 not-first:border-t not-first:pt-2"
          >
            <Option {...option(searchUrl)} icon={<SearchIcon className="text-text-3 shrink-0" />}>
              Search for “<bdi>{query}</bdi>”
            </Option>
          </div>
        )}
      </div>
      <div aria-hidden className="palette-footer text-text-3 text-xs">
        <Hint keys={["↑", "↓"]}>Move</Hint>
        <Hint keys={["↵"]}>Open</Hint>
        <Hint keys={["esc"]}>Close</Hint>
      </div>
    </>
  );
}

interface OptionProps {
  id: string;
  selected: boolean;
  /** The mouse moved over it. Not "entered": the list also scrolls under a still mouse. */
  onPoint: () => void;
  onChoose: () => void;
  icon: ReactNode;
  children: ReactNode;
}

function Option({ id, selected, onPoint, onChoose, icon, children }: OptionProps) {
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: focus stays in the field, which handles the keys.
    <div
      id={id}
      role="option"
      aria-selected={selected}
      tabIndex={-1}
      className="palette-option text-md text-text-1"
      onPointerMove={selected ? undefined : onPoint}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onChoose}
    >
      {icon}
      <span dir="auto" className="min-w-0 flex-1 truncate text-left">
        {children}
      </span>
    </div>
  );
}

function Hint({ keys, children }: { keys: string[]; children: string }) {
  return (
    <span className="flex items-center gap-1">
      {keys.map((key) => (
        <Kbd key={key} always>
          {key}
        </Kbd>
      ))}
      <span className="ml-0.5">{children}</span>
    </span>
  );
}
