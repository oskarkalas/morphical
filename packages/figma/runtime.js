// Runtime layer of the Figma target (maintained by hand, counterpart of runtime.ts and Support.swift).
// The generator (tools/generate/figma.mjs) inlines it into every build/figma/*.js script together with the contracts (SPECS)
// and component builders (BUILDERS, LLM). The script runs through the Plugin API (use_figma) and is idempotent.
//
// Model: component set = enum props (variant axes) × state axis (default + figma.stateAxis). The variant style is computed
// the same way as in other targets: base → variants by props → states by priority (later overrides earlier).
// Token values are bound to Figma variables (token name with "/" instead of "."), typography to text styles,
// shadow to effect styles.

const MF = { vars: {}, text: {}, effect: {}, sets: {}, page: null, section: {}, theme: null };

async function mfInit(pageName) {
  for (const v of await figma.variables.getLocalVariablesAsync()) MF.vars[v.name] = v;
  MF.theme = (await figma.variables.getLocalVariableCollectionsAsync()).find((c) => c.name === 'Theme'); // for a component in a fixed mode (Lightbox)
  for (const s of await figma.getLocalTextStylesAsync()) { MF.text[s.name] = s; await figma.loadFontAsync(s.fontName); }
  for (const s of await figma.getLocalEffectStylesAsync()) MF.effect[s.name] = s;
  await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });
  await figma.loadFontAsync({ family: 'Inter', style: 'Medium' });
  let page = figma.root.children.find((p) => p.name === pageName);
  if (!page) { page = figma.createPage(); page.name = pageName; }
  await figma.setCurrentPageAsync(page);
  MF.page = page;
  for (const n of page.findAllWithCriteria({ types: ['COMPONENT_SET', 'COMPONENT'] })) if (n.parent && n.parent.type !== 'COMPONENT_SET') MF.sets[n.name] = n;
  for (const n of page.children) if (n.type === 'SECTION') MF.section[n.name] = n;
}

// --- tokens ---------------------------------------------------------------------------------------------------------

const mfIsTok = (v) => typeof v === 'string' && /^\{[^}]+\}$/.test(v);
const mfTok = (v) => v.slice(1, -1);
function mfVar(ref) {
  const v = MF.vars[ref.replace(/\./g, '/')];
  if (!v) throw new Error('Missing variable ' + ref + ' (run build/figma/tokens.js first).');
  return v;
}
// The paint carries the variable's own color, not a placeholder: assigning a paint bound to the variable the layer already
// has does not resolve it again, and the placeholder would stay visible.
function mfColor(v) {
  let x = Object.values(v.valuesByMode)[0];
  while (x && x.type === 'VARIABLE_ALIAS') { const id = x.id; x = Object.values(Object.values(MF.vars).find((w) => w.id === id).valuesByMode)[0]; }
  return { r: x.r, g: x.g, b: x.b };
}
const mfSolid = (ref) => figma.variables.setBoundVariableForPaint({ type: 'SOLID', color: mfColor(mfVar(ref)) }, 'color', mfVar(ref));

// --- conditions, variants, style ------------------------------------------------------------------------------------

function mfMatch(cond, props, active) {
  for (const [k, c] of Object.entries(cond || {})) {
    if (k === '$state') { if (![].concat(c).some((s) => active.includes(s))) return false; continue; }
    const v = props[k];
    if (c && typeof c === 'object' && 'in' in c) { if (!c.in.includes(v)) return false; }
    else if (c && typeof c === 'object' && 'not' in c) { if (v === c.not || (c.not === null && v == null)) return false; }
    else if (v !== c) return false;
  }
  return true;
}

// $prop in a value; a prop without a value (null) = the property is not set (it is inherited, as in CSS).
function mfExpand(value, props) {
  if (typeof value !== 'string') return value;
  let unset = false;
  const out = value.replace(/\$([a-z][A-Za-z0-9]*)/g, (_, n) => { if (props[n] == null) unset = true; return String(props[n]); });
  return unset ? undefined : out;
}

const mfUnsupported = (spec, k) => (spec.figma.unsupportedProps || []).includes(k);

/** Variant axes: enum props that the visuals or part presence depend on (or axes from the builder). */
/** Props the appearance depends on: references in visual, in presence conditions and in states. */
function mfUsed(spec) {
  return JSON.stringify([spec.visual, Object.values(spec.anatomy).map((a) => a.presentWhen), Object.values(spec.states).map((s) => s.when)]);
}
const mfAffects = (spec, k) => { const u = mfUsed(spec); return u.includes('"' + k + '"') || u.includes('$' + k); };

function mfAxes(spec, builder) {
  if (builder.axes) return builder.axes;
  if (spec.variants && spec.variants.axes) return spec.variants.axes.filter((k) => !mfUnsupported(spec, k));
  const used = mfUsed(spec);
  return Object.entries(spec.props)
    .filter(([k, p]) => p.type === 'enum' && !mfUnsupported(spec, k) && (used.includes('"' + k + '"') || used.includes('$' + k)))
    .map(([k]) => k);
}

function mfDefaults(spec) {
  const out = {};
  for (const [k, p] of Object.entries(spec.props)) out[k] = 'default' in p ? p.default : p.type === 'boolean' ? false : null;
  return out;
}

/** Active states for a value of the state axis: interaction = that state, a state from props = props set per when. */
function mfActive(spec, props, state) {
  const order = Object.entries(spec.states).sort((a, b) => a[1].priority - b[1].priority);
  const def = spec.states[state];
  if (def && def.when) for (const [k, c] of Object.entries(def.when)) {
    if (k !== '$state' && (c === null || typeof c !== 'object')) props[k] = c;
    else if (c && c.not === null && props[k] == null) props[k] = '…'; // a state of a given text (PromptInput's errorMessage)
  }
  let active = [];
  for (const [n, d] of order) {
    if (d.from ? n === state : mfMatch(d.when, props, active)) active.push(n);
  }
  for (const [n, d] of order) if (active.includes(n) && d.suppresses) active = active.filter((x) => !d.suppresses.includes(x));
  return active;
}

function mfStyle(spec, props, active) {
  const s = {};
  const apply = (parts) => {
    for (const [part, st] of Object.entries(parts || {})) {
      s[part] = s[part] || {};
      for (const [k, v] of Object.entries(st)) { const x = mfExpand(v, props); if (x === undefined) delete s[part][k]; else s[part][k] = x; }
    }
  };
  apply(spec.visual.base);
  for (const v of spec.visual.variants || []) if (mfMatch(v.when, props, active)) apply(v.parts);
  const order = Object.entries(spec.states).sort((a, b) => a[1].priority - b[1].priority);
  for (const [n] of order) if (active.includes(n)) apply((spec.visual.states || {})[n]);
  return s;
}

function mfVariants(spec, builder) {
  const axes = mfAxes(spec, builder);
  const states = ['default', ...(builder.states || spec.figma.stateAxis || [])]; // builder.states: states of a repeated part (RatingStar)
  let combos = [{}];
  for (const a of axes) combos = combos.flatMap((c) => (spec.props[a].values || [false, true]).map((v) => ({ ...c, [a]: v }))); // boolean axis: false, true
  combos = combos.filter((c) => ![...((spec.variants && spec.variants.exclude) || []), ...(builder.exclude || [])].some((x) => mfMatch(x, c, [])));
  const out = [];
  for (const c of combos) for (const state of states) {
    const props = { ...mfDefaults(spec), ...(builder.preview || {}), ...c };
    const active = mfActive(spec, props, state);
    const name = [...axes.map((a) => a + '=' + c[a]), ...(states.length > 1 ? ['state=' + state] : [])].join(', ') || 'default';
    out.push({ axes: c, state, props, active, name });
  }
  return { axes, states, variants: out };
}

// --- layers ---------------------------------------------------------------------------------------------------------

const ALIGN = { start: 'MIN', center: 'CENTER', end: 'MAX', baseline: 'BASELINE', stretch: 'MIN', between: 'SPACE_BETWEEN' };

function mfFill(node, v) {
  if (!mfIsTok(v)) { node.fills = []; return; }
  node.fills = [mfSolid(mfTok(v))];
  // Figma takes the paint opacity from the variable's alpha, except when it replaces the fill of an instance whose
  // variant already had one (a ghost Button page in Pagination stays opaque black): set it from the resolved value.
  const a = (mfVar(mfTok(v)).resolveForConsumer(node).value || {}).a;
  if (typeof a === 'number' && Math.abs(node.fills[0].opacity - a) > 0.001) node.fills = [{ ...node.fills[0], opacity: a }];
}

function mfSize(node, axis, v) {
  const key = axis === 'w' ? 'layoutSizingHorizontal' : 'layoutSizingVertical';
  const inAuto = node.parent && 'layoutMode' in node.parent && node.parent.layoutMode !== 'NONE';
  if (v === 'fill') {
    if (inAuto) node[key] = 'FILL';
    else if (axis === 'w') { node.resize(MF.previewWidth || 320, node.height); node[key] = 'FIXED'; }
  } else if (v === 'hug') {
    if ('layoutMode' in node && node.layoutMode !== 'NONE') node[key] = 'HUG';
    else if (node.type === 'TEXT') node.textAutoResize = axis === 'w' ? 'WIDTH_AND_HEIGHT' : node.textAutoResize;
  } else if (mfIsTok(v)) {
    const vr = mfVar(mfTok(v));
    if (inAuto || ('layoutMode' in node && node.layoutMode !== 'NONE')) node[key] = 'FIXED';
    node.setBoundVariable(axis === 'w' ? 'width' : 'height', vr);
  }
}

const MF_TEXT_ALIGN = { start: 'LEFT', center: 'CENTER', end: 'RIGHT' };

/**
 * Figma draws a spread shadow only around a visible fill. A frame without one (a ghost button, a tab) gets its focus ring
 * as an absolute layer stretched over it: an outside stroke with the ring's variables, so the frame keeps its own border.
 * A filled frame that does not clip its content loses the spread too: its builder asks for the layer with `force`.
 */
function mfRing(node, ring, force) {
  if (!('layoutMode' in node) || node.layoutMode === 'NONE' || node.type === 'INSTANCE') return null;
  const alpha = (p) => { const v = mfPaintVar([p]); const a = v ? (v.resolveForConsumer(node).value || {}).a : undefined; return typeof a === 'number' ? a : p.opacity ?? 1; };
  if (!force && node.fills.some((p) => p.visible !== false && alpha(p) > 0)) return null;
  for (const n of node.children.filter((c) => c.name === 'focusRing')) n.remove();
  node.effects = [];
  for (let p = node; p && 'layoutMode' in p; p = p.parent) p.clipsContent = false; // the ring lies outside the frame
  const r = figma.createRectangle();
  r.name = 'focusRing';
  r.fills = [];
  r.strokes = [mfSolid(ring + '.color')];
  r.strokeAlign = 'OUTSIDE';
  r.setBoundVariable('strokeWeight', mfVar(ring + '.width'));
  node.appendChild(r);
  r.layoutPositioning = 'ABSOLUTE';
  r.constraints = { horizontal: 'STRETCH', vertical: 'STRETCH' };
  r.x = 0; r.y = 0;
  r.resize(node.width, node.height);
  for (const c of ['topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius']) {
    const v = mfBound(node, c);
    if (v) r.setBoundVariable(c, v); else r[c] = node[c];
  }
  return r;
}

/** Part style onto a node. inh = inherited foreground and typography (CSS inherits them, Figma does not). Returns the new inherited values. */
function mfApply(node, st, inh) {
  inh = inh || {};
  const auto = 'layoutMode' in node && node.layoutMode !== 'NONE';
  const effects = [];
  for (const [k, v] of Object.entries(st)) {
    switch (k) {
      case 'background': if (node.type !== 'TEXT') mfFill(node, v); break;
      case 'borderColor':
        if (mfIsTok(v)) { node.strokes = [mfSolid(mfTok(v))]; node.strokeAlign = 'INSIDE'; } else node.strokes = [];
        break;
      case 'borderWidth': if (mfIsTok(v)) node.setBoundVariable('strokeWeight', mfVar(mfTok(v))); break;
      case 'radius':
        if (mfIsTok(v) && 'topLeftRadius' in node) for (const c of ['topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius']) node.setBoundVariable(c, mfVar(mfTok(v)));
        break;
      case 'paddingX': if (auto && mfIsTok(v)) { node.setBoundVariable('paddingLeft', mfVar(mfTok(v))); node.setBoundVariable('paddingRight', mfVar(mfTok(v))); } break;
      case 'paddingY': if (auto && mfIsTok(v)) { node.setBoundVariable('paddingTop', mfVar(mfTok(v))); node.setBoundVariable('paddingBottom', mfVar(mfTok(v))); } break;
      case 'gap': if (auto && mfIsTok(v)) { node.setBoundVariable('itemSpacing', mfVar(mfTok(v))); if (node.layoutWrap === 'WRAP') node.setBoundVariable('counterAxisSpacing', mfVar(mfTok(v))); } break;
      case 'direction': if (auto) node.layoutMode = v === 'vertical' ? 'VERTICAL' : 'HORIZONTAL'; break;
      case 'align': if (auto) node.counterAxisAlignItems = v === 'baseline' && node.layoutMode !== 'HORIZONTAL' ? 'MIN' : ALIGN[v] === 'SPACE_BETWEEN' ? 'MIN' : ALIGN[v]; break;
      case 'justify': if (auto) node.primaryAxisAlignItems = ALIGN[v] === 'BASELINE' ? 'MIN' : ALIGN[v]; break;
      case 'wrap': if (auto && node.layoutMode === 'HORIZONTAL') node.layoutWrap = v === 'wrap' ? 'WRAP' : 'NO_WRAP'; break;
      case 'width': case 'height': break; // after insertion into the parent (mfSizing)
      case 'maxWidth': if (mfIsTok(v)) node.setBoundVariable('maxWidth', mfVar(mfTok(v))); break;
      case 'minWidth': if (mfIsTok(v)) node.setBoundVariable('minWidth', mfVar(mfTok(v))); break;
      case 'minHeight': if (mfIsTok(v)) node.setBoundVariable('minHeight', mfVar(mfTok(v))); break;
      case 'opacity': if (mfIsTok(v)) node.setBoundVariable('opacity', mfVar(mfTok(v))); break;
      case 'shadow': if (mfIsTok(v)) node.effectStyleId = MF.effect[mfTok(v).replace(/\./g, '/')].id; break;
      case 'focusRing':
        if (mfIsTok(v)) {
          const b = mfTok(v).replace(/\./g, '/');
          let e = { type: 'DROP_SHADOW', color: { r: 0, g: 0, b: 0, a: 1 }, offset: { x: 0, y: 0 }, radius: 0, spread: 2, visible: true, blendMode: 'NORMAL' };
          e = figma.variables.setBoundVariableForEffect(e, 'color', MF.vars[b + '/color']);
          e = figma.variables.setBoundVariableForEffect(e, 'spread', MF.vars[b + '/width']);
          effects.push(e);
        }
        break;
      case 'typography': if (node.type === 'TEXT' && mfIsTok(v)) node.textStyleId = MF.text[mfTok(v).split('.').slice(1).join('/')].id; break;
      case 'textDecoration': if (node.type === 'TEXT') node.textDecoration = { underline: 'UNDERLINE', 'line-through': 'STRIKETHROUGH' }[v] || 'NONE'; break;
      case 'textAlign': break; // inherited by the text layers (below)
      case 'foreground': case 'iconSize': case 'transition': case 'distance': break;
      default: throw new Error('Property ' + k + ' has no Figma mapping.');
    }
  }
  if (effects.length) node.effects = effects;
  // The ring lies outside the node: no parent may cut it off.
  if (mfIsTok(st.focusRing)) for (let p = node.parent; p && 'layoutMode' in p; p = p.parent) p.clipsContent = false;
  if (mfIsTok(st.focusRing)) mfRing(node, mfTok(st.focusRing));
  const out = { fg: mfIsTok(st.foreground) ? st.foreground : inh.fg, type: mfIsTok(st.typography) ? st.typography : inh.type, align: st.textAlign || inh.align };
  if (node.type === 'TEXT') {
    if (out.align) node.textAlignHorizontal = MF_TEXT_ALIGN[out.align];
    if (out.fg) node.fills = [mfSolid(mfTok(out.fg))];
    if (out.type && !mfIsTok(st.typography)) node.textStyleId = MF.text[mfTok(out.type).split('.').slice(1).join('/')].id;
  }
  return out;
}

/** Recolors the strokes of an icon or indicator (instance) to the inherited foreground. */
function mfRecolor(node, color) {
  if (!color || !('findAllWithCriteria' in node)) return;
  for (const v of node.findAllWithCriteria({ types: ['VECTOR', 'ELLIPSE'] })) {
    if (v.strokes.length) {
      v.strokes = [mfSolid(mfTok(color))];
      if (v.type === 'VECTOR' && v.fills.length) v.fills = [mfSolid(mfTok(color))]; // a filled icon (starFilled)
    }
    else if ((v.type === 'ELLIPSE' || v.name === 'glyph') && v.fills.length) v.fills = [mfSolid(mfTok(color))];
  }
}

/** The icon layer of a composed control drawn as a frame (its layer named icon), or null. */
const mfIconOf = (node) => ('findOne' in node ? node.findOne((n) => n.type === 'INSTANCE' && n.name === 'icon') : null);

/** Text of a layer inside an instance (an override: Figma does not bind it to the set's own TEXT property). */
function mfText(inst, layer, text) {
  const t = inst && inst.findAllWithCriteria({ types: ['TEXT'] }).find((n) => !layer || n.name === layer);
  if (t) t.characters = text;
  return inst;
}

/** Size bound to a token (iconSize). */
function mfBindSize(node, ref) {
  if (!node || !mfIsTok(ref)) return;
  node.setBoundVariable('width', mfVar(mfTok(ref)));
  node.setBoundVariable('height', mfVar(mfTok(ref)));
}

function mfSizing(node, st, opts) {
  if (st.width) mfSize(node, 'w', st.width);
  else if (opts && opts.fill) mfSize(node, 'w', 'fill');
  if (st.height) mfSize(node, 'h', st.height);
}

// --- variant build (API for BUILDERS) -------------------------------------------------------------------------------

function mfHelper(spec, builder, variant, refs) {
  const style = mfStyle(spec, variant.props, variant.active);
  const fgOf = new Map();
  const swapProps = spec.figma.instanceSwapProps || [];
  const boolProps = spec.figma.booleanProps || [];
  const textProps = spec.figma.textProps || [];

  // Part presence: false = do not render, true = render, {prop, visible} = render and a BOOLEAN controls visibility.
  function presence(part) {
    const cond = spec.anatomy[part] && spec.anatomy[part].presentWhen;
    if (!cond) return true;
    const toggles = Object.keys(cond).filter((k) => k !== '$state' && (boolProps.includes(k) || swapProps.includes(k) || textProps.includes(k) || (spec.props[k] && spec.props[k].type !== 'boolean' && spec.props[k].type !== 'enum')));
    if (!toggles.length) return mfMatch(cond, variant.props, variant.active);
    const assumed = { ...variant.props };
    for (const k of toggles) if (assumed[k] == null || spec.props[k].type !== 'boolean') assumed[k] = spec.props[k].type === 'boolean' ? cond[k] : '…';
    for (const k of toggles) if (spec.props[k].type === 'boolean') assumed[k] = cond[k];
    if (!mfMatch(cond, assumed, variant.active)) return false;
    return { prop: toggles[0], visible: mfMatch(cond, variant.props, variant.active) };
  }

  function place(part, node, parent, opts) {
    node.name = part;
    if (parent) parent.appendChild(node);
    const st = style[part] || {};
    const inh = mfApply(node, st, parent ? fgOf.get(parent.id) : null);
    fgOf.set(node.id, inh);
    if (!opts.skipSizing) mfSizing(node, st, opts);
    const role = spec.anatomy[part] && spec.anatomy[part].role;
    if (node.type === 'INSTANCE' && (role === 'icon' || role === 'indicator')) {
      mfBindSize(node, st.iconSize);
      if (inh.fg && (mfIsTok(st.foreground) || !opts.keepColor)) mfRecolor(node, inh.fg);
    }
    const pr = opts && opts.presence !== undefined ? opts.presence : presence(part);
    if (pr && typeof pr === 'object') {
      node.visible = pr.visible;
      const name = boolProps.includes(pr.prop) ? pr.prop : 'show ' + pr.prop;
      refs.push({ node, field: 'visible', prop: name, type: 'BOOLEAN', def: pr.visible });
    }
    return node;
  }

  const h = {
    spec, props: variant.props, active: variant.active, state: variant.state, style,
    bindSize: mfBindSize,
    /** A node created by the builder (ellipse, vector) as a part: name, style, inherited foreground. */
    adopt: (part, node, parent, opts = {}) => place(part, node, parent, opts),
    present: (part) => presence(part) !== false,
    is: (s) => variant.active.includes(s),
    frame(part, parent, opts = {}) {
      if (presence(part) === false && opts.presence === undefined) return null;
      const f = figma.createAutoLayout(opts.direction === 'vertical' ? 'VERTICAL' : 'HORIZONTAL');
      f.fills = [];
      f.counterAxisAlignItems = opts.align ? ALIGN[opts.align] : 'CENTER';
      return place(part, f, parent, opts);
    },
    text(part, parent, opts = {}) {
      if (presence(part) === false && opts.presence === undefined) return null;
      const t = figma.createText();
      t.fontName = { family: 'Inter', style: 'Regular' };
      const value = opts.prop && typeof variant.props[opts.prop] === 'string' ? variant.props[opts.prop] : opts.text || part;
      t.characters = value;
      place(part, t, parent, opts);
      if (opts.prop && textProps.includes(opts.prop)) refs.push({ node: t, field: 'characters', prop: opts.prop, type: 'TEXT', def: value });
      if (opts.fill && t.parent && t.parent.layoutMode !== 'NONE') { t.layoutSizingHorizontal = 'FILL'; t.textAutoResize = 'HEIGHT'; }
      return t;
    },
    icon(part, parent, opts = {}) {
      if (presence(part) === false && opts.presence === undefined) return null;
      const name = opts.prop && typeof variant.props[opts.prop] === 'string' ? variant.props[opts.prop] : opts.icon;
      const comp = MF.sets['Icon/' + name];
      if (!comp) throw new Error('Missing icon Icon/' + name + ' (Icon builder).');
      const inst = comp.createInstance();
      place(part, inst, parent, opts);
      if (opts.prop && swapProps.includes(opts.prop)) refs.push({ node: inst, field: 'mainComponent', prop: opts.prop, type: 'INSTANCE_SWAP', def: comp.id });
      return inst;
    },
    /** Instance of another generated component (Spinner, CloseButton, Label…) with variant properties. */
    instance(part, parent, setName, variantProps = {}, opts = {}) {
      if (presence(part) === false && opts.presence === undefined) return null;
      const set = MF.sets[setName];
      if (!set) throw new Error('Missing component ' + setName + ' (it is built earlier, see the order in the generator).');
      const base = set.type === 'COMPONENT_SET' ? set.defaultVariant : set;
      const inst = base.createInstance();
      const vp = {};
      if (set.type === 'COMPONENT_SET') {
        const defs = set.componentPropertyDefinitions;
        for (const [k, v] of Object.entries(variantProps)) if (defs[k] && defs[k].type === 'VARIANT' && defs[k].variantOptions.includes(String(v))) vp[k] = String(v);
        if (Object.keys(vp).length) inst.setProperties(vp);
      }
      // Other instance properties (BOOLEAN, TEXT) by name without #id. A prop the composing spec does not define
      // (undefined, e.g. Label's required in SearchInput) keeps the instance's default: Figma rejects undefined.
      const extra = {};
      for (const [k, v] of Object.entries(opts.props || {})) {
        if (v === undefined) continue;
        const key = Object.keys(inst.componentProperties).find((x) => x.split('#')[0] === k);
        if (key) extra[key] = v;
      }
      if (Object.keys(extra).length) inst.setProperties(extra);
      place(part, inst, parent, opts);
      if (opts.fill && parent && parent.layoutMode !== 'NONE') inst.layoutSizingHorizontal = 'FILL';
      // Text of a nested instance (override). Figma does not allow binding it to a component TEXT property (sublayer of an instance).
      if (opts.textProp && opts.text) {
        const t = inst.findAllWithCriteria({ types: ['TEXT'] })[0];
        if (t) t.characters = opts.text;
      }
      return inst;
    },
    /** Slot: instance of the _Slot placeholder component, swappable (INSTANCE_SWAP). */
    slot(part, parent, opts = {}) {
      if (presence(part) === false && opts.presence === undefined) return null;
      const inst = MF.sets['_Slot'].createInstance();
      place(part, inst, parent, opts);
      if (opts.fill && parent && parent.layoutMode !== 'NONE') inst.layoutSizingHorizontal = 'FILL';
      refs.push({ node: inst, field: 'mainComponent', prop: opts.prop || part, type: 'INSTANCE_SWAP', def: MF.sets['_Slot'].id });
      return inst;
    },
    rect(part, parent, opts = {}) {
      if (presence(part) === false && opts.presence === undefined) return null;
      const f = figma.createFrame();
      f.fills = [];
      f.resize(opts.w || 8, opts.h || 8);
      return place(part, f, parent, opts);
    },
    /** Overlay arrow: a triangle (width and height from visual, size.arrow) on the parent edge per side, tip pointing out. */
    arrow(part, parent, side, opts = {}) {
      if (presence(part) === false && opts.presence === undefined) return null;
      const t = figma.createPolygon();
      t.pointCount = 3;
      place(part, t, parent, opts);
      mfArrow(t, parent, side);
      return t;
    },
  };
  return h;
}

/**
 * Places a triangle (tip up) on the panel edge: top = panel above the trigger, arrow at the bottom pointing down; start/end = sides.
 * Rotation in Figma goes counterclockwise and rotates around the top left corner, so the position is corrected per the
 * bounding box after rotation. A triangle of Figma fills only three quarters of its box, the base is pushed under the panel edge.
 */
function mfArrow(arrow, root, side) {
  if (!arrow) return;
  root.clipsContent = false;
  arrow.layoutPositioning = 'ABSOLUTE';
  arrow.rotation = { top: 180, bottom: 0, start: -90, end: 90 }[side] ?? 0;
  const r = root.absoluteBoundingBox, b = arrow.absoluteBoundingBox;
  const want = {
    top: [r.width / 2 - b.width / 2, r.height - b.height / 4],
    bottom: [r.width / 2 - b.width / 2, -b.height * 3 / 4],
    start: [r.width - b.width / 4, r.height / 2 - b.height / 2],
    end: [-b.width * 3 / 4, r.height / 2 - b.height / 2],
  }[side] || [r.width / 2 - b.width / 2, -b.height * 3 / 4];
  arrow.x += want[0] - (b.x - r.x);
  arrow.y += want[1] - (b.y - r.y);
}

/** A root with content width and a fill child would collapse to zero: it gets the preview width. */
function mfHugFill(root) {
  if (root.layoutMode && root.layoutMode !== 'NONE' && root.layoutSizingHorizontal === 'HUG' && root.children.some((c) => c.visible && c.layoutSizingHorizontal === 'FILL')) {
    root.layoutSizingHorizontal = 'FIXED';
    root.resize(MF.previewWidth || 320, root.height);
  }
  return root;
}

// --- component set ---------------------------------------------------------------------------------------------------

function mfSection(name) {
  if (MF.section[name]) return MF.section[name];
  const s = figma.createSection();
  s.name = name;
  const right = MF.page.children.filter((n) => n !== s).reduce((m, n) => Math.max(m, n.x + n.width), 0);
  s.x = right + 200; s.y = 0;
  MF.section[name] = s;
  return s;
}

function mfRemove(name) {
  const old = MF.sets[name];
  if (old && !old.removed) old.remove();
  delete MF.sets[name];
}

/** Builds a component set from the spec and the builder, wires properties, lays out variants, verifies Figma scenarios. */
function mfBuild(spec, builder, sectionName) {
  const setName = builder.setName || spec.figma.componentSetName;
  MF.previewWidth = builder.previewWidth || 320;
  const { axes, states, variants } = mfVariants(spec, builder);
  mfRemove(setName);
  const comps = [];
  const refsByComp = [];
  for (const v of variants) {
    const refs = [];
    const h = mfHelper(spec, builder, v, refs);
    const root = mfHugFill(builder.build(h));
    const comp = figma.createComponentFromNode(root);
    comp.name = v.name;
    comps.push(comp);
    refsByComp.push(refs);
  }
  let set;
  if (comps.length > 1) set = figma.combineAsVariants(comps, figma.currentPage);
  else { set = comps[0]; }
  set.name = setName;
  set.description = spec.id + ' ' + spec.name + ' ' + spec.version + '. ' + (spec.description || '') + ' Generated from spec (do not edit, D3).';
  // BOOLEAN, TEXT, INSTANCE_SWAP properties: definitions on the set, references in the layers of each variant.
  const defs = {};
  for (const refs of refsByComp) for (const r of refs) if (!defs[r.prop + '|' + r.type]) defs[r.prop + '|' + r.type] = r;
  const ids = {};
  for (const [key, r] of Object.entries(defs)) ids[key] = set.addComponentProperty(r.prop, r.type, r.def);
  // Binding a text to a property can drop its underline, so it is put back. All texts of one property share the underline.
  const deco = refsByComp.flat().filter((r) => r.type === 'TEXT').map((r) => [r.node, r.node.textDecoration, r.node.textDecorationStyle]);
  for (const refs of refsByComp) for (const r of refs) {
    const cur = r.node.componentPropertyReferences || {};
    r.node.componentPropertyReferences = { ...cur, [r.field]: ids[r.prop + '|' + r.type] };
  }
  for (const [node, line, style] of deco) if (node.textDecoration !== line) {
    node.textDecoration = line;
    if (line === 'UNDERLINE' && style) node.textDecorationStyle = style;
  }
  // Grid: columns = state (without states the values of the last axis), rows = the other axis combinations.
  if (set.type === 'COMPONENT_SET') {
    const gap = 24;
    const last = axes[axes.length - 1];
    const cols = states.length > 1 || !last ? states.length : new Set(variants.map((v) => v.axes[last])).size;
    const colW = Math.max(...comps.map((c) => c.width)) + gap;
    const rows = comps.length / cols;
    const rowH = [];
    for (let r = 0; r < rows; r++) rowH.push(Math.max(...comps.slice(r * cols, (r + 1) * cols).map((c) => c.height)) + gap);
    let y = gap;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols && r * cols + c < comps.length; c++) { const n = comps[r * cols + c]; n.x = gap + c * colW; n.y = y; }
      y += rowH[r];
    }
    set.resizeWithoutConstraints(gap + cols * colW, y);
    set.layoutMode = 'NONE';
  }
  const section = mfSection(sectionName);
  section.appendChild(set);
  const below = section.children.filter((n) => n !== set).reduce((m, n) => Math.max(m, n.y + n.height), 0);
  set.x = 80; set.y = below ? below + 120 : 80;
  const w = Math.max(...section.children.map((n) => n.x + n.width)) + 80;
  const hh = Math.max(...section.children.map((n) => n.y + n.height)) + 80;
  section.resizeWithoutConstraints(w, hh);
  MF.sets[setName] = set;
  const composite = builder.composite ? mfComposite(spec, builder, section) : null;
  const check = mfVerify(spec, builder, set, axes, variants);
  return { set: set.id, name: setName, variants: comps.length, axes, states, composite, ...check };
}

/** After a rebuild: the new sets were placed below the old ones, so close the space those left at the top. Only moves nodes. */
function mfTidy(sectionName) {
  const section = MF.section[sectionName];
  if (!section || !section.children.length) return;
  const up = Math.min(...section.children.map((n) => n.y)) - 80;
  if (up <= 0) return;
  for (const n of section.children) n.y -= up;
  section.resizeWithoutConstraints(section.width, Math.max(...section.children.map((n) => n.y + n.height)) + 80);
}

/** Composite component from a variant set (Tabs from Tab, Listbox from Option): default props, default state. */
function mfComposite(spec, builder, section) {
  const c = builder.composite;
  mfRemove(c.name);
  const props = { ...mfDefaults(spec), ...(builder.preview || {}) };
  const variant = { axes: {}, state: 'default', props, active: mfActive(spec, props, 'default'), name: c.name };
  const refs = [];
  const root = mfHugFill(c.build(mfHelper(spec, builder, variant, refs)));
  const comp = figma.createComponentFromNode(root);
  comp.name = c.name;
  comp.description = spec.id + ' ' + spec.name + ' (composed from ' + (builder.setName || spec.figma.componentSetName) + '). Generated from spec (do not edit, D3).';
  const ids = {};
  for (const r of refs) if (!ids[r.prop + '|' + r.type]) ids[r.prop + '|' + r.type] = comp.addComponentProperty(r.prop, r.type, r.def);
  for (const r of refs) r.node.componentPropertyReferences = { ...(r.node.componentPropertyReferences || {}), [r.field]: ids[r.prop + '|' + r.type] };
  section.appendChild(comp);
  const below = section.children.filter((n) => n !== comp).reduce((m, n) => Math.max(m, n.y + n.height), 0);
  comp.x = 80; comp.y = below + 120;
  section.resizeWithoutConstraints(Math.max(...section.children.map((n) => n.x + n.width)) + 80, Math.max(...section.children.map((n) => n.y + n.height)) + 80);
  MF.sets[c.name] = comp;
  return comp.id;
}

// --- Figma conformance: scenarios with expect: style and present -----------------------------------------------------

function mfBound(node, field) {
  const b = node.boundVariables && node.boundVariables[field];
  const id = Array.isArray(b) ? b[0] && b[0].id : b && b.id;
  return id ? Object.values(MF.vars).find((v) => v.id === id) : null;
}
function mfPaintVar(paints) {
  const p = Array.isArray(paints) && paints[0];
  const id = p && p.boundVariables && p.boundVariables.color && p.boundVariables.color.id;
  return id ? Object.values(MF.vars).find((v) => v.id === id) : null;
}

const mfIsRoot = (node) => node.type === 'COMPONENT' || !node.parent || ['PAGE', 'SECTION', 'COMPONENT_SET'].includes(node.parent.type);
const mfStretched = (node, axis) => node.layoutPositioning === 'ABSOLUTE' && node.constraints && node.constraints[axis] === 'STRETCH';

/** Property value on a node as a token ("{…}") or "none". */
function mfRead(node, prop) {
  const tok = (v) => (v ? '{' + v.name.replace(/\//g, '.') + '}' : 'none');
  switch (prop) {
    case 'background': return tok(mfPaintVar(node.fills));
    case 'borderColor': return tok(mfPaintVar(node.strokes));
    case 'foreground': {
      // Text: fill. Container with text: fill of the first text (the container foreground is the text color, icons inherit it).
      // Icon: vector stroke, only when the instance overrides it (otherwise the color from the icon library = inherited).
      if (node.type === 'TEXT' || (node.type === 'VECTOR' && node.fills.length)) return tok(mfPaintVar(node.fills));
      if (node.type !== 'INSTANCE' || node.name === 'root') {
        const text = 'findAllWithCriteria' in node ? node.findAllWithCriteria({ types: ['TEXT'] })[0] : null;
        if (text) return tok(mfPaintVar(text.fills));
      }
      const icon = node.type === 'INSTANCE' && node.name !== 'root' ? node : 'findAllWithCriteria' in node ? node.findAllWithCriteria({ types: ['INSTANCE'] })[0] : null;
      const vec = icon && icon.findAllWithCriteria({ types: ['VECTOR'] })[0];
      if (vec) { // an instance without a vector is no icon: the text below decides
        const overridden = (icon.overrides || []).some((o) => o.overriddenFields.includes('strokes'));
        return overridden ? tok(mfPaintVar(vec.strokes)) : 'none';
      }
      const t = 'findAllWithCriteria' in node ? node.findAllWithCriteria({ types: ['TEXT'] })[0] : null;
      return t ? tok(mfPaintVar(t.fills)) : 'none';
    }
    case 'borderWidth': return tok(['strokeWeight', 'strokeTopWeight', 'strokeLeftWeight', 'strokeBottomWeight', 'strokeRightWeight'].map((k) => mfBound(node, k)).find(Boolean)); // also a line on one side
    case 'radius': return tok(mfBound(node, 'topLeftRadius'));
    case 'paddingX': return tok(mfBound(node, 'paddingLeft'));
    case 'paddingY': return tok(mfBound(node, 'paddingTop'));
    case 'gap': return tok(mfBound(node, 'itemSpacing'));
    // fill: FILL in auto layout, an absolute layer stretched by its constraints (an indicator bar), or a root layer (a
    // variant, or its virtual rebuild in mfImport) with a fixed width no token binds: it has no parent to fill, so
    // mfSize gives it the preview width.
    case 'width': return mfBound(node, 'width') ? tok(mfBound(node, 'width')) : node.layoutSizingHorizontal === 'FILL' || mfStretched(node, 'horizontal') || (mfIsRoot(node) && node.layoutSizingHorizontal === 'FIXED') ? 'fill' : node.layoutSizingHorizontal === 'HUG' ? 'hug' : 'none';
    case 'height': return mfBound(node, 'height') ? tok(mfBound(node, 'height')) : node.layoutSizingVertical === 'FILL' || mfStretched(node, 'vertical') ? 'fill' : node.layoutSizingVertical === 'HUG' ? 'hug' : 'none';
    case 'textAlign': {
      const t = node.type === 'TEXT' ? node : 'findAllWithCriteria' in node ? node.findAllWithCriteria({ types: ['TEXT'] })[0] : null;
      const a = t && Object.keys(MF_TEXT_ALIGN).find((k) => MF_TEXT_ALIGN[k] === t.textAlignHorizontal);
      return a || 'none';
    }
    // An icon instance carries its own size; a composed control drawn as a frame (a step button, its own width bound
    // to the control size) the size of its icon layer.
    case 'iconSize': { const ic = (node.type === 'FRAME' && mfIconOf(node)) || node; return tok(mfBound(ic, 'width')); }
    case 'maxWidth': return tok(mfBound(node, 'maxWidth'));
    case 'minWidth': return tok(mfBound(node, 'minWidth'));
    case 'minHeight': return tok(mfBound(node, 'minHeight'));
    case 'opacity': return tok(mfBound(node, 'opacity'));
    case 'typography': { if (node.type !== 'TEXT' && 'findAllWithCriteria' in node) node = node.findAllWithCriteria({ types: ['TEXT'] })[0] || node; const s = node.type === 'TEXT' && node.textStyleId ? Object.values(MF.text).find((x) => x.id === node.textStyleId) : null; return s ? '{typography.' + s.name.replace(/\//g, '.') + '}' : 'none'; }
    case 'shadow': { const s = node.effectStyleId ? Object.values(MF.effect).find((x) => x.id === node.effectStyleId) : null; return s ? '{' + s.name.replace(/\//g, '.') + '}' : 'none'; }
    case 'direction': return node.layoutMode === 'VERTICAL' ? 'vertical' : node.layoutMode === 'HORIZONTAL' ? 'horizontal' : 'none';
    case 'justify': return 'layoutMode' in node && node.layoutMode !== 'NONE' ? { MIN: 'start', CENTER: 'center', MAX: 'end', SPACE_BETWEEN: 'between' }[node.primaryAxisAlignItems] : 'none';
    default: return null; // no counterpart in Figma (transition, focusRing in the default state…)
  }
}

function mfVerify(spec, builder, set, axes, variants) {
  const results = [];
  for (const sc of spec.figmaScenarios) {
    const given = sc.given || {};
    // Variant: axes from given (otherwise default), state per props from given (disabled: true → state=disabled).
    let state = builder.verifyState || 'default';
    for (const s of spec.figma.stateAxis || []) {
      const w = spec.states[s] && spec.states[s].when;
      if (w && Object.keys(w).length && Object.entries(w).every(([k, c]) => k !== '$state' && given[k] === c)) state = s;
      // State from a behavior (from) with a prop of the same name: checked: true → state=checked.
      else if (spec.states[s] && spec.states[s].from && given[s] === true) state = s;
    }
    // A prop affecting the appearance outside axes, properties and default value cannot be set in Figma: the scenario is skipped.
    // Props without effect on the appearance (accessible name, href) are ignored, and so are unsupportedProps (the
    // library shows their representative look, e.g. Image's picture for any src).
    const free = Object.keys(given).filter((k) => !axes.includes(k) && spec.props[k] && mfAffects(spec, k) && !mfUnsupported(spec, k) &&!(spec.figma.textProps || []).includes(k) && !(spec.figma.instanceSwapProps || []).includes(k) && !((spec.figma.booleanProps || []).includes(k) && Object.keys(set.componentPropertyDefinitions || {}).some((d) => d.split('#')[0] === k)) && spec.props[k].type !== 'node' && given[k] !== mfDefaults(spec)[k] && !(spec.figma.stateAxis || []).some((s) => s === k || (spec.states[s] && spec.states[s].when && k in spec.states[s].when)));
    if (free.length) { results.push({ id: sc.id, ok: true, skipped: 'prop ' + free.join(', ') + ' is neither a variant axis nor a property' }); continue; }
    const v = variants.find((x) => x.state === state && axes.every((a) => x.axes[a] === (a in given ? given[a] : mfDefaults(spec)[a] ?? (builder.preview || {})[a])));
    const comp = set.type === 'COMPONENT_SET' ? set.children.find((c) => c.name === (v && v.name)) : set;
    if (!comp) { results.push({ id: sc.id, ok: false, msg: 'variant for ' + JSON.stringify(given) + ' does not exist' }); continue; }
    const fails = [];
    let checked = 0;
    for (const st of sc.steps) {
      if (st.expect !== 'style' && st.expect !== 'present') continue;
      const target = st.target || 'root';
      // A set of a repeated part (rootPart) with a composite: root is the composite (SegmentedControl's track) or its layer root (NotificationCenter beside its bell), the
      // repeated part is the variant; another target missing in the variant (a fixture name such as Calendar's day16)
      // is looked up in the composite.
      const node = target === 'root' && builder.rootPart && builder.composite && MF.sets[builder.composite.name] ? MF.sets[builder.composite.name].findOne((n) => n.name === 'root') || MF.sets[builder.composite.name]
        : target === 'root' || target === builder.rootPart ? comp
        : comp.findOne((n) => n.name === target) || (builder.rootPart && builder.composite && MF.sets[builder.composite.name] ? MF.sets[builder.composite.name].findOne((n) => n.name === target) : null);
      if (st.expect === 'present') {
        checked++;
        // A part behind a BOOLEAN property (show <prop>) is present in the variant: the toggle in the instance shows it.
        const toggled = !!node && !!(node.componentPropertyReferences || {}).visible;
        const present = !!node && (node.visible !== false || (toggled && st.value === true));
        if (present !== st.value) fails.push(target + ' present ' + present);
        continue;
      }
      if (!node) { fails.push(target + ' missing'); continue; }
      const got = mfRead(node, st.property);
      if (got === null) continue;
      checked++;
      if (got !== st.value) fails.push(target + '.' + st.property + ' = ' + got + ', expected ' + st.value);
    }
    results.push({ id: sc.id, ok: !fails.length, checked, msg: fails.join('; ') });
  }
  const failed = results.filter((r) => !r.ok);
  const skipped = results.filter((r) => r.skipped);
  return { scenarios: results.length, passed: results.length - failed.length - skipped.length, skipped: skipped.map((r) => r.id + ': ' + r.skipped), failed, structure: mfStructure(spec, builder, set) };
}

/**
 * Part tree (anatomy.parent, default root): in each variant the part layer lies inside the parent layer. Parent root
 * (or rootPart for a set of a repeated part) is the variant itself. Parts outside root (none) and parts the builder does not draw
 * (Figma does not have them, e.g. an overlay trigger) are skipped. Returns a list of violations (empty = OK).
 */
function mfStructure(spec, opts, set) {
  const variants = set.type === 'COMPONENT_SET' ? set.children : [set];
  const bad = new Set();
  for (const v of variants) {
    for (const [part, a] of Object.entries(spec.anatomy)) {
      const parent = a.parent || 'root';
      if (part === 'root' || part === opts.rootPart || parent === 'none') continue;
      for (const n of v.findAll((x) => x.name === part)) {
        let inInstance = false; // a layer inside a nested instance belongs to another component
        for (let x = n.parent; x && x !== v; x = x.parent) if (x.type === 'INSTANCE') inInstance = true;
        if (inInstance) continue;
        let ok = parent === 'root' || parent === opts.rootPart;
        for (let x = n.parent; !ok && x && x !== v; x = x.parent) if (x.name === parent) ok = true;
        if (!ok) bad.add(part + ' is not inside ' + parent);
      }
    }
  }
  return [...bad];
}

// --- library foundation: icons and placeholder slot ---------------------------------------------------------------------

/** An icon as a 24 × 24 frame with one vector named glyph. icon: SVG elements, or [elements, viewBox] of another box. */
function mfGlyph(icon) {
  const [svg, box] = typeof icon === 'string' ? [icon, '0 0 24 24'] : icon;
  const frame = figma.createNodeFromSvg('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="' + box + '" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + svg + '</svg>');
  // Elements that are only filled next to stroked ones, or widths of their own that differ: the strokes become shapes.
  const shapes = frame.findAll((n) => 'strokes' in n && !('children' in n));
  const stroked = shapes.filter((n) => n.strokes.length);
  const own = svg.includes('stroke-width=');
  if (stroked.length && (stroked.length < shapes.length || new Set(stroked.map((n) => n.strokeWeight)).size > 1)) {
    for (const n of stroked) {
      const o = n.outlineStroke();
      if (o) { const m = o.absoluteTransform, p = n.parent.absoluteTransform; n.parent.appendChild(o); o.x = m[0][2] - p[0][2]; o.y = m[1][2] - p[1][2]; }
      if (n.fills.length) n.strokes = []; else n.remove();
    }
  }
  const lines = !!frame.findOne((n) => 'strokes' in n && !('children' in n) && n.strokes.length);
  const glyph = figma.flatten(frame.children, frame);
  glyph.name = 'glyph';
  glyph.strokes = lines ? [mfSolid('color.fg.default')] : [];
  glyph.fills = !lines || svg.includes('fill="currentColor"') ? [mfSolid('color.fg.default')] : []; // a filled icon (starFilled)
  if (lines && !own) glyph.setBoundVariable('strokeWeight', MF.vars['icon/strokeWidth']);
  glyph.constraints = { horizontal: 'SCALE', vertical: 'SCALE' };
  return { frame, glyph };
}

/** One Icon/<name> component in the icon row of the section. */
function mfIcon(section, name, icon, x) {
  mfRemove('Icon/' + name);
  const { frame } = mfGlyph(icon);
  const comp = figma.createComponentFromNode(frame);
  comp.name = 'Icon/' + name;
  comp.fills = [];
  comp.description = 'Icon ' + name + ' (icon set, docs/icons.md). Generated, do not edit.';
  section.appendChild(comp);
  comp.x = x; comp.y = 80;
  MF.sets[comp.name] = comp;
  return comp.id;
}

/** Another drawing in an existing Icon/<name>: the component and its vector stay, so every instance keeps its size and color. */
async function mfRedraw(comp, icon) {
  const old = comp.findOne((n) => n.name === 'glyph');
  const { frame, glyph } = mfGlyph(icon);
  await old.setVectorNetworkAsync(glyph.vectorNetwork);
  old.resize(Math.max(glyph.width, 0.01), Math.max(glyph.height, 0.01));
  old.x = glyph.x; old.y = glyph.y;
  const weight = glyph.boundVariables && glyph.boundVariables.strokeWeight;
  old.setBoundVariable('strokeWeight', weight ? MF.vars['icon/strokeWidth'] : null);
  if (!weight) old.strokeWeight = glyph.strokeWeight;
  const lines = glyph.strokes.length > 0, filled = glyph.fills.length > 0;
  old.strokes = glyph.strokes; old.fills = glyph.fills;
  frame.remove();
  // Instances carry the color of their surroundings on the strokes or the fills of the vector: it moves to what the drawing has.
  for (const inst of await comp.getInstancesAsync()) {
    const v = inst.findOne((n) => n.name === 'glyph');
    if (!v) continue;
    const color = v.strokes.length ? v.strokes : v.fills;
    if (lines !== v.strokes.length > 0) v.strokes = lines ? color : [];
    if (filled) v.fills = color; else if (v.fills.length) v.fills = [];
  }
  return comp.id;
}

/** Adds the icons the library does not have yet, after the last one, and redraws the listed ones: the existing components and their instances stay. */
async function mfAddIcons(icons, sectionName, redraw = []) {
  const section = mfSection(sectionName);
  const added = {}, redrawn = {};
  for (const [name, icon] of Object.entries(icons)) {
    const comp = MF.sets['Icon/' + name];
    if (comp) { if (redraw.includes(name)) redrawn[name] = await mfRedraw(comp, icon); continue; }
    const row = section.children.filter((n) => n.name.startsWith('Icon/'));
    added[name] = mfIcon(section, name, icon, row.reduce((m, n) => Math.max(m, n.x + 48), 80));
  }
  section.resizeWithoutConstraints(Math.max(section.width, ...section.children.map((n) => n.x + n.width + 80)), section.height);
  return { added, redrawn };
}

/** The icon set as Icon/<name> components: one vector, stroke bound to color/fg/default
 *  and icon/strokeWidth, it scales when the instance is resized. */
function mfIcons(icons, sectionName) {
  const section = mfSection(sectionName);
  const out = [];
  let x = 80;
  for (const [name, svg] of Object.entries(icons)) { out.push(mfIcon(section, name, svg, x)); x += 48; }
  mfRemove('_Slot');
  const slot = figma.createAutoLayout('HORIZONTAL');
  slot.name = '_Slot';
  slot.paddingLeft = slot.paddingRight = 12; slot.paddingTop = slot.paddingBottom = 8;
  slot.fills = [];
  slot.strokes = [mfSolid('color.border.strong')];
  slot.dashPattern = [4, 4];
  slot.setBoundVariable('topLeftRadius', MF.vars['radius/sm']); slot.setBoundVariable('topRightRadius', MF.vars['radius/sm']);
  slot.setBoundVariable('bottomLeftRadius', MF.vars['radius/sm']); slot.setBoundVariable('bottomRightRadius', MF.vars['radius/sm']);
  const t = figma.createText();
  t.characters = 'Slot';
  t.textStyleId = MF.text['body/sm'].id;
  t.fills = [mfSolid('color.fg.subtle')];
  slot.appendChild(t);
  const sc = figma.createComponentFromNode(slot);
  sc.name = '_Slot';
  sc.description = 'Placeholder slot content (prop of type node). In an instance, swap it for your own component (instance swap).';
  section.appendChild(sc);
  sc.x = 80; sc.y = 160;
  MF.sets['_Slot'] = sc;
  const w = Math.max(...section.children.map((n) => n.x + n.width)) + 80;
  const hh = Math.max(...section.children.map((n) => n.y + n.height)) + 80;
  section.resizeWithoutConstraints(w, hh);
  return { icons: out.length, slot: sc.id };
}

// --- reverse import (role 3, review diff) -----------------------------------------------------------------------------

const MF_PROPS = ['background', 'foreground', 'borderColor', 'borderWidth', 'radius', 'paddingX', 'paddingY', 'gap', 'direction', 'width', 'height', 'maxWidth', 'iconSize', 'opacity', 'typography', 'shadow'];
const mfHex = (c, a) => '#' + [c.r, c.g, c.b, ...(a !== undefined && a < 1 ? [a] : [])].map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
const mfNum = (x) => Math.round(x * 100) / 100;

/**
 * Property value for comparison: a token like mfRead, and when the binding is missing, the raw value "raw:…" (the designer
 * detached the binding and entered a number or color). Both sides of the comparison are read the same way, so a difference is always a real change.
 */
function mfReadFull(node, prop) {
  // Foreground and typography of a container: its own text, not text in a nested instance (that belongs to another component).
  if ((prop === 'foreground' || prop === 'typography') && node.type !== 'TEXT' && node.type !== 'INSTANCE' && 'children' in node) {
    const own = (n) => { for (const c of n.children) { if (c.type === 'TEXT') return c; if (c.type !== 'INSTANCE' && 'children' in c) { const t = own(c); if (t) return t; } } return null; };
    const t = own(node);
    return t ? mfReadFull(t, prop) : 'none';
  }
  if (prop === 'typography' && node.type === 'INSTANCE') return 'none';
  const v = mfRead(node, prop);
  if (v === null || (v !== 'none' && v !== 'fill' && v !== 'hug')) return v;
  if (v !== 'none') return v;
  const paint = (ps) => { const p = Array.isArray(ps) && ps.find((x) => x.visible !== false); return p && p.type === 'SOLID' ? 'raw:' + mfHex(p.color, p.opacity) : 'none'; };
  const auto = 'layoutMode' in node && node.layoutMode !== 'NONE';
  switch (prop) {
    case 'background': return node.type === 'TEXT' ? 'none' : paint(node.fills);
    case 'borderColor': return paint(node.strokes);
    case 'foreground': { const t = node.type === 'TEXT' ? node : 'findAllWithCriteria' in node && node.type !== 'INSTANCE' ? node.findAllWithCriteria({ types: ['TEXT'] })[0] : null; return t && typeof t.fills !== 'symbol' ? paint(t.fills) : 'none'; }
    case 'borderWidth': return node.strokes && node.strokes.length && typeof node.strokeWeight === 'number' ? 'raw:' + mfNum(node.strokeWeight) : 'none';
    case 'radius': return 'topLeftRadius' in node && node.topLeftRadius ? 'raw:' + mfNum(node.topLeftRadius) : 'none';
    case 'paddingX': return auto && node.paddingLeft ? 'raw:' + mfNum(node.paddingLeft) : 'none';
    case 'paddingY': return auto && node.paddingTop ? 'raw:' + mfNum(node.paddingTop) : 'none';
    case 'gap': return auto && node.itemSpacing && node.children.length > 1 ? 'raw:' + mfNum(node.itemSpacing) : 'none';
    case 'maxWidth': return node.maxWidth ? 'raw:' + mfNum(node.maxWidth) : 'none';
    case 'iconSize': { const ic = node.type === 'INSTANCE' ? mfIconOf(node) || node : node.type === 'FRAME' ? mfIconOf(node) : null; return ic ? 'raw:' + mfNum(ic.width) : 'none'; }
    case 'opacity': return node.opacity < 1 ? 'raw:' + mfNum(node.opacity * 100) : 'none';
    case 'typography': { const t = node.type === 'TEXT' ? node : 'findAllWithCriteria' in node ? node.findAllWithCriteria({ types: ['TEXT'] })[0] : null; return t && typeof t.fontSize === 'number' ? 'raw:' + t.fontName.family + ' ' + t.fontName.style + ' ' + mfNum(t.fontSize) : 'none'; }
    default: return v; // width/height without binding: fixed size from content, not compared
  }
}

/** Parts of a variant tree: layer name from the anatomy → properties. Layers inside nested instances belong to another component. */
function mfSnapshot(root, spec, builder) {
  const parts = {};
  const names = [];
  const walk = (n, inInstance) => {
    if (n !== root) {
      if (inInstance) return;
      names.push(n.name);
    }
    const part = n === root ? 'root' : n.name;
    if (part in spec.anatomy || n === root) {
      let key = part, i = 2;
      while (parts[key]) key = part + '#' + i++;
      parts[key] = {};
      for (const p of MF_PROPS) { const v = mfReadFull(n, p); if (v !== null) parts[key][p] = v; }
    }
    if ('children' in n) for (const c of n.children) walk(c, inInstance || (n !== root && n.type === 'INSTANCE'));
  };
  walk(root, false);
  return { parts, names };
}

/**
 * Compares the component set in Figma with what the builder would build from the current spec (virtual build of each variant,
 * read and delete). Returns value differences, missing and new variants and layers, and the spec version the library was built from.
 */
function mfImport(spec, builder) {
  const setName = builder.setName || spec.figma.componentSetName;
  const set = MF.sets[setName];
  const res = { id: spec.id, set: setName, spec: spec.version, built: null, diffs: [], variants: { missing: [], extra: [] }, layers: [] };
  if (!set) { res.missingSet = true; return res; }
  const m = (set.description || '').match(/^(\S+) (\S+) (\S+)\./);
  res.built = m ? m[3] : null;
  MF.previewWidth = builder.previewWidth || 320;
  const { variants } = mfVariants(spec, builder);
  const actual = set.type === 'COMPONENT_SET' ? set.children : [set];
  const byName = new Map(actual.map((c) => [set.type === 'COMPONENT_SET' ? c.name : variants[0].name, c]));
  const raw = [];
  for (const v of variants) {
    const node = byName.get(v.name);
    if (!node) { res.variants.missing.push(v.name); continue; }
    byName.delete(v.name);
    const root = mfHugFill(builder.build(mfHelper(spec, builder, v, [])));
    const want = mfSnapshot(root, spec, builder);
    root.remove();
    const have = mfSnapshot(node, spec, builder);
    for (const [part, props] of Object.entries(want.parts)) {
      if (!have.parts[part]) { raw.push([part, '(layer)', 'yes', 'missing', v.name]); continue; }
      for (const [p, val] of Object.entries(props)) if (have.parts[part][p] !== val) raw.push([part, p, val, have.parts[part][p], v.name]);
    }
    const count = (a) => a.reduce((o, x) => ((o[x] = (o[x] || 0) + 1), o), {});
    const cw = count(want.names), ch = count(have.names);
    for (const [n, c] of Object.entries(ch)) if (c > (cw[n] || 0) && !(n in spec.anatomy)) res.layers.push(v.name + ': new layer "' + n + '"');
  }
  res.variants.extra = [...byName.keys()];
  // The same difference in all variants is merged into "*".
  const groups = new Map();
  for (const [part, p, want, have, variant] of raw) {
    const k = JSON.stringify([part, p, want, have]);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(variant);
  }
  for (const [k, vs] of groups) {
    const [part, p, want, have] = JSON.parse(k);
    res.diffs.push({ part, prop: p, spec: want, figma: have, variants: vs.length === variants.length && variants.length > 1 ? ['*'] : vs });
  }
  res.layers = [...new Set(res.layers)].slice(0, 20);
  return res;
}
