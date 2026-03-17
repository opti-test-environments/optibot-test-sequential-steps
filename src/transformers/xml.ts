/**
 * Simple XML generation and transformation utilities.
 * Note: This is a lightweight implementation without external dependencies.
 */

/** XML element node */
export interface XmlElement {
  readonly tag: string;
  readonly attributes: Record<string, string>;
  readonly children: readonly XmlNode[];
}

/** XML text node */
export interface XmlText {
  readonly text: string;
}

/** XML node (element or text) */
export type XmlNode = XmlElement | XmlText;

/** XML serialization options */
export interface XmlSerializeOptions {
  readonly indent?: string;
  readonly newline?: string;
  readonly xmlDeclaration?: boolean;
  readonly encoding?: string;
}

/**
 * Type guard for XmlElement.
 */
export function isXmlElement(node: XmlNode): node is XmlElement {
  return "tag" in node;
}

/**
 * Type guard for XmlText.
 */
export function isXmlText(node: XmlNode): node is XmlText {
  return "text" in node && !("tag" in node);
}

/**
 * Creates an XML element node.
 */
export function createElement(
  tag: string,
  attributes: Record<string, string> = {},
  children: readonly XmlNode[] = []
): XmlElement {
  return { tag, attributes, children };
}

/**
 * Creates an XML text node.
 */
export function createText(text: string): XmlText {
  return { text };
}

/**
 * Escapes special XML characters in a string.
 */
export function escapeXml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Serializes an XML node tree to a string.
 * @param node - The root node to serialize
 * @param options - Serialization options
 * @returns The XML string
 */
export function serializeXml(node: XmlNode, options: XmlSerializeOptions = {}): string {
  const { indent = "  ", newline = "\n", xmlDeclaration = false, encoding = "UTF-8" } = options;
  let result = "";

  if (xmlDeclaration) {
    result += `<?xml version="1.0" encoding="${encoding}"?>${newline}`;
  }

  result += serializeNode(node, 0, indent, newline);
  return result;
}

function serializeNode(node: XmlNode, depth: number, indent: string, newline: string): string {
  if (isXmlText(node)) {
    return escapeXml(node.text);
  }

  const prefix = indent.repeat(depth);
  const attrs = Object.entries(node.attributes)
    .map(([k, v]) => ` ${k}="${escapeXml(v)}"`)
    .join("");

  if (node.children.length === 0) {
    return `${prefix}<${node.tag}${attrs}/>${newline}`;
  }

  const hasOnlyText = node.children.length === 1 && isXmlText(node.children[0]);

  if (hasOnlyText) {
    const text = serializeNode(node.children[0], 0, indent, newline);
    return `${prefix}<${node.tag}${attrs}>${text}</${node.tag}>${newline}`;
  }

  let result = `${prefix}<${node.tag}${attrs}>${newline}`;
  for (const child of node.children) {
    result += serializeNode(child, depth + 1, indent, newline);
  }
  result += `${prefix}</${node.tag}>${newline}`;
  return result;
}

/**
 * Converts a JavaScript object to an XML tree.
 */
export function objectToXml(obj: Record<string, unknown>, rootTag: string = "root"): XmlElement {
  const children: XmlNode[] = [];

  for (const [key, value] of Object.entries(obj)) {
    if (value === null || value === undefined) {
      children.push(createElement(key, {}, [createText("")]));
    } else if (typeof value === "object" && !Array.isArray(value)) {
      children.push(objectToXml(value as Record<string, unknown>, key));
    } else if (Array.isArray(value)) {
      for (const item of value) {
        if (typeof item === "object" && item !== null) {
          children.push(objectToXml(item as Record<string, unknown>, key));
        } else {
          children.push(createElement(key, {}, [createText(String(item))]));
        }
      }
    } else {
      children.push(createElement(key, {}, [createText(String(value))]));
    }
  }

  return createElement(rootTag, {}, children);
}

/**
 * Finds all elements matching a tag name in an XML tree (depth-first).
 */
export function findElements(root: XmlNode, tagName: string): XmlElement[] {
  const results: XmlElement[] = [];
  if (isXmlElement(root)) {
    if (root.tag === tagName) results.push(root);
    for (const child of root.children) {
      results.push(...findElements(child, tagName));
    }
  }
  return results;
}
