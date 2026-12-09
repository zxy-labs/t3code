import { parse } from "@babel/parser";
import type { JSXOpeningElement, Node } from "@babel/types";
import { canvasStyleKeys, type CanvasSourceEdit } from "@t3tools/contracts";

const allowed = new Set<string>(canvasStyleKeys);
const refused = (reason: string) => ({
  applied: false as const,
  summary: `${reason} Send the selection to the agent.`,
});

export function editJsx(
  source: string,
  edit: Pick<CanvasSourceEdit, "line" | "tag" | "styles" | "className" | "originalClass">,
) {
  if (Object.keys(edit.styles).some((key) => !allowed.has(key)))
    return refused("Unknown style property.");
  let ast;
  try {
    ast = parse(source, {
      sourceType: "unambiguous",
      plugins: ["jsx", "typescript", "decorators-legacy"],
    });
  } catch {
    return refused("Could not parse this source file.");
  }
  const matches: JSXOpeningElement[] = [];
  function walk(node: unknown) {
    if (!node || typeof node !== "object") return;
    const item = node as Node;
    if (
      item.type === "JSXOpeningElement" &&
      item.loc?.start.line === edit.line &&
      item.name.type === "JSXIdentifier" &&
      item.name.name === edit.tag
    )
      matches.push(item);
    for (const child of Object.values(node)) if (typeof child === "object") walk(child);
  }
  walk(ast.program);
  const target = matches[0];
  if (!target || matches.length !== 1 || target.name.end == null)
    return refused("The source line does not identify one matching element.");
  if (target.attributes.some((a) => a.type === "JSXSpreadAttribute"))
    return refused("The element has spread attributes.");
  const attrs = target.attributes.filter((a) => a.type === "JSXAttribute");
  const classes = attrs.filter((a) => a.name.name === "className");
  const style = attrs.filter((a) => a.name.name === "style");
  if (classes.length > 1 || style.length > 1)
    return refused("The element has duplicate attributes.");
  const cls = classes[0];
  const clsValue =
    cls?.value?.type === "JSXExpressionContainer" ? cls.value.expression : cls?.value;
  if (
    (cls && clsValue?.type !== "StringLiteral") ||
    (clsValue?.type === "StringLiteral" ? clsValue.value : "") !== edit.originalClass
  )
    return refused("The source classes are dynamic or have changed.");
  const changes: { start: number; end: number; text: string }[] = [];
  const additions: string[] = [];
  if (edit.className !== undefined && edit.className !== edit.originalClass) {
    const text = `className={${JSON.stringify(edit.className)}}`;
    if (cls && cls.start != null && cls.end != null)
      changes.push({ start: cls.start, end: cls.end, text });
    else additions.push(text);
  }
  const entries = Object.entries(edit.styles).sort(([a], [b]) => a.localeCompare(b));
  if (entries.length) {
    const value = style[0]?.value;
    const expr = value?.type === "JSXExpressionContainer" ? value.expression : null;
    if (style[0] && expr?.type !== "ObjectExpression")
      return refused("The style attribute is dynamic.");
    const props = new Map<string, { start: number; end: number }>();
    if (expr?.type === "ObjectExpression")
      for (const prop of expr.properties) {
        if (
          prop.type !== "ObjectProperty" ||
          prop.computed ||
          prop.shorthand ||
          !(prop.key.type === "Identifier" || prop.key.type === "StringLiteral") ||
          prop.value.start == null ||
          prop.value.end == null
        )
          return refused("The style object has computed or spread properties.");
        const key = prop.key.type === "Identifier" ? prop.key.name : prop.key.value;
        if (
          props.has(key) ||
          (Object.hasOwn(edit.styles, key) &&
            prop.value.type !== "StringLiteral" &&
            prop.value.type !== "NumericLiteral")
        )
          return refused("A style value is dynamic or ambiguous.");
        props.set(key, { start: prop.value.start, end: prop.value.end });
      }
    const fresh: string[] = [];
    for (const [key, val] of entries) {
      const span = props.get(key);
      if (span) changes.push({ ...span, text: JSON.stringify(val) });
      else fresh.push(`${key}: ${JSON.stringify(val)}`);
    }
    if (fresh.length && expr?.type === "ObjectExpression" && expr.start != null)
      changes.push({
        start: expr.start + 1,
        end: expr.start + 1,
        text: ` ${fresh.join(", ")}${props.size ? (/\s/.test(source[expr.start + 1] ?? "") ? "," : ", ") : ""}`,
      });
    else if (fresh.length) additions.push(`style={{ ${fresh.join(", ")} }}`);
  }
  if (additions.length)
    changes.push({ start: target.name.end, end: target.name.end, text: ` ${additions.join(" ")}` });
  let contents = source;
  for (const { start, end, text } of changes.sort((a, b) => b.start - a.start))
    contents = contents.slice(0, start) + text + contents.slice(end);
  if (contents === source)
    return { applied: false as const, summary: "The source already matches." };
  return {
    applied: true as const,
    contents,
    summary: `Updated <${edit.tag}> on line ${edit.line} (${[...(edit.className === undefined ? [] : ["className"]), ...entries.map(([key]) => key)].join(", ")}).`,
  };
}
