import CSS from "$/v-scroll.js";

const TAG_NAME = "v-scroll",
  TRACK_RESERVE = 0,
  BAR_RESERVE = 3,
  MIN_BAR_HEIGHT = 16,
  STATE = new WeakMap(),
  BASE_CSS = `
    :host {
      display: block;
      position: relative;
      contain: layout style;
      --v-scroll-reserve: ${TRACK_RESERVE}px;
      --v-scroll-bar-reserve: ${BAR_RESERVE}px;
    }

    [part="viewport"] {
      width: 100%;
      height: 100%;
      overflow: auto;
      scrollbar-width: none;
      overscroll-behavior: contain;
    }

    [part="viewport"]::-webkit-scrollbar {
      width: 0;
      height: 0;
    }

    [part="track"] {
      position: absolute;
      z-index: 2;
      inset-block: var(--v-scroll-reserve);
      inset-inline-end: 0;
      display: block;
      width: var(--v-scroll-track-width, 16px);
      padding: var(--v-scroll-track-padding, 0);
      opacity: 0;
      pointer-events: none;
      box-sizing: border-box;
      transition: opacity 160ms ease;
    }

    :host([overflow]) [part="track"] {
      opacity: var(--v-scroll-track-opacity, 1);
      pointer-events: auto;
    }

    [part="bar"] {
      position: absolute;
      inset-block-start: var(--v-scroll-bar-reserve);
      inset-inline-end: var(--v-scroll-track-padding, 0);
      display: block;
      width: var(--v-scroll-bar-width, 8px);
      min-height: ${MIN_BAR_HEIGHT}px;
      transform: translate3d(0, 0, 0);
      touch-action: none;
      user-select: none;
      will-change: transform, height;
    }

    :host([dragging]) {
      user-select: none;
    }

    :host([dragging]) [part="viewport"] {
      pointer-events: none;
    }
  `;

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

const injectTheme = () => {
  const style_id = "v-scroll-theme";

  if (document.getElementById(style_id)) return;

  const style_el = document.createElement("style");
  style_el.id = style_id;
  style_el.textContent = CSS;
  document.head.append(style_el);
};

const makeTemplate = () => {
  const viewport_el = document.createElement("div"),
    track_el = document.createElement("b"),
    bar_el = document.createElement("b"),
    slot_el = document.createElement("slot"),
    style_el = document.createElement("style");

  style_el.textContent = BASE_CSS;
  viewport_el.part = "viewport";
  track_el.part = "track";
  bar_el.part = "bar";
  viewport_el.append(slot_el);
  track_el.append(bar_el);

  return { style_el, viewport_el, track_el, bar_el };
};

const measure = ({ host_el, viewport_el, track_el, bar_el }) => {
  const client_height = viewport_el.clientHeight,
    scroll_height = viewport_el.scrollHeight,
    scroll_top = viewport_el.scrollTop,
    max_scroll_top = Math.max(0, scroll_height - client_height),
    bar_style = getComputedStyle(bar_el),
    bar_reserve = parseFloat(bar_style.insetBlockStart) || 0,
    track_height = Math.max(0, track_el.clientHeight - bar_reserve * 2),
    has_overflow = max_scroll_top > 1 && track_height > MIN_BAR_HEIGHT,
    max_bar_height = Math.max(MIN_BAR_HEIGHT, track_height),
    bar_height = has_overflow
      ? clamp((client_height / scroll_height) * track_height, MIN_BAR_HEIGHT, max_bar_height)
      : track_height,
    max_bar_y = Math.max(0, track_height - bar_height),
    ratio = max_scroll_top === 0 ? 0 : scroll_top / max_scroll_top,
    bar_y = clamp(ratio * max_bar_y, 0, max_bar_y);

  host_el.toggleAttribute("overflow", has_overflow);
  bar_el.style.height = `${bar_height}px`;
  bar_el.style.transform = `translate3d(0, ${bar_y}px, 0)`;

  return { bar_height, bar_reserve, bar_y, has_overflow, max_bar_y, max_scroll_top };
};

const scheduleMeasure = (state) => {
  if (state.frame_id) return;

  state.frame_id = requestAnimationFrame(() => {
    state.frame_id = 0;
    state.metrics = measure(state);
  });
};

const updateScrollFromDrag = (state, pointer_y) => {
  const delta_y = pointer_y - state.drag.pointer_y,
    next_bar_y = clamp(state.drag.bar_y + delta_y, 0, state.metrics.max_bar_y),
    ratio = state.metrics.max_bar_y === 0 ? 0 : next_bar_y / state.metrics.max_bar_y;

  state.viewport_el.scrollTop = ratio * state.metrics.max_scroll_top;
};

const getWheelPixels = (event, viewport_el) => {
  const line_height = 16,
    page_height = viewport_el.clientHeight,
    scale = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? line_height : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? page_height : 1;

  return {
    x: event.deltaX * scale,
    y: event.deltaY * scale,
  };
};

const onWheel = (event, state) => {
  const delta = getWheelPixels(event, state.viewport_el),
    start_top = state.viewport_el.scrollTop,
    start_left = state.viewport_el.scrollLeft;

  state.viewport_el.scrollTop += delta.y;
  state.viewport_el.scrollLeft += delta.x;

  if (state.viewport_el.scrollTop !== start_top || state.viewport_el.scrollLeft !== start_left) {
    event.preventDefault();
    scheduleMeasure(state);
  }
};

const onPointerMove = (event, state) => {
  if (state.drag.pointer_id !== event.pointerId) return;

  event.preventDefault();
  updateScrollFromDrag(state, event.clientY);
};

const stopDrag = (event, state) => {
  if (state.drag.pointer_id !== event.pointerId) return;

  state.host_el.removeAttribute("dragging");
  state.track_el.releasePointerCapture?.(event.pointerId);
  state.track_el.removeEventListener("pointermove", state.on_pointer_move);
  state.track_el.removeEventListener("pointerup", state.on_pointer_up);
  state.track_el.removeEventListener("pointercancel", state.on_pointer_cancel);
  state.drag.pointer_id = null;
  scheduleMeasure(state);
};

const startDrag = (event, state) => {
  if (!state.metrics.has_overflow || event.button !== 0) return;

  event.preventDefault();
  state.metrics = measure(state);
  if (event.target === state.track_el) {
    const track_rect = state.track_el.getBoundingClientRect(),
      next_bar_y = clamp(
        event.clientY - track_rect.top - state.metrics.bar_reserve - state.metrics.bar_height / 2,
        0,
        state.metrics.max_bar_y,
      ),
      ratio = state.metrics.max_bar_y === 0 ? 0 : next_bar_y / state.metrics.max_bar_y;

    state.viewport_el.scrollTop = ratio * state.metrics.max_scroll_top;
    state.metrics = measure(state);
  }

  state.drag.pointer_id = event.pointerId;
  state.drag.pointer_y = event.clientY;
  state.drag.bar_y = state.metrics.bar_y;
  state.host_el.setAttribute("dragging", "");
  state.track_el.setPointerCapture(event.pointerId);
  state.track_el.addEventListener("pointermove", state.on_pointer_move);
  state.track_el.addEventListener("pointerup", state.on_pointer_up);
  state.track_el.addEventListener("pointercancel", state.on_pointer_cancel);
};

const observeAssignedContent = (state) => {
  state.resize_observer.disconnect();
  state.resize_observer.observe(state.viewport_el);

  for (const node of state.slot_el.assignedElements({ flatten: true })) {
    state.resize_observer.observe(node);
  }

  scheduleMeasure(state);
};

const activate = (state) => {
  if (state.active) return;

  state.active = true;
  state.viewport_el.addEventListener("scroll", state.on_scroll, { passive: true });
  state.track_el.addEventListener("wheel", state.on_wheel, { passive: false });
  state.track_el.addEventListener("pointerdown", state.on_pointer_down);
  state.slot_el.addEventListener("slotchange", state.on_slot_change);
  observeAssignedContent(state);
};

const cleanup = (state) => {
  if (!state.active) return;

  state.active = false;
  state.viewport_el.removeEventListener("scroll", state.on_scroll);
  state.track_el.removeEventListener("wheel", state.on_wheel);
  state.track_el.removeEventListener("pointerdown", state.on_pointer_down);
  state.slot_el.removeEventListener("slotchange", state.on_slot_change);
  state.resize_observer.disconnect();

  if (state.frame_id) {
    cancelAnimationFrame(state.frame_id);
    state.frame_id = 0;
  }

  if (state.drag.pointer_id !== null) {
    state.host_el.removeAttribute("dragging");
    state.drag.pointer_id = null;
  }
};

const mount = (host_el) => {
  injectTheme();

  const shadow = host_el.attachShadow({ mode: "open" }),
    { style_el, viewport_el, track_el, bar_el } = makeTemplate(),
    slot_el = viewport_el.querySelector("slot"),
    state = {
      host_el,
      viewport_el,
      track_el,
      bar_el,
      slot_el,
      frame_id: 0,
      metrics: {
        bar_height: 0,
        bar_reserve: 0,
        bar_y: 0,
        has_overflow: false,
        max_bar_y: 0,
        max_scroll_top: 0,
      },
      drag: {
        pointer_id: null,
        pointer_y: 0,
        bar_y: 0,
      },
      resize_observer: null,
      active: false,
      on_scroll: null,
      on_wheel: null,
      on_pointer_down: null,
      on_pointer_move: null,
      on_pointer_up: null,
      on_pointer_cancel: null,
      on_slot_change: null,
    };

  state.resize_observer = new ResizeObserver(() => scheduleMeasure(state));
  state.on_scroll = () => scheduleMeasure(state);
  state.on_wheel = (event) => onWheel(event, state);
  state.on_pointer_move = (event) => onPointerMove(event, state);
  state.on_pointer_up = (event) => stopDrag(event, state);
  state.on_pointer_cancel = (event) => stopDrag(event, state);
  state.on_pointer_down = (event) => startDrag(event, state);
  state.on_slot_change = () => observeAssignedContent(state);

  shadow.append(style_el, viewport_el, track_el);
  STATE.set(host_el, state);
  activate(state);
};

class VScroll extends HTMLElement {
  connectedCallback() {
    if (STATE.has(this)) return;
    mount(this);
  }

  disconnectedCallback() {
    const state = STATE.get(this);

    if (!state) return;

    cleanup(state);
  }
}

if (!customElements.get(TAG_NAME)) {
  customElements.define(TAG_NAME, VScroll);
}
