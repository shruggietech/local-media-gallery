// SPDX-License-Identifier: Apache-2.0
"use client";

import { Fragment, useMemo, useState, type ReactNode } from "react";
import { Button } from "@brand/web/react/server";
import Prism from "prismjs";
import "prismjs/components/prism-json";
import styles from "./SidecarJson.module.css";

Object.assign(Prism, { manual: true });

const maxRichLength = 256 * 1024;
const maxRichTokens = 4000;
const maxRichDepth = 32;
const tokenKinds: Record<string, string> = {
  property: "key",
  string: "string",
  number: "number",
  boolean: "boolean",
  null: "null",
  punctuation: "punctuation",
  operator: "punctuation",
};

interface JsonToken {
  text: string;
  kind?: string;
}

interface Fold {
  kind: "Object" | "Array";
  end: number;
}

interface JsonLine {
  depth: number;
  tokens: JsonToken[];
  fold?: Fold;
}

function readTokens(source: string) {
  if (!Prism.languages.json || source.length > maxRichLength) return;
  const tokens: JsonToken[] = [];
  for (const token of Prism.tokenize(source, Prism.languages.json)) {
    if (typeof token === "string") {
      if (!/^[ \t\r\n]*$/u.test(token)) return;
      continue;
    }
    const kind = tokenKinds[token.type];
    if (!kind || typeof token.content !== "string" || tokens.length === maxRichTokens) return;
    tokens.push({ text: token.content, kind });
  }
  return tokens;
}

function formatJson(source: string) {
  const prefix = source.startsWith("\uFEFF") ? "\uFEFF" : "";
  const tokens = readTokens(source.slice(prefix.length));
  if (!tokens?.length) return;

  let line: JsonLine = { depth: 0, tokens: prefix ? [{ text: prefix }] : [] };
  const lines = [line];
  const groups: { start: JsonLine; endToken: "}" | "]" }[] = [];

  function breakLine() {
    line = { depth: groups.length, tokens: [] };
    lines.push(line);
  }

  // Only adjust whitespace between tokens, preserving literal numbers, escapes, and duplicate keys.
  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index];
    if (token.text === "}" || token.text === "]") {
      const group = groups.pop();
      if (group?.endToken !== token.text) return;
      breakLine();
      group.start.fold = { kind: token.text === "}" ? "Object" : "Array", end: lines.length - 1 };
    }
    line.tokens.push(token);
    switch (token.text) {
      case "{":
      case "[": {
        const endToken = token.text === "{" ? "}" : "]";
        const next = tokens[index + 1];
        if (next?.text === endToken) {
          line.tokens.push(next);
          index++;
          break;
        }
        if (groups.length === maxRichDepth) return;
        groups.push({ start: line, endToken });
        breakLine();
        break;
      }
      case ",":
        breakLine();
        break;
      case ":":
        line.tokens.push({ text: " " });
        break;
    }
  }
  if (groups.length) return;
  return lines;
}

function tokenText(tokens: JsonToken[]) {
  return tokens.map(({ text, kind }, index) => kind
    ? <span key={index} data-json-token={kind}>{text}</span>
    : <Fragment key={index}>{text}</Fragment>);
}

export default function SidecarJson({ source, label = "Sidecar JSON" }: { source: string; label?: string }) {
  const lines = useMemo(() => formatJson(source), [source]);
  const [original, setOriginal] = useState(false);
  const [folded, setFolded] = useState<ReadonlySet<number>>(() => new Set());

  function toggleFold(index: number) {
    setFolded(current => {
      const next = new Set(current);
      if (!next.delete(index)) next.add(index);
      return next;
    });
  }

  const content: ReactNode[] = [];
  if (lines && !original) {
    for (let index = 0; index < lines.length; index++) {
      const lineIndex = index;
      const { depth, tokens, fold } = lines[index];
      const collapsed = fold && folded.has(index);
      if (collapsed) index = fold.end;
      content.push(<span key={lineIndex} className={styles.line}>
        {fold && <button type="button" className={styles.fold}
          aria-label={`${fold.kind} at line ${lineIndex + 1}`} aria-expanded={!collapsed}
          onClick={() => toggleFold(lineIndex)} />}
        {"  ".repeat(depth)}{tokenText(tokens)}
        {collapsed && <> … {tokenText(lines[fold.end].tokens)}</>}
        {index < lines.length - 1 ? "\n" : ""}
      </span>);
    }
  }

  return <div className={styles.reader}>
    <div className={styles.actions}>
      {lines
        ? <Button variant="secondary" onClick={() => setOriginal(value => !value)}>
          {original ? "Show formatted" : "Show original"}
        </Button>
        : <p>Showing original text for this file.</p>}
    </div>
    <pre className={styles.source} role="region" aria-label={label} tabIndex={0}>
      <code>{lines && !original ? content : source}</code>
    </pre>
  </div>;
}
