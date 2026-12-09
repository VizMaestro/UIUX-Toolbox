figma.showUI(__html__, { width: 380, height: 500, title: 'UIUX CSS Importer' });

figma.ui.onmessage = async (message) => {
  if (!message || message.type !== 'apply-css' || typeof message.css !== 'string') return;

  const selection = figma.currentPage.selection;
  if (!selection.length) {
    postResult('Select at least one layer in the canvas, then apply the CSS.');
    return;
  }

  const declarations = parseCss(message.css);
  if (!Object.keys(declarations).length) {
    postResult('No CSS declarations were found. Paste a CSS rule or declaration block.');
    return;
  }

  let applied = 0;
  const warnings = new Set();
  for (const node of selection) {
    try {
      applied += await applyCssToNode(node, declarations, warnings);
    } catch (error) {
      warnings.add(error instanceof Error ? error.message : 'Some properties could not be applied to the selected layer.');
    }
  }

  const warningText = warnings.size ? ` Skipped or limited: ${Array.from(warnings).join(' ')}` : '';
  postResult(`Applied ${applied} visual propert${applied === 1 ? 'y' : 'ies'} to ${selection.length} selected layer${selection.length === 1 ? '' : 's'}. Size and position were preserved.${warningText}`);
};

function postResult(text) {
  figma.ui.postMessage({ type: 'result', text });
}

function parseCss(css) {
  const body = css.includes('{') ? css.slice(css.indexOf('{') + 1, css.lastIndexOf('}')) : css;
  const declarations = {};
  for (const part of body.split(';')) {
    const separator = part.indexOf(':');
    if (separator < 1) continue;
    const property = part.slice(0, separator).trim().toLowerCase();
    const value = part.slice(separator + 1).trim();
    if (property && value) declarations[property] = value;
  }
  return declarations;
}

async function applyCssToNode(node, css, warnings) {
  let applied = 0;

  const isText = node.type === 'TEXT';
  const color = parseColor(css.color);
  const background = parseColor(css['background-color']);
  if (isText && color && 'fills' in node) {
    node.fills = [solid(color)];
    applied += 1;
  } else if (!isText && background && 'fills' in node) {
    node.fills = [solid(background)];
    applied += 1;
  }

  const border = parseBorder(css);
  if (border && 'strokes' in node) {
    node.strokes = [solid(border.color)];
    if ('strokeWeight' in node) node.strokeWeight = border.width;
    applied += 1;
  }

  const radius = toPixels(css['border-radius']);
  if (radius !== null && 'cornerRadius' in node) {
    node.cornerRadius = radius;
    applied += 1;
  }

  const opacity = toNumber(css.opacity);
  if (opacity !== null && 'opacity' in node) {
    node.opacity = Math.max(0, Math.min(1, opacity));
    applied += 1;
  }

  const shadow = parseShadow(css['box-shadow']);
  if (shadow && 'effects' in node) {
    node.effects = [shadow];
    applied += 1;
  }

  if (isText) applied += await applyTextStyles(node, css, warnings);
  if (applied === 0) warnings.add(`No supported visual properties were available for ${node.type}.`);
  return applied;
}

async function applyTextStyles(node, css, warnings) {
  let applied = 0;
  const fontSize = toPixels(css['font-size']);
  const lineHeight = toPixels(css['line-height']);
  const letterSpacing = toPixels(css['letter-spacing']);

  if (fontSize !== null) {
    if (node.fontName !== figma.mixed) await figma.loadFontAsync(node.fontName);
    node.fontSize = fontSize;
    applied += 1;
  }

  const weight = toNumber(css['font-weight']);
  if (weight !== null && node.fontName !== figma.mixed) {
    const style = weight >= 700 ? 'Bold' : weight >= 600 ? 'Semi Bold' : weight >= 500 ? 'Medium' : 'Regular';
    const fontName = { family: node.fontName.family, style };
    try {
      await figma.loadFontAsync(fontName);
      node.fontName = fontName;
      applied += 1;
    } catch {
      warnings.add(`The selected font does not provide the ${style} style; its weight was left unchanged.`);
    }
  } else if (weight !== null) {
    warnings.add('Mixed text fonts prevent automatic font-weight changes.');
  }

  if (lineHeight !== null) {
    node.lineHeight = { unit: 'PIXELS', value: lineHeight };
    applied += 1;
  }
  if (letterSpacing !== null) {
    node.letterSpacing = { unit: 'PIXELS', value: letterSpacing };
    applied += 1;
  }
  return applied;
}

function parseBorder(css) {
  const borderValue = css.border || css['border-top'] || css['border-right'] || css['border-bottom'] || css['border-left'];
  if (!borderValue) return null;
  const width = toPixels(borderValue);
  const color = parseColor(borderValue);
  return width !== null && color ? { width, color } : null;
}

function parseShadow(value) {
  if (!value || value === 'none' || value.includes('inset')) return null;
  const color = parseColor(value);
  const dimensions = value.match(/-?\d*\.?\d+px/g) || [];
  if (!color || dimensions.length < 3) return null;
  const values = dimensions.map((part) => Number.parseFloat(part));
  return {
    type: 'DROP_SHADOW',
    color: { ...color, a: color.a },
    offset: { x: values[0], y: values[1] },
    radius: Math.max(0, values[2]),
    spread: values[3] ?? 0,
    visible: true,
    blendMode: 'NORMAL',
  };
}

function parseColor(value) {
  if (!value) return null;
  const hex = value.match(/#([\da-f]{3,8})\b/i);
  if (hex) {
    let digits = hex[1];
    if (digits.length === 3 || digits.length === 4) digits = Array.from(digits, (digit) => digit + digit).join('');
    if (digits.length === 6 || digits.length === 8) {
      const alpha = digits.length === 8 ? Number.parseInt(digits.slice(6, 8), 16) / 255 : 1;
      return { r: Number.parseInt(digits.slice(0, 2), 16) / 255, g: Number.parseInt(digits.slice(2, 4), 16) / 255, b: Number.parseInt(digits.slice(4, 6), 16) / 255, a: alpha };
    }
  }
  const rgb = value.match(/rgba?\(([^)]+)\)/i);
  if (!rgb) return null;
  const parts = rgb[1].split(/[\s,\/]+/).filter(Boolean).map((part) => part.endsWith('%') ? Number.parseFloat(part) * 2.55 : Number.parseFloat(part));
  if (parts.length < 3 || parts.slice(0, 3).some((part) => !Number.isFinite(part))) return null;
  return { r: clamp(parts[0], 255) / 255, g: clamp(parts[1], 255) / 255, b: clamp(parts[2], 255) / 255, a: Math.max(0, Math.min(1, parts[3] ?? 1)) };
}

function solid(color) {
  return { type: 'SOLID', color: { r: color.r, g: color.g, b: color.b }, opacity: color.a };
}

function toPixels(value) {
  if (!value) return null;
  const match = value.match(/-?\d*\.?\d+(?:px)?/i);
  if (!match) return null;
  const result = Number.parseFloat(match[0]);
  return Number.isFinite(result) ? result : null;
}

function toNumber(value) {
  if (!value || value === 'normal') return null;
  const result = Number.parseFloat(value);
  return Number.isFinite(result) ? result : null;
}

function clamp(value, max) {
  return Math.max(0, Math.min(max, value));
}
